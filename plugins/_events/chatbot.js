const chatbotConfig = require("../../lib/chatbot/config");
const MAX_TOOL_ROUNDS = chatbotConfig.maxToolRounds;
const {
  loadHistory,
  saveHistory,
  formatUserPrompt,
} = require("../../lib/chatbot/agent/history");
const { parseResponse } = require("../../lib/chatbot/agent/response");
const {
  callOpenAI,
  transcribeAudio,
  synthesizeSpeech,
} = require("../../lib/chatbot/provider/openai-compatible");
const { getStickerUrl } = require("../../lib/chatbot/stickers");
const {
  definitions: toolDefinitions,
  executeTool,
  runToolLoop,
  createCommandExecutor,
  createGroupFeatureSetter,
  createGroupInfoUpdater,
  prepareTool,
} = require("../../lib/chatbot/tools");

module.exports = {
  run: async (
    m,
    {
      ctx,
      conn,
      store,
      body,
      plugins,
      database,
      env,
      groupSet,
      chats,
      users,
      setting,
      isOwner,
      isPrem,
      groupMetadata,
      participants,
      isAdmin,
      isBotAdmin,
      Func,
      Scraper,
    },
  ) => {
    try {
      if (m.fromMe) return;
      if (/reaction/i.test(m.mtype)) return;

      const isCurrentVoiceNote =
        m.mtype === "audioMessage" &&
        Boolean(m.msg?.ptt || m.ptt || m.message?.audioMessage?.ptt);

      if (!body && !isCurrentVoiceNote) return;
      if (
        body &&
        env.evaluate_chars &&
        env.evaluate_chars.some((v) => body.startsWith(v))
      )
        return;
      if (ctx?.isCommand) return;

      // Ignore if user is currently in a menfess session or anonymous chat
      if (conn.menfess && Object.values(conn.menfess).some((s) => s.check(m.sender))) return;
      if (conn.anonymous && Object.values(conn.anonymous).some((r) => r.check(m.sender) && r.state === 'CHATTING')) return;

      const botJid = conn.decodeJid(conn.user.id);
      const botLid = conn.user?.lid ? conn.decodeJid(conn.user.lid) : null;
      const isMentioned =
        (m.mentionedJid &&
          (m.mentionedJid.includes(botJid) ||
            (botLid && m.mentionedJid.includes(botLid)))) ||
        (m.quoted &&
          (m.quoted.sender === botJid ||
            (botLid && m.quoted.sender === botLid)));

      // Check for passive keyword trigger in groups
      const keywordRegex = /\b(bot|botnya|kirara|hoshikita|moon)\b/i;
      const hasKeyword = Boolean(body && keywordRegex.test(body));
      const isPassiveGroup = Boolean(m.isGroup && !isMentioned && hasKeyword && setting.chatbot);

      // Group: per-group toggle (default on)
      if (m.isGroup && groupSet && groupSet.chatbot === false) return;

      // Group: direct mention/quoted OR passive keyword when setting.chatbot is active
      // Private: when setting.chatbot active or directly mentioned
      if (m.isGroup && !isMentioned && !isPassiveGroup) return;
      if (!m.isGroup && !setting.chatbot && !isMentioned) return;

      // Cooldown check for group passive triggers (15 seconds per group)
      if (isPassiveGroup) {
        const now = Date.now();
        const COOLDOWN_MS = 15000;
        conn.chatbotCooldowns = conn.chatbotCooldowns || new Map();
        const lastTrigger = conn.chatbotCooldowns.get(m.chat) || 0;
        if (now - lastTrigger < COOLDOWN_MS) return;
      } else if (!isOwner) {
        // Rate-limit direct mentions & private chat per user (5 seconds, bypassed for owner)
        const now = Date.now();
        const USER_COOLDOWN_MS = 5000;
        conn.chatbotUserCooldowns = conn.chatbotUserCooldowns || new Map();
        const lastUserTrigger = conn.chatbotUserCooldowns.get(m.sender) || 0;
        if (now - lastUserTrigger < USER_COOLDOWN_MS) return;
        conn.chatbotUserCooldowns.set(m.sender, now);
      }

      const qMtype =
        m.quoted?.mtype ||
        (m.quoted?.message && typeof m.quoted.message === "object"
          ? Object.keys(m.quoted.message)[0]
          : "");
      const isQuotedVoiceNote =
        qMtype === "audioMessage" &&
        Boolean(
          m.quoted?.msg?.ptt ||
            m.quoted?.ptt ||
            m.quoted?.message?.audioMessage?.ptt,
        );

      // Transcribe voice notes only (ptt === true)
      let voiceTranscript = "";
      let quotedVoiceTranscript = "";
      const voiceTarget = isCurrentVoiceNote
        ? m
        : isQuotedVoiceNote
          ? m.quoted
          : null;

      if (voiceTarget && typeof voiceTarget.download === "function") {
        const durationSec = Number(
          voiceTarget.msg?.seconds ||
            voiceTarget.seconds ||
            voiceTarget.message?.audioMessage?.seconds ||
            0,
        );
        if (durationSec <= 120) {
          try {
            const audioBuf = await voiceTarget.download();
            if (
              Buffer.isBuffer(audioBuf) &&
              audioBuf.length > 0 &&
              audioBuf.length <= 5 * 1024 * 1024
            ) {
              const mime =
                (voiceTarget.msg || voiceTarget).mimetype || "audio/ogg";
              const sttRes = await transcribeAudio(audioBuf, {
                mimetype: mime,
              });
              if (sttRes.status && sttRes.text) {
                if (isCurrentVoiceNote) voiceTranscript = sttRes.text;
                else quotedVoiceTranscript = sttRes.text;
              } else if (!sttRes.status) {
                console.error(
                  `[Chatbot STT Error ${sttRes.code}]:`,
                  sttRes.msg,
                );
              }
            }
          } catch (sttErr) {
            console.error("[Chatbot STT Download Error]:", sttErr.message);
          }
        }
      }

      if (isCurrentVoiceNote && !voiceTranscript) return;

      const formattedPrompt = formatUserPrompt(m, body, {
        isPassiveGroup,
        isAdmin,
        isBotAdmin,
        isOwner,
        botJid,
        botLid,
        voiceTranscript,
        quotedVoiceTranscript,
      });
      if (!formattedPrompt) return;

      // Extract image attachment for Vision (current message first, then quoted message)
      let imageUrl = null;
      const visionTarget = /image/.test(m.mtype || "")
        ? m
        : m.quoted && /image/.test(qMtype)
          ? m.quoted
          : null;
      if (visionTarget && typeof visionTarget.download === "function") {
        try {
          const imgBuf = await visionTarget.download();
          if (Buffer.isBuffer(imgBuf) && imgBuf.length > 0 && imgBuf.length <= 4 * 1024 * 1024) {
            const mime = (visionTarget.msg || visionTarget).mimetype || "image/jpeg";
            if (/^image\/(jpe?g|png|webp)$/i.test(mime)) {
              imageUrl = `data:${mime};base64,${imgBuf.toString("base64")}`;
            }
          }
        } catch {}
      }

      await conn.sendPresenceUpdate("composing", m.chat).catch(() => {});

      const history = loadHistory(m.chat);
      const toolContext = {
        plugins,
        executeCommand: createCommandExecutor({
          ctx, conn, store, body, plugins, database, env, groupSet, chats, users, setting,
          isOwner, isPrem, groupMetadata, participants, isAdmin, isBotAdmin, Func, Scraper,
          message: m, botJid, botLid,
        }),
        setGroupFeature: createGroupFeatureSetter({ message: m, groupSet, isAdmin, isOwner, isBotAdmin }),
                updateGroupInfo: createGroupInfoUpdater({ message: m, conn, isAdmin, isOwner, isBotAdmin }),
      };
      const res = await runToolLoop({
        callModel: callOpenAI,
        prompt: formattedPrompt,
        history,
        imageUrl,
        tools: toolDefinitions,
        maxRounds: MAX_TOOL_ROUNDS,
        hardMaxRounds: chatbotConfig.hardMaxToolRounds,
        onSlowToolCall: () => conn.sendMessage(m.chat, { text: "Sebentar kak, Kirara proses dulu ya." }),
        prepareTool: (name, args) => prepareTool(name, args, toolContext),
        execute: (name, args) => executeTool(name, args, toolContext),
      });
      if (!res.status) {
        await conn.sendPresenceUpdate("paused", m.chat).catch(() => {});
        console.error(`[Chatbot Error ${res.code}]:`, res.msg);
        const friendlyErr =
          res.code === 429 || res.code === "TIMEOUT"
            ? "bentar yaa kakk, kepala Kirara lagi agak pusing kebanyakan mikir (>_<)"
            : "aduhh sinyal dari galaksi Kirara lagi gangguan nih kak, coba bentar lagi yaa (>_<)";
        return conn.reply(m.chat, friendlyErr, m);
      }

      const {
        cleanMessage,
        hasSticker,
        stickerCategory,
        hasTts,
        ttsLang,
        ttsText,
        isSilent,
      } = parseResponse(res.data);

      // Ignore if AI decided to stay silent or empty response
      if (isSilent || (!cleanMessage && !hasTts)) {
        await conn.sendPresenceUpdate("paused", m.chat).catch(() => {});
        return;
      }

      // Update cooldown timestamp if passive trigger succeeded and replied
      if (isPassiveGroup) {
        conn.chatbotCooldowns = conn.chatbotCooldowns || new Map();
        conn.chatbotCooldowns.set(m.chat, Date.now());
      }

      const savedReply = hasTts && ttsText
        ? `${cleanMessage || ""} [voice: ${ttsText}]`.trim()
        : cleanMessage;

      saveHistory(
        m.chat,
        [
          ...history,
          { role: "user", content: formattedPrompt },
          { role: "assistant", content: savedReply },
        ],
        chatbotConfig.historyTokenBudget,
      );

      if (cleanMessage) {
        await conn.reply(m.chat, cleanMessage, m);
      }

      if (hasTts && ttsText) {
        await conn.sendPresenceUpdate("recording", m.chat).catch(() => {});
        const ttsRes = await synthesizeSpeech(ttsText, ttsLang);
        if (ttsRes.status && Buffer.isBuffer(ttsRes.audio)) {
          await conn.sendFile(m.chat, ttsRes.audio, "voice.mp3", "", m, {
            ptt: true,
          });
        } else {
          console.error("[Chatbot TTS Error]:", ttsRes.msg);
          if (!cleanMessage) {
            await conn.reply(m.chat, ttsText, m);
          }
        }
      }

      if (hasSticker && stickerCategory) {
        const stickerUrl = getStickerUrl(stickerCategory);
        if (stickerUrl) {
          await conn.sendSticker(m.chat, stickerUrl, m, {
            packname: setting?.sk_pack || "Hoshikita Kirara",
            author: setting?.sk_author || "moon-bot",
            mode: "premium",
          });
        }
      }


    } catch (e) {
      console.error("[Chatbot Exception]:", e);
      return conn.reply(
        m.chat,
        Func.texted("bold", `🚩 [Chatbot Exception]: ${e.message || e}`),
        m,
      );
    }
  },
  error: false,
};
