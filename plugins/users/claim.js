module.exports = {
   help: ['claim'],
   tags: 'user',
   run: async (m, {
      conn,
      users,
      Func
   }) => {
      try {
         const timeClaim = 3600000
         const lastclaim = Number(users.lastclaim) || 0
         const timeout = lastclaim + timeClaim - Date.now()
         if (timeout <= 0) {
            const point = Func.randomInt(1, 1000)
            users.exp += point
            users.lastclaim = Date.now()
            return conn.reply(m.chat, Func.texted('bold', `🚩 Congratulations!, you got +${Func.formatNumber(point)} exp.`), m)
         }
         return conn.reply(m.chat, `*You have claimed, you can reclaim in the next hour.*\n\n*Timeout : [ ${Func.toTime(timeout)} ]*`, m)
      } catch (e) {
         console.error(e)
         conn.reply(m.chat, global.status.error, m)
      }
   },
   error: false
}
