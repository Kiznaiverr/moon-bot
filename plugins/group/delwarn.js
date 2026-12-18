module.exports = {
   help: ['delwarn'],
   tags: 'group',
   run: async (m, {
      conn,
      users,
      groupSet,
      Func
   }) => {
      try {
         const check = m.isGroup ? groupSet?.member?.[m.sender] : users
         const warning = Number(check?.warning)
         if (!Number.isFinite(warning) || warning <= 0) {
            return conn.reply(m.chat, Func.texted('bold', '🚩 You have no warning points.'), m)
         }

         const forExp = Math.round(0.5 * users.exp)
         const forLimit = Math.round(0.5 * users.limit)
         if (users.exp < forExp || users.limit < forLimit) {
            return conn.reply(m.chat, Func.texted('bold', '🚩 The assets you have are not enough to remove the warning points.'), m)
         }

         users.exp -= forExp
         users.limit -= forLimit
         check.warning = warning - 1
         let teks = '- ' + Func.h2k(forExp) + ' Exp (-50%)\n'
         teks += '- ' + Func.h2k(forLimit) + ' Limit (-50%)\n'
         teks += '*Successfully removed 1 warning point.*'
         return conn.reply(m.chat, teks, m)
      } catch (e) {
         console.error(e)
         conn.reply(m.chat, global.status.error, m)
      }
   },
   error: false
}
