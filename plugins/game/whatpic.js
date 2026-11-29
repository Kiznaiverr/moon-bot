const WHATPIC_URL = 'https://raw.githubusercontent.com/Kiznaiverr/api-database/master/games/tebakgambar.json'

let whatpicCache = null
async function getWhatpic(Func) {
   if (Array.isArray(whatpicCache) && whatpicCache.length) return whatpicCache
   const data = await Func.fetchJson(WHATPIC_URL)
   whatpicCache = Array.isArray(data) ? data : []
   return whatpicCache
}

module.exports = [{
   help: ['whatpic'],
   aliases: ['wpclue', 'wpskip'],
   tags: 'game',
   run: async (m, {
      conn,
      usedPrefix,
      command,
      env,
      Func
   }) => {
      conn.whatpic = conn.whatpic || {}
      const id = m.chat
      const timeout = env.timer || 120_000

      if (command === 'whatpic') {
         if (id in conn.whatpic) {
            return conn.reply(m.chat, '*^ Soal ini belum terjawab!*', conn.whatpic[id][0])
         }
         try {
            const list = await getWhatpic(Func)
            const json = Func.random(list)
            if (!json?.img || !json?.jawaban) throw new Error('Data whatpic kosong')
            let teks = `乂  *W H A T P I C*\n\n`
            teks += `${json.deskripsi || 'Tebak gambar berikut ini!'}\n\n`
            teks += `Timeout : [ *${timeout / 1000 / 60} menit* ]\n`
            teks += `Reply pesan ini untuk menjawab, kirim *${usedPrefix}wpclue* untuk bantuan, dan *${usedPrefix}wpskip* untuk menghapus sesi.`
            conn.whatpic[id] = [
               await conn.sendFile(m.chat, json.img, 'image.jpg', teks, m),
               json,
               setTimeout(() => {
                  if (conn.whatpic[id]) {
                     conn.reply(m.chat, `*Waktu habis!*\nJawaban : *${json.jawaban}*`, conn.whatpic[id][0])
                     delete conn.whatpic[id]
                  }
               }, timeout)
            ]
         } catch (e) {
            console.error(e)
            return conn.reply(m.chat, Func.texted('bold', '🚩 Gagal memuat soal whatpic.'), m)
         }
      } else if (command === 'wpclue') {
         if (!(id in conn.whatpic)) return
         const clue = conn.whatpic[id][1].jawaban.replace(/[aiueo]/gi, '_')
         return conn.reply(m.chat, `🚩 Clue : \`\`\`${clue}\`\`\``, m)
      } else if (command === 'wpskip') {
         if (!(id in conn.whatpic)) return
         clearTimeout(conn.whatpic[id][2])
         delete conn.whatpic[id]
         return conn.reply(m.chat, Func.texted('bold', '✅ Sesi permainan whatpic berhasil dihapus.'), m)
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
         conn.whatpic = conn.whatpic || {}
         if (!m.quoted || !/wpclue|wpskip/i.test(m.quoted.text || '')) return
         if (!(id in conn.whatpic)) {
            return conn.reply(m.chat, Func.texted('bold', `🚩 Soal tersebut telah berakhir, kirim *${prefixes[0]}whatpic* untuk soal baru.`), m)
         }
         if (m.quoted.id !== conn.whatpic[id][0]?.key?.id) return
         if (!body || ['Timeout', ''].includes(body)) return

         const json = conn.whatpic[id][1]
         const reward = Func.randomInt(env.min_reward, env.max_reward)
         if (body.trim().toLowerCase() === json.jawaban.toLowerCase().trim()) {
            clearTimeout(conn.whatpic[id][2])
            delete conn.whatpic[id]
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
