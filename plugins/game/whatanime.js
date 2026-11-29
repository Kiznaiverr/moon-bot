const cheerio = require('cheerio')

async function fetchRandomAnimeCharacter() {
   const offsets = [0, 50, 100, 150, 200, 250, 300, 350, 400, 450]
   const limit = offsets[Math.floor(Math.random() * offsets.length)]
   const res = await fetch(`https://myanimelist.net/character.php?limit=${limit}`, {
      headers: {
         'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
   })
   if (!res.ok) throw new Error(`MAL HTTP ${res.status}`)
   const html = await res.text()
   const $ = cheerio.load(html)
   const items = []

   $('tr.ranking-list').each((_, el) => {
      const nameEl = $(el).find('td.people a').first()
      const rawName = nameEl.text().trim()
      const anime = $(el).find('td.animeography a').first().text().trim() || '-'
      const imgEl = $(el).find('td.people img').first()
      const rawImg = imgEl.attr('data-src') || imgEl.attr('src') || ''
      if (!rawName || !rawImg) return

      const name = rawName.includes(',')
         ? rawName.split(',').map(s => s.trim()).reverse().join(' ')
         : rawName
      const image = rawImg.replace(/\/r\/\d+x\d+/, '').split('?')[0]
      items.push({ name, anime, image })
   })

   if (!items.length) throw new Error('Karakter tidak ditemukan')
   return items[Math.floor(Math.random() * items.length)]
}

module.exports = [{
   help: ['whatanime'],
   aliases: ['waclue', 'waskip'],
   tags: 'game',
   run: async (m, {
      conn,
      usedPrefix,
      command,
      env,
      Func
   }) => {
      conn.whatanime = conn.whatanime || {}
      const id = m.chat
      const timeout = env.timer || 120_000

      if (command === 'whatanime') {
         if (id in conn.whatanime) {
            return conn.reply(m.chat, '*^ Soal ini belum terjawab!*', conn.whatanime[id][0])
         }
         try {
            m.react('🕒')
            const json = await fetchRandomAnimeCharacter()
            let teks = `乂  *W H A T A N I M E*\n\n`
            teks += `Siapa nama karakter anime ini?\n\n`
            teks += `Timeout : [ *${timeout / 1000 / 60} menit* ]\n`
            teks += `Reply pesan ini untuk menjawab, kirim *${usedPrefix}waclue* untuk bantuan, dan *${usedPrefix}waskip* untuk menghapus sesi.`
            conn.whatanime[id] = [
               await conn.sendFile(m.chat, json.image, 'image.jpg', teks, m),
               json,
               setTimeout(() => {
                  if (conn.whatanime[id]) {
                     conn.reply(m.chat, `*Waktu habis!*\nJawaban : *${json.name}*`, conn.whatanime[id][0])
                     delete conn.whatanime[id]
                  }
               }, timeout)
            ]
         } catch (e) {
            console.error(e)
            return conn.reply(m.chat, Func.texted('bold', '🚩 Gagal mengambil data karakter anime.'), m)
         }
      } else if (command === 'waclue') {
         if (!(id in conn.whatanime)) return
         const data = conn.whatanime[id][1]
         const clue = data.name.replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_')
         return conn.reply(m.chat, `🚩 Clue : \`\`\`${clue}\`\`\`\nAnime : *${data.anime}*`, m)
      } else if (command === 'waskip') {
         if (!(id in conn.whatanime)) return
         clearTimeout(conn.whatanime[id][2])
         delete conn.whatanime[id]
         return conn.reply(m.chat, Func.texted('bold', '✅ Sesi permainan whatanime berhasil dihapus.'), m)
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
         conn.whatanime = conn.whatanime || {}
         if (!m.quoted || !/waclue|waskip/i.test(m.quoted.text || '')) return
         if (!(id in conn.whatanime)) {
            return conn.reply(m.chat, Func.texted('bold', `🚩 Soal tersebut telah berakhir, kirim *${prefixes[0]}whatanime* untuk soal baru.`), m)
         }
         if (m.quoted.id !== conn.whatanime[id][0]?.key?.id) return
         if (!body || ['Timeout', ''].includes(body)) return

         const json = conn.whatanime[id][1]
         const reward = Func.randomInt(env.min_reward, env.max_reward)
         if (body.trim().toLowerCase() === json.name.toLowerCase()) {
            clearTimeout(conn.whatanime[id][2])
            delete conn.whatanime[id]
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
