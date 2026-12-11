
const { execFile } = require('node:child_process')
const { mkdir, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const path = require('node:path')
const { promisify } = require('node:util')

const execFileAsync = promisify(execFile)

module.exports = {
   help: ['hdvideo'],
   aliases: ['hdvid'],
   use: 'reply video',
   tags: 'tools',
   run: async (m, { conn, Func }) => {
      let dir
      try {
         const viewOnce = !m.quoted && m.msg.viewOnce
         const message = m.quoted || m
         const type = viewOnce ? m.mtype : ((message.msg || message).mimetype || '')
         if (!/video/.test(type)) return conn.reply(m.chat, Func.texted('bold', '🚩 Only for video.'), m)

         await conn.sendReact(m.chat, '🕒', m.key).catch(() => {})
         const startedAt = Date.now()
         const buffer = viewOnce
            ? await conn.downloadMediaMessage(m.msg)
            : await message.download()
         if (!buffer?.length) return conn.reply(m.chat, Func.texted('bold', '🚩 Failed to download video.'), m)

         const tmp = path.resolve('./tmp')
         await mkdir(tmp, { recursive: true })
         dir = await mkdtemp(path.join(tmp, 'hdvideo-'))
         const input = path.join(dir, 'input.mp4')
         const output = path.join(dir, 'output.mp4')
         await writeFile(input, buffer)
         await execFileAsync('ffmpeg', [
            '-nostdin', '-v', 'error', '-y', '-i', input,
            '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-level', '4.1', '-tune', 'film',
            '-x264-params', 'subme=9:psy=1:psy-rd=1.00,0.15:ref=4:bframes=3:b-pyramid=2:keyint=250:min-keyint=25:scenecut=40:rc-lookahead=60:qcomp=0.60:qpmax=69:qpstep=4:deblock=0,0',
            '-maxrate', '16500k', '-bufsize', '14400k', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output
         ], { timeout: 120000 })
         await conn.sendFile(m.chat, await readFile(output), 'hdvideo.mp4', `🍟 *Process* : ${Date.now() - startedAt} ms`, m)
      } catch (e) {
         console.error(e)
         await conn.reply(m.chat, global.status.error, m)
      } finally {
         if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {})
      }
   },
   premium: true,
   error: false
}