const Levelling = require('../../lib/system/levelling')

module.exports = {
   help: ['leaderboard', 'rank', 'localrank'],
   aliases: ['lb', 'topglobal', 'toplocal'],
   tags: 'user',
   run: async (m, {
      conn,
      command,
      participants,
      env,
      Func,
      groupMetadata
   }) => {
      try {
         const levelling = new Levelling()
         const multiplier = env.multiplier || 1
         const isLocal = command === 'localrank' || command === 'toplocal'

         if (isLocal) {
            if (!m.isGroup) return conn.reply(m.chat, global.status.group, m)
            const botJid = conn.decodeJid(conn.user.id)
            const dbUsers = global.db?.users || {}
            const users = []

            for (const p of participants || []) {
               const jid = p.id
               if (!jid || jid === botJid) continue
               const data = dbUsers[jid] || (p.lid ? dbUsers[p.lid] : null)
               if (!data) continue
               const exp = data.exp || 0
               const level = Math.max(0, levelling.findLevel(exp, multiplier))
               const range = levelling.xpRange(level, multiplier)
               users.push({
                  jid,
                  name: data.name || jid.split('@')[0],
                  exp,
                  level,
                  progress: exp - range.min,
                  max: range.xp,
                  role: Func.role(level).name || 'Warrior V'
               })
            }

            users.sort((a, b) => b.exp - a.exp)
            const rankIndex = users.findIndex(v => v.jid === m.sender)
            const show = Math.min(10, users.length)
            const groupName = groupMetadata?.subject || 'Grup Ini'

            let teks = `乂  *L O C A L - R A N K*\n\n`
            teks += `“Kamu berada di peringkat *${rankIndex >= 0 ? rankIndex + 1 : '-'}* dari *${users.length}* member aktif di *${groupName}*.”\n\n`
            teks += users
               .slice(0, show)
               .map((v, i) =>
                  `${i + 1}. *${v.name}*\n` +
                  `    *✨ EXP :* ${Func.formatNumber(v.exp)}\n` +
                  `    *🎗️ Level :* ${v.level} [ ${Func.formatNumber(Math.max(0, v.progress))} / ${Func.formatNumber(v.max)} ]\n` +
                  `    *⚔️ Role :* ${v.role}`
               )
               .join('\n\n')
            teks += `\n\n${global.footer}`
            return conn.reply(m.chat, teks, m)
         }

         const entries = Object.entries(global.db?.users || {})
            .map(([jid, data]) => {
               const exp = data?.exp || 0
               const level = Math.max(0, levelling.findLevel(exp, multiplier))
               const range = levelling.xpRange(level, multiplier)
               return {
                  jid,
                  name: data?.name || jid.split('@')[0],
                  exp,
                  level,
                  progress: exp - range.min,
                  max: range.xp,
                  role: Func.role(level).name || 'Warrior V'
               }
            })
            .sort((a, b) => b.exp - a.exp)

         const rankIndex = entries.findIndex(v => v.jid === m.sender)
         const show = Math.min(10, entries.length)

         let teks = `乂  *G L O B A L - R A N K*\n\n`
         teks += `“Kamu berada di peringkat *${rankIndex >= 0 ? rankIndex + 1 : '-'}* dari *${entries.length}* pengguna.”\n\n`
         teks += entries
            .slice(0, show)
            .map((v, i) =>
               `${i + 1}. *${v.name}*\n` +
               `    *✨ EXP :* ${Func.formatNumber(v.exp)}\n` +
               `    *🎗️ Level :* ${v.level} [ ${Func.formatNumber(Math.max(0, v.progress))} / ${Func.formatNumber(v.max)} ]\n` +
               `    *⚔️ Role :* ${v.role}`
            )
            .join('\n\n')
         teks += `\n\n${global.footer}`
         return conn.reply(m.chat, teks, m)
      } catch (e) {
         console.error(e)
         return conn.reply(m.chat, Func.texted('bold', '🚩 Gagal memuat leaderboard.'), m)
      }
   }
}
