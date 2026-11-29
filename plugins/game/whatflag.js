const FLAGS_URL = 'https://raw.githubusercontent.com/Kiznaiverr/api-database/master/games/tebakbendera2.json'

let flagsCache = null
async function getFlags(Func) {
   if (Array.isArray(flagsCache) && flagsCache.length) return flagsCache
   const data = await Func.fetchJson(FLAGS_URL)
   flagsCache = Array.isArray(data) ? data : []
   return flagsCache
}

module.exports = [{
   help: ['whatflag'],
   aliases: ['flagclue', 'flagskip'],
   tags: 'game',
   run: async (m, {
      conn,
      usedPrefix,
      command,
      env,
      Func
   }) => {
      conn.whatflag = conn.whatflag || {}
      const id = m.chat
      const timeout = env.timer || 120_000

      if (command === 'whatflag') {
         if (id in conn.whatflag) {
            return conn.reply(m.chat, '*^ Soal ini belum terjawab!*', conn.whatflag[id][0])
         }
         try {
            const list = await getFlags(Func)
            const json = Func.random(list)
            if (!json?.img || !json?.name) throw new Error('Data bendera kosong')
            let teks = `乂  *W H A T F L A G*\n\n`
            teks += `Apa nama negara yang menggunakan bendera ini?\n\n`
            teks += `Timeout : [ *${timeout / 1000 / 60} menit* ]\n`
            teks += `Reply pesan ini untuk menjawab, kirim *${usedPrefix}flagclue* untuk bantuan, dan *${usedPrefix}flagskip* untuk menghapus sesi.`
            conn.whatflag[id] = [
               await conn.sendFile(m.chat, json.img, 'image.jpg', teks, m),
               json,
               setTimeout(() => {
                  if (conn.whatflag[id]) {
                     conn.reply(m.chat, `*Waktu habis!*\nJawaban : *${json.name}*`, conn.whatflag[id][0])
                     delete conn.whatflag[id]
                  }
               }, timeout)
            ]
         } catch (e) {
            console.error(e)
            return conn.reply(m.chat, Func.texted('bold', '🚩 Gagal memuat soal tebak bendera.'), m)
         }
      } else if (command === 'flagclue') {
         if (!(id in conn.whatflag)) return
         const clue = conn.whatflag[id][1].name.replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_')
         return conn.reply(m.chat, `🚩 Clue : \`\`\`${clue}\`\`\``, m)
      } else if (command === 'flagskip') {
         if (!(id in conn.whatflag)) return
         clearTimeout(conn.whatflag[id][2])
         delete conn.whatflag[id]
         return conn.reply(m.chat, Func.texted('bold', '✅ Sesi permainan whatflag berhasil dihapus.'), m)
      }
   },
   group: true,
   limit: true,
   game: true
}, {
   run: async (m, {
      conn,
      body,
      users,
      prefixes,
      env,
      Func
   }) => {
      try {
         const id = m.chat
         conn.whatflag = conn.whatflag || {}
         if (!m.quoted || !/flagclue|flagskip/i.test(m.quoted.text || '')) return
         if (!(id in conn.whatflag)) {
            return conn.reply(m.chat, Func.texted('bold', `🚩 Soal tersebut telah berakhir, kirim *${prefixes[0]}whatflag* untuk soal baru.`), m)
         }
         if (m.quoted.id !== conn.whatflag[id][0]?.key?.id) return
         if (!body || ['Timeout', ''].includes(body)) return

         const json = conn.whatflag[id][1]
         const reward = Func.randomInt(env.min_reward, env.max_reward)
         if (body.trim().toLowerCase() === json.name.toLowerCase()) {
            clearTimeout(conn.whatflag[id][2])
            delete conn.whatflag[id]
            users.exp += reward
            return conn.reply(m.chat, `✅ Benar! *+${Func.formatNumber(reward)}* EXP`, m)
         }
         return conn.reply(m.chat, '❌ Salah!', m)
      } catch (e) {
         console.error(e)
      }
   },
   group: true,
   game: true
}]
