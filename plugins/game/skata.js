const KBBI_URL = 'https://raw.githubusercontent.com/damzaky/kumpulan-kata-bahasa-indonesia-KBBI/master/list_1.0.0.txt'

let kbbiCache = null
let kbbiLoading = null

function getSyllableSuffix(word) {
   const w = word.toUpperCase()
   const isVowel = c => 'AIUEO'.includes(c)
   const digraphs = ['NG', 'NY', 'SY', 'KH']
   let vIdx = -1
   for (let i = w.length - 1; i >= 0; i--) {
      if (isVowel(w[i])) {
         vIdx = i
         break
      }
   }
   if (vIdx === -1) return w.slice(-2)
   while (vIdx > 0 && isVowel(w[vIdx - 1])) vIdx--
   let start = vIdx
   if (vIdx >= 2 && digraphs.includes(w.slice(vIdx - 2, vIdx))) {
      start = vIdx - 2
   } else if (vIdx >= 1 && !isVowel(w[vIdx - 1])) {
      start = vIdx - 1
   }
   const res = w.slice(start)
   return res.length >= 2 ? res : w.slice(-2)
}

function resolveNextPrefix(word, allWords, usedWords) {
   const used = new Set(usedWords)
   const candidates = [getSyllableSuffix(word), word.slice(-2), word.slice(-1)]
   for (const prefix of candidates) {
      if (!prefix) continue
      const hasMatch = allWords.some(w => w.startsWith(prefix) && !used.has(w))
      if (hasMatch) return prefix
   }
   return getSyllableSuffix(word)
}

async function getKbbi() {
   if (kbbiCache) return kbbiCache
   if (!kbbiLoading) {
      kbbiLoading = fetch(KBBI_URL)
         .then(res => {
            if (!res.ok) throw new Error(`KBBI HTTP ${res.status}`)
            return res.text()
         })
         .then(text => {
            const raw = text.split(/\r?\n/)
            const allWords = []
            const set = new Set()
            const prefixCount = new Map()
            for (const item of raw) {
               const w = item.trim().toUpperCase()
               if (/^[A-Z]+$/.test(w) && w.length >= 2 && !set.has(w)) {
                  set.add(w)
                  allWords.push(w)
                  const maxLen = Math.min(5, w.length)
                  for (let len = 1; len <= maxLen; len++) {
                     const p = w.slice(0, len)
                     prefixCount.set(p, (prefixCount.get(p) || 0) + 1)
                  }
               }
            }
            const starters = allWords.filter(w => {
               if (w.length < 4 || w.length > 8) return false
               const suffix = getSyllableSuffix(w)
               return (prefixCount.get(suffix) || 0) >= 20
            })
            kbbiCache = { allWords, starters: starters.length ? starters : allWords, set }
            return kbbiCache
         })
         .finally(() => {
            kbbiLoading = null
         })
   }
   return kbbiLoading
}

function formatScoreboard(room, Func, maxRounds) {
   const people = Object.entries(room.leaderboard).sort((a, b) => b[1].score - a[1].score)
   const show = Math.min(5, people.length)
   let teks = `乂  *S K A T A - S C O R E*\n\n`
   teks += people
      .slice(0, show)
      .map(([user, data], i) => {
         const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : ''
         return (
            `${i + 1}. @${user.split('@')[0]} ${medal}\n` +
            `    *( × )* : ${data.wrongAns}  –  *( √ )* : ${data.correctAns}  –  *EXP* : ${Func.formatNumber(data.score)}`
         )
      })
      .join('\n')
   teks += `\n\nSoal : [ ${room.playTimes} / ${maxRounds} ]\n`
   return { teks, people }
}

function finishGame(conn, room, reason, Func, maxRounds) {
   clearTimeout(room.startTime)
   clearTimeout(room.timer)
   const { teks, people } = formatScoreboard(room, Func, maxRounds)
   for (const [jid, data] of people) {
      if (global.db?.users?.[jid] && data.score > 0) {
         global.db.users[jid].exp = (global.db.users[jid].exp || 0) + data.score
      }
   }
   delete conn.skata[room.id]
   return conn.reply(room.id, `${teks}${reason}`, room.msg || room.m)
}

const MAX_ROUNDS = 10
const MAX_WRONGS = 3
const ROUND_TIMEOUT_MS = 120_000

module.exports = [{
   help: ['skata', 'sambungkata'],
   use: '<create|in|out|begin>',
   tags: 'game',
   run: async (m, {
      conn,
      args,
      usedPrefix,
      command,
      Func
   }) => {
      try {
         conn.skata = conn.skata || {}
         const id = m.chat
         const sub = (args[0] || '').toLowerCase()

         if (!sub) {
            return conn.reply(m.chat, info(usedPrefix, command), m)
         }

         if (sub === 'create' || sub === 'buat') {
            if (conn.skata[id]) {
               return conn.reply(m.chat, Func.texted('bold', `🚩 Sesi sudah tersedia dengan kode : "${conn.skata[id].code}"`), m)
            }
            const code = Func.makeId(4)
            let teks = `Sesi game Sambung Kata berhasil dibuat dengan kode : *${code}*\n\n`
            teks += `🚩 Jika ingin bermain solo kirim *${usedPrefix + command} begin*, kamu juga bisa mengajak temanmu bergabung dengan mengirimkan *${usedPrefix + command} in*`
            conn.skata[id] = {
               m: await conn.reply(m.chat, teks, m),
               msg: null,
               player: [m.sender],
               leaderboard: {
                  [m.sender]: {
                     score: 0,
                     correctAns: 0,
                     wrongAns: 0
                  }
               },
               code,
               creator: m.sender,
               id,
               playing: false,
               playTimes: 0,
               words: [],
               answer: '',
               prefix: '',
               wrongs: 0,
               startTime: setTimeout(() => {
                  if (conn.skata[id] && !conn.skata[id].playing) {
                     conn.reply(m.chat, Func.texted('bold', `🚩 Permainan tidak dimulai dalam waktu 2 menit, room "${code}" telah dihapus.`), conn.skata[id].m)
                     delete conn.skata[id]
                  }
               }, ROUND_TIMEOUT_MS),
               timer: null
            }
            return
         }

         if (sub === 'in' || sub === 'join') {
            const room = conn.skata[id]
            if (!room) return conn.reply(m.chat, Func.texted('bold', `🚩 Sesi tidak ditemukan, buat sesi terlebih dahulu dengan *${usedPrefix + command} create*`), m)
            if (room.playing) return conn.reply(m.chat, Func.texted('bold', `🚩 Tidak bisa bergabung karena permainan sedang berlangsung.`), m)
            if (room.player.includes(m.sender)) return conn.reply(m.chat, Func.texted('bold', `🚩 Kamu sudah berada di dalam sesi.`), m)

            room.player.push(m.sender)
            room.leaderboard[m.sender] = {
               score: 0,
               correctAns: 0,
               wrongAns: 0
            }
            return conn.reply(m.chat, Func.texted('bold', `🚩 Berhasil masuk ke dalam sesi (${room.player.length} pemain).`), m)
         }

         if (sub === 'out' || sub === 'leave') {
            const room = conn.skata[id]
            if (!room) return conn.reply(m.chat, Func.texted('bold', `🚩 Tidak ada sesi Sambung Kata di grup ini.`), m)
            if (room.playing) return conn.reply(m.chat, Func.texted('bold', `🚩 Tidak bisa keluar dari sesi karena permainan sedang berlangsung.`), m)

            if (room.creator === m.sender) {
               clearTimeout(room.startTime)
               delete conn.skata[id]
               return conn.reply(m.chat, Func.texted('bold', `🚩 Karena kamu pembuat sesi, sesi dengan kode "${room.code}" telah dihapus.`), m)
            }
            if (!room.player.includes(m.sender)) {
               return conn.reply(m.chat, Func.texted('bold', `🚩 Kamu tidak berada di dalam sesi Sambung Kata.`), m)
            }
            room.player = room.player.filter(p => p !== m.sender)
            delete room.leaderboard[m.sender]
            return conn.reply(m.chat, Func.texted('bold', `🚩 Berhasil keluar dari sesi Sambung Kata.`), m)
         }

         if (sub === 'begin' || sub === 'start') {
            const room = conn.skata[id]
            if (!room) return conn.reply(m.chat, Func.texted('bold', `🚩 Sesi tidak ditemukan, buat sesi terlebih dahulu dengan *${usedPrefix + command} create*`), m)
            if (room.creator !== m.sender) {
               return conn.reply(m.chat, Func.texted('bold', `🚩 Permainan hanya bisa dimulai oleh @${room.creator.split('@')[0]} sebagai pembuat sesi.`), m)
            }
            if (room.playing) return conn.reply(m.chat, Func.texted('bold', `🚩 Permainan sedang berlangsung.`), m)

            const { starters, allWords } = await getKbbi()
            if (!starters.length) return conn.reply(m.chat, Func.texted('bold', `🚩 Gagal memuat kamus KBBI, coba lagi nanti.`), m)

            clearTimeout(room.startTime)
            room.playing = true
            const kata = Func.random(starters)
            room.answer = kata
            room.words.push(kata)
            room.prefix = resolveNextPrefix(kata, allWords, room.words)
            room.playTimes = 1

            const people = Object.entries(room.leaderboard).sort((a, b) => b[1].score - a[1].score)
            let teks = `乂  *S A M B U N G - K A T A*\n\n`
            teks += `Mulai : *${kata}*\n`
            teks += `Lanjut : *${room.prefix}... ?*\n\n`
            teks += `Pemain :\n`
            teks += people
               .map(([user, data], i) =>
                  `${i + 1}. @${user.split('@')[0]}\n    *( × )* : ${data.wrongAns}  –  *( √ )* : ${data.correctAns}  –  *EXP* : ${Func.formatNumber(data.score)}`
               )
               .join('\n')
            teks += `\n\nSoal : [ ${room.playTimes} / ${MAX_ROUNDS} ]\n`
            teks += `Silahkan jawab langsung di chat tanpa perlu me-reply pesan.`

            room.msg = await conn.reply(m.chat, teks, m)
            room.timer = setTimeout(() => {
               if (conn.skata[id]) {
                  conn.reply(m.chat, Func.texted('bold', `🚩 Tidak ada penjawab pada soal pertama, room "${room.code}" telah dihapus.`), room.msg)
                  delete conn.skata[id]
               }
            }, ROUND_TIMEOUT_MS)
            return
         }

         return conn.reply(m.chat, info(usedPrefix, command), m)
      } catch (e) {
         console.error(e)
         return conn.reply(m.chat, Func.texted('bold', '🚩 Terjadi kesalahan pada game Sambung Kata.'), m)
      }
   },
   group: true,
   limit: true,
   game: true
}, {
   run: async (m, {
      conn,
      body,
      prefixes,
      env,
      Func
   }) => {
      try {
         conn.skata = conn.skata || {}
         const room = conn.skata[m.chat]
         if (!room || !room.playing || !room.player.includes(m.sender)) return
         if (!body || prefixes.includes(body.charAt(0))) return

         const answer = body.trim().split(/\s+/)[0].toUpperCase()
         if (!/^[A-Z]+$/.test(answer)) return

         const { allWords, set } = await getKbbi()
         const expectedPrefix = room.prefix || getSyllableSuffix(room.answer)
         const scores = room.leaderboard[m.sender]

         clearTimeout(room.timer)

         const scheduleIdleTimeout = () => {
            room.timer = setTimeout(() => {
               if (!conn.skata[m.chat]) return
               if (room.playTimes === 1) {
                  conn.reply(m.chat, Func.texted('bold', `🚩 Tidak ada aktivitas dalam kurun waktu 2 menit, permainan dibatalkan.`), room.msg)
                  delete conn.skata[m.chat]
               } else {
                  finishGame(conn, room, 'Waktu habis, berikut ini adalah skor akhir.', Func, MAX_ROUNDS)
               }
            }, ROUND_TIMEOUT_MS)
         }

         if (room.words.includes(answer)) {
            scheduleIdleTimeout()
            return conn.reply(m.chat, Func.texted('bold', `🚩 Kata "${answer}" sudah digunakan, silakan cari kata lain.`), m)
         }

         if (!answer.startsWith(expectedPrefix)) {
            room.wrongs += 1
            scores.wrongAns += 1
            if (room.wrongs >= MAX_WRONGS) {
               return finishGame(conn, room, `Permainan selesai karena ${MAX_WRONGS}x menjawab salah, berikut ini adalah skor akhir.`, Func, MAX_ROUNDS)
            }
            scheduleIdleTimeout()
            return conn.reply(m.chat, `🚩 Kata harus dimulai dari awalan *"${expectedPrefix}"*.`, m)
         }

         if (!set.has(answer)) {
            room.wrongs += 1
            scores.wrongAns += 1
            if (room.wrongs >= MAX_WRONGS) {
               return finishGame(conn, room, `Permainan selesai karena ${MAX_WRONGS}x menjawab salah, berikut ini adalah skor akhir.`, Func, MAX_ROUNDS)
            }
            scheduleIdleTimeout()
            return conn.reply(m.chat, `🚩 Kata *"${answer}"* tidak terdapat di dalam KBBI.`, m)
         }

         const reward = Func.randomInt(env.min_reward, env.max_reward)
         room.playTimes += 1
         room.words.push(answer)
         room.answer = answer
         room.prefix = resolveNextPrefix(answer, allWords, room.words)
         scores.score += reward
         scores.correctAns += 1

         if (room.playTimes >= MAX_ROUNDS) {
            return finishGame(conn, room, 'Permainan selesai, berikut ini adalah skor akhir.', Func, MAX_ROUNDS)
         }

         let teks = `乂  *S A M B U N G - K A T A*\n\n`
         teks += `Lanjut : *${answer}*\n`
         teks += `Awalan : *${room.prefix}... ?*\n\n`
         teks += `Soal : [ ${room.playTimes} / ${MAX_ROUNDS} ]\n`
         teks += `Silahkan teruskan kata di atas tanpa perlu me-reply pesan.`
         room.msg = await conn.reply(m.chat, teks, m)
         scheduleIdleTimeout()
      } catch (e) {
         console.error(e)
      }
   },
   group: true,
   game: true
}]

const info = (prefix, command) => {
   return `乂  *S A M B U N G - K A T A*

Permainan menyambung kata sesuai kamus KBBI berdasarkan suku kata terakhir.

*Aturan Main :*
➠ Minimal terdapat 1 pemain di dalam 1 sesi.
➠ Permainan berlangsung maksimal ${MAX_ROUNDS} soal (timeout 2 menit per soal, maks ${MAX_WRONGS}x salah).
➠ Setiap jawaban benar mendapat reward EXP yang diakumulasi di akhir permainan.

*Command :*
➠ *${prefix + command} create* — Membuat sesi baru.
➠ *${prefix + command} in* — Masuk ke dalam sesi.
➠ *${prefix + command} out* — Keluar dari sesi.
➠ *${prefix + command} begin* — Memulai permainan.`
}
