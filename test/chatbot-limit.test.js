const test = require('node:test')
const assert = require('node:assert/strict')
const { definitions, executeTool, runToolLoop, createCommandExecutor } = require('../lib/chatbot/tools')

const makePlugin = (name, extra = {}) => ({
   help: [name], filePath: `plugins/downloader/${name}.js`, tags: 'downloader', run: async () => {}, ...extra
})

test('limit-exhausted download gives friendly message and no slow ack or execution', async () => {
   const plugin = makePlugin('tiktok', { limit: true })
   const context = {
      ctx: { loadCmd: new Map([['tiktok', plugin]]) }, plugins: new Map([['tiktok', plugin]]),
      message: { isGroup: false, mtype: 'conversation', mentionedJid: [] }, participants: [],
      setting: {}, users: { limit: 0, registered: true }, groupSet: {}, env: {}, conn: { decodeJid: id => id },
      isAdmin: true, isBotAdmin: true, isOwner: false, isPrem: false
   }
   context.executeCommand = createCommandExecutor(context)
   let ack = 0
   let call = 0
   const result = await runToolLoop({
      prompt: 'download tiktok', history: [], tools: definitions, maxRounds: 5, hardMaxRounds: 7,
      prepareTool: async (name, args) => {
         const parsed = JSON.parse(args)
         const { command, url } = require('../lib/chatbot/tools/adapters/download').prepareDownloadMedia(parsed)
         context.executeCommand.validate(command, url, { allowLimited: true })
      },
      onSlowToolCall: async () => { ack += 1 },
      execute: async (name, args) => executeTool(name, args, context),
      callModel: async (_prompt, _history, options) => {
         call += 1
         if (call === 1) return { status: true, data: '', toolCalls: [{ id: 'dl', function: { name: 'download_media', arguments: '{"platform":"tiktok","url":"https://www.tiktok.com/@a/video/1"}' } }] }
         return { status: true, data: options?.extraMessages?.find(message => message.role === 'tool')?.content || '' }
      }
   })
   assert.equal(ack, 0)
   assert.match(result.data, /LIMIT_EXHAUSTED: Yah limit kakak habis\. Upgrade ke Premium untuk lanjut ya\./)
   assert.equal(context.users.limit, 0)
})

test('limit exhausted error is readable and suggests premium without changing limit', async () => {
   const plugin = makePlugin('tiktok', { limit: true })
   const context = {
      ctx: { loadCmd: new Map([['tiktok', plugin]]) }, plugins: new Map([['tiktok', plugin]]),
      message: { isGroup: false, mtype: 'conversation', mentionedJid: [] }, participants: [],
      setting: {}, users: { limit: 0, registered: true }, groupSet: {}, env: {}, conn: { decodeJid: id => id },
      isAdmin: true, isBotAdmin: true, isOwner: false, isPrem: false
   }
   await assert.rejects(createCommandExecutor(context)('tiktok', 'https://www.tiktok.com/@a/video/1', { allowLimited: true }), /LIMIT_EXHAUSTED: Yah limit kakak habis\. Upgrade ke Premium/)
   assert.equal(context.users.limit, 0)
})
