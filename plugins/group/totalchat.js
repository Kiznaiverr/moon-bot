module.exports = {
   help: ['totalchat', 'resettc'],
   use: 'totalchat',
   tags: 'group',
   run: async (m, {
      conn,
      command,
      participants,
      groupSet,
      isAdmin,
      isOwner,
      Func
   }) => {
      try {
         const members = groupSet?.member || {}
         const participantJids = new Set(participants.map(v => conn.decodeJid(v.phoneNumber || v.id)).filter(Boolean))
         if (command === 'totalchat') {
            const data = Object.entries(members)
               .filter(([jid, member]) => participantJids.has(conn.decodeJid(jid)) && member.chat > 0)
               .map(([jid, member]) => {
                  const decodedJid = conn.decodeJid(jid)
                  const name = global.db.users[decodedJid]?.name?.replace(/[\r\n]/g, ' ').trim()
                  return {
                     jid: decodedJid,
                     label: name ? `@${name}` : decodedJid.replace(/@.+/, ''),
                     count: member.chat
                  }
               })
            if (data.length < 1) {
               return conn.reply(m.chat, Func.texted('bold', '🚩 There is no chat for this group yet.'), m)
            }
            const text = data
               .sort((a, b) => b.count - a.count)
               .map(v => `- ${v.label} : ${v.count}`)
               .join('\n')
            return conn.reply(m.chat, text, m)
         } else if (command === 'resettc') {
            if (!isAdmin && !isOwner) return conn.reply(m.chat, global.status.admin, m)
            for (const jid of Object.keys(members)) {
               if (participantJids.has(conn.decodeJid(jid))) {
                  members[jid].chat = 0
               } else {
                  delete members[jid]
               }
            }
            return conn.reply(m.chat, Func.texted('bold', '🚩 Total chat has been reset.'), m)
         }
      } catch (e) {
         console.error(e)
         return conn.reply(m.chat, global.status.error, m)
      }
   },
   error: false,
   group: true
}
