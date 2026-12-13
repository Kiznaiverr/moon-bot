const { Connection, Database, Function: Func, Config } = require('@spacemoonx/wabot')
const fs = require('fs')
const cron = require('node-cron')

require('./lib/system/config')
require('./lib/system/function')
require('./lib/system/scraper')

const sendStatus = payload => {
   if (typeof process.send === 'function') {
      try {
         process.send({ type: 'status', ...payload })
      } catch {}
   }
}

const heartbeatInterval = setInterval(() => {
   sendStatus({
      uptimeSeconds: process.uptime(),
      memoryRss: process.memoryUsage().rss
   })
}, 15_000)
heartbeatInterval.unref()

const connect = async () => {
   const url = process?.env?.DATABASE_URL
   const system = Database.create(url, Config.database)

   const conn = new Connection({
      plugins_dir: 'plugins',
      session_dir: system.session ? system.session : 'session',
      online: true,
      presence: true,
      bypass_ephemeral: true,
      pairing: Config.pairing,
      bot: id => id && (id.startsWith('BAE') || /[-]/.test(id)),
      custom_id: 'moonx'
   }, {
      browser: Config.pairing.browser,
      version: Config.pairing.version,
      shouldIgnoreJid: jid => {
         return /(newsletter|bot)/.test(jid)
      }
   })

   let dbLoaded = false
   let isPrepared = false
   conn.on('connect', async x => {
      sendStatus({
         ...(isPrepared ? { ready: true } : {}),
         waStatus: 'connected'
      })
      /** write log */
      if (x && typeof x === 'object' && x.message) console.log(x.display, x.message)
      /** load db */
      if (!dbLoaded) {
         dbLoaded = true
         global.db = { users: {}, groups: {}, chats: {}, setting: {}, statistic: {}, sticker: {}, ...(await system.database.fetch() || {}) }
         /** save db */
         await system.database.save(global.db)
      }
   })

   conn.on('baileys:connection.update', ({ connection }) => {
      if (connection === 'open') {
         sendStatus({
            ...(isPrepared ? { ready: true } : {}),
            waStatus: 'connected'
         })
      } else if (connection === 'close') {
         sendStatus({ waStatus: 'disconnected' })
      } else if (connection === 'connecting') {
         sendStatus({ waStatus: 'connecting' })
      }
   })

   conn.on('error', err => {
      sendStatus({ lastError: err?.message || String(err) })
      if (err.display) console.log(err.display, err.message)
      else console.log(err.message)
      if (err.message) Func.logFile(err.message)
   })

   conn.once('prepare', async x => {
      isPrepared = true
      sendStatus({
         ready: true,
         waStatus: 'connected',
         uptimeSeconds: process.uptime(),
         memoryRss: process.memoryUsage().rss
      })

      /** write log */
      console.log(x.display, x.message)

      /* auto restart if ram usage is over */
      const ramCheck = setInterval(() => {
         var ramUsage = process.memoryUsage().rss
         if (ramUsage >= Func.toBytes(Config.ram_limit)) {
            clearInterval(ramCheck)
            process.send('reset')
         }
      }, 60 * 1000)

      /** daily reset limit & statistic at 00.00 */
      cron.schedule('00 00 * * *', async () => {
         global.db.setting.lastReset = new Date * 1
         Object.values(global.db.users).filter(v => v.limit < Config.limit && !v.premium).map(v => v.limit = Config.limit)
         Object.entries(global.db.statistic).map(([_, prop]) => prop.today = 0)
      }, {
         scheduled: true,
         timezone: process.env.TZ
      })

      /** save database every 2 min */
      setInterval(async () => {
         if (global.db) await system.database.save(global.db)
      }, 120_000)

      /* backup database every 2 hour (send .json file to owner) */
      setInterval(async () => {
         if (global?.db?.setting?.autobackup) {
            await system.database.save(global.db)
            fs.writeFileSync(Config.database + '.json', JSON.stringify(global.db, null, null), 'utf-8')
            await conn.sock.sendFile(Config.owner + '@s.whatsapp.net', fs.readFileSync('./' + Config.database + '.json'), Config.database + '.json', '', null)
         }
      }, 2 * 60 * 60 * 1000)

      /** listeners */
      require('./lib/system/listeners')(conn, system)
   })
}
connect().catch(() => connect())
