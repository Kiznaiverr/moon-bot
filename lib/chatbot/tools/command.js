const path = require('node:path')

const normalizeCommand = command => String(command || '').trim().toLowerCase()
const pluginName = plugin => plugin.filePath ? path.parse(plugin.filePath).name : ''

const resolvePlugin = (command, context) => {
   const plugins = context.ctx?.loadCmd
   return plugins?.get(command) || [...(context.plugins?.values() || [])].find(plugin =>
      plugin.help?.includes(command) || plugin.aliases?.includes(command)
   )
}

const getCommandTarget = (command, context) => {
   const message = context.message
   const mentions = (message.mentionedJid || []).filter(jid => jid !== context.botJid && jid !== context.botLid)
   const targetNumber = String(context.arguments || '').match(/(?:^|\s)(\+?\d{7,15})(?:\s|$)/)?.[1]
   if (mentions.length) return mentions
   if (message.quoted?.sender && message.quoted.sender !== context.botJid && message.quoted.sender !== context.botLid) return [message.quoted.sender]
   if (!targetNumber) return []
   const target = `${targetNumber.replace(/\D/g, '')}@s.whatsapp.net`
   const participant = context.participants.find(item => [item.id, item.phoneNumber].filter(Boolean).some(id => context.conn.decodeJid(id) === target))
   return participant ? [participant.phoneNumber || participant.id] : []
}

const createCommandExecutor = context => async (rawCommand, rawArguments = '') => {
   const command = normalizeCommand(rawCommand)
   const argsText = typeof rawArguments === 'string' ? rawArguments.trim() : ''
   if (!command || command.length > 64) throw new Error('Invalid command name')
   if (argsText.length > 4000) throw new Error('Command arguments are too long')

   context = { ...context, arguments: argsText }
   const plugin = resolvePlugin(command, context)
   if (!plugin || typeof plugin.run !== 'function') throw new Error('Command is unavailable')
   if (plugin.group && !context.message.isGroup) throw new Error('Command requires group chat')
   if (plugin.private && context.message.isGroup) throw new Error('Command requires private chat')
   if (plugin.owner) throw new Error('Owner-only commands are unavailable to chatbot tools')
   if (plugin.admin && !context.isAdmin && !context.isOwner) throw new Error('Group admin permission required')
   if (plugin.botAdmin && !context.isBotAdmin) throw new Error('Bot admin permission required')
   if (plugin.premium && !context.isPrem) throw new Error('Premium permission required')
   if (plugin.game && !context.setting?.game) throw new Error('Game commands are disabled')
   if (context.setting?.self && !context.isOwner) throw new Error('Bot is in self mode')
   if (context.setting?.pluginDisable?.includes(pluginName(plugin))) throw new Error('Command is disabled')
   if (context.setting?.error?.includes(command)) throw new Error('Command is disabled')
   if (plugin.limit) throw new Error('Limited commands are unavailable to chatbot tools')
   if (plugin.restrict && !context.isPrem && !context.isOwner && argsText && new RegExp('\\\\b' + (context.setting?.toxic || []).join('\\\\b|\\\\b') + '\\\\b').test(argsText.toLowerCase())) throw new Error('Command arguments violate content restrictions')
   if (plugin.error) throw new Error('Command is unavailable')
   if (plugin.register && !context.isOwner && !context.users?.registered) throw new Error('Registration required')
   if (context.users?.banned || Date.now() - (context.users?.ban_temporary || 0) < (context.env?.timeout || 0)) throw new Error('User is banned')
   if (context.message.isGroup && context.groupSet?.mute && !context.isOwner) throw new Error('Group is muted')
   if (context.message.isGroup && context.groupSet?.adminonly && !context.isAdmin && !context.isOwner && !['groupinfo', 'link'].includes(pluginName(plugin)) && command !== 'me') throw new Error('Group is admin-only')
   if (!context.message.isGroup && context.setting?.groupmode && !context.isPrem && !context.isOwner && !context.users?.banned && !['owner', 'anonymous', 'anonymous-send_contact', 'menfess'].includes(pluginName(plugin))) throw new Error('Bot is in group-only mode')

   const mediaCommands = new Set(['s', 'sticker', 'stiker', 'stcaudio', 'saudio', 'stickeraudio', 'stikeraudio', 'sai', 'remini', 'hdvideo', 'removebg', 'toimg', 'tovideo', 'ocr', 'toanime', 'take', 'ghibli', 'smeta', 'snobg'])
   const audioCommands = new Set(['sa', 'saveaudio', 'tomp3'])
   const urlCommands = new Set(['tiktok', 'ytmp4', 'ytmp3', 'ig', 'igstory', 'fb', 'x', 'threads', 'capcut', 'rednote', 'douyin', 'gdrive', 'mediafire', 'terabox', 'shorten', 'screenshot', 'getch'])
   const currentType = context.message.mtype || ''
   const quotedType = context.message.quoted?.mtype || ''
   const hasMedia = /image|video|sticker/.test(currentType) || /image|video|sticker/.test(quotedType)
   const hasAudio = /audio/.test(currentType) || /audio/.test(quotedType)
   if (mediaCommands.has(command) && !hasMedia) throw new Error('This command needs a current or quoted media attachment')
   if (audioCommands.has(command) && !hasMedia && !hasAudio) throw new Error('This command needs a current or quoted audio/video attachment')
   if (urlCommands.has(command) && !/https?:\/\//i.test(argsText)) throw new Error('This command needs an explicit URL')

   let targetMessage = context.message
   if (hasMedia && !/image|video|sticker/.test(quotedType) && context.message.quoted) {
      targetMessage = Object.create(context.message)
      targetMessage.quoted = false
   }
   if (['warn', 'unwarn', 'addwarn', 'delwarn', 'kick', 'add', 'promote', 'demote'].includes(command)) {
      const targets = getCommandTarget(command, context)
      if (!targets.length) throw new Error('This command needs an explicit group member target')
      targetMessage = Object.create(targetMessage)
      targetMessage.mentionedJid = targets
   }

   const args = argsText ? argsText.split(/\s+/) : []
   const prefix = context.ctx?.prefix || context.setting?.onlyprefix || '#'
   await plugin.run(targetMessage, {
      ctx: context.ctx, conn: context.conn, store: context.store, body: context.body,
      usedPrefix: prefix, plugins: context.plugins, commands: context.ctx?.commands || [],
      args, command, text: argsText, prefixes: context.ctx?.prefixes || [prefix],
      core: context.ctx?.core || {}, isCommand: true, database: context.database, env: context.env,
      groupSet: context.groupSet, chats: context.chats, users: context.users, setting: context.setting,
      isOwner: context.isOwner, isPrem: context.isPrem, groupMetadata: context.groupMetadata,
      participants: context.participants, isAdmin: context.isAdmin, isBotAdmin: context.isBotAdmin,
      Func: context.Func, Scraper: context.Scraper
   })
   return { executed: command }
}

module.exports = createCommandExecutor
