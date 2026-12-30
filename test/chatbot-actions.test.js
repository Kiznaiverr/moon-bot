const test = require('node:test')
const assert = require('node:assert/strict')
const { definitions, executeTool, runToolLoop, createCommandExecutor, prepareTool } = require('../lib/chatbot/tools')

const makePlugin = (name, extra = {}) => ({
   help: [name], filePath: `plugins/downloader/${name}.js`, tags: 'downloader', run: async () => {}, ...extra
})

test('download media maps platforms and validates explicit URLs', async () => {
   const calls = []
   const context = {
      plugins: new Map([['ytmp4', makePlugin('ytmp4')], ['ytmp3', makePlugin('ytmp3')], ['tiktok', makePlugin('tiktok')]]),
      executeCommand: async (command, url, options) => { calls.push({ command, url, options }); return { executed: command } },
      message: { isGroup: false }, participants: [], conn: { decodeJid: id => id }, isAdmin: true, isBotAdmin: true,
      isOwner: false, isPrem: false, users: { limit: 5 }, setting: {}, groupSet: {}, env: {}
   }
   await executeTool('download_media', '{"platform":"youtube","format":"video","url":"https://youtu.be/x"}', context)
   await executeTool('download_media', '{"platform":"youtube","format":"audio","url":"https://www.youtube.com/watch?v=x"}', context)
   await executeTool('download_media', '{"platform":"tiktok","url":"https://www.tiktok.com/@a/video/1"}', context)
   assert.deepEqual(calls.map(item => item.command), ['ytmp4', 'ytmp3', 'tiktok'])
   assert.ok(calls.every(item => item.options.allowLimited === true))
   await assert.rejects(executeTool('download_media', '{"platform":"tiktok","url":"https://example.com"}', context), /URL does not match tiktok/)
   await assert.rejects(executeTool('download_media', '{"platform":"spotify","format":"video","url":"https://spotify.com/x"}', context), /audio downloads only/)
})

test('limited download is deducted only after command succeeds and generic command stays denied', async () => {
   const plugin = makePlugin('ytmp4', { limit: true })
   let ran = 0
   const context = {
      ctx: { loadCmd: new Map([['ytmp4', plugin]]) }, plugins: new Map([['ytmp4', plugin]]),
      message: { isGroup: false, mtype: 'conversation', mentionedJid: [] }, participants: [],
      setting: {}, users: { limit: 3, registered: true }, groupSet: {}, env: {}, conn: { decodeJid: id => id },
      isAdmin: true, isBotAdmin: true, isOwner: false, isPrem: false
   }
   const execute = createCommandExecutor(context)
   await assert.rejects(execute('ytmp4', 'https://youtu.be/x'), /Limited commands are unavailable/)
   await execute('ytmp4', 'https://youtu.be/x', { allowLimited: true })
   assert.equal(context.users.limit, 2)
   const denied = { ...context, users: { limit: 0, registered: true } }
   await assert.rejects(createCommandExecutor(denied)('ytmp4', 'https://youtu.be/x', { allowLimited: true }), /LIMIT_EXHAUSTED: Yah limit kakak habis\. Upgrade ke Premium/)
   const failing = { ...plugin, run: async () => { ran += 1; throw new Error('failed') } }
   const failedContext = { ...context, ctx: { loadCmd: new Map([['ytmp4', failing]]) }, users: { limit: 2, registered: true } }
   await assert.rejects(createCommandExecutor(failedContext)('ytmp4', 'https://youtu.be/x', { allowLimited: true }), /failed/)
   assert.equal(failedContext.users.limit, 2)
   assert.equal(ran, 1)
})

test('moderation requires group admin, bot admin, and explicit member target', async () => {
   const calls = []
   const context = {
      plugins: new Map(), executeCommand: async (action, target) => { calls.push([action, target]); return { executed: action } },
      message: { isGroup: true, mentionedJid: ['628123456789@s.whatsapp.net'] },
      participants: [{ id: '628123456789@s.whatsapp.net', phoneNumber: '628123456789@s.whatsapp.net' }],
      isAdmin: true, isBotAdmin: true, isOwner: false, isPrem: false, setting: {}, users: { registered: true }, groupSet: {}, env: {}, conn: { decodeJid: id => id }
   }
   await executeTool('moderate_member', '{"action":"warn","target":"628123456789@s.whatsapp.net"}', context)
   assert.deepEqual(calls, [['warn', '628123456789@s.whatsapp.net']])
   await assert.rejects(executeTool('moderate_member', '{"action":"kick","target":"628123456789@s.whatsapp.net"}', { ...context, isAdmin: false }), /Group admin permission required/)
   await assert.doesNotReject(executeTool('moderate_member', '{"action":"kick","target":"628123456789@s.whatsapp.net"}', { ...context, isAdmin: false, isOwner: true }))
   await assert.rejects(executeTool('moderate_member', '{"action":"kick","target":"628123456789@s.whatsapp.net"}', { ...context, isBotAdmin: false }), /Bot admin permission required/)
   await assert.rejects(executeTool('moderate_member', '{"action":"kick","target":"628999999999@s.whatsapp.net"}', context), /Target is not a group participant/)
   await assert.rejects(executeTool('moderate_member', '{"action":"unknown","target":"628123456789@s.whatsapp.net"}', context), /Unsupported moderation action/)
})

test('download ack happens only after validation and never repeats', async () => {
   const events = []
   let call = 0
   const result = await runToolLoop({
      prompt: 'download this', history: [], tools: definitions, maxRounds: 5, hardMaxRounds: 7,
      prepareTool: async () => { events.push('validate') },
      onSlowToolCall: async () => { events.push('ack') },
      execute: async () => { events.push('execute'); return { downloaded: true } },
      callModel: async () => {
         call += 1
         if (call === 1) return { status: true, data: '', toolCalls: [{ id: 'dl', function: { name: 'download_media', arguments: '{"platform":"tiktok","url":"https://www.tiktok.com/@a/video/1"}' } }] }
         return { status: true, data: 'Sudah.' }
      }
   })
   assert.equal(result.data, 'Sudah.')
   assert.deepEqual(events, ['validate', 'ack', 'execute'])
})

test('capability lookup does not send slow ack', async () => {
   let calls = 0
   let ack = 0
   await runToolLoop({
      prompt: 'what can you do', history: [], tools: definitions, maxRounds: 5,
      onSlowToolCall: async () => { ack += 1 },
      execute: async () => ({}),
      callModel: async () => {
         calls += 1
         return calls === 1 ? { status: true, data: '', toolCalls: [{ id: 'cap', function: { name: 'get_bot_capabilities', arguments: '{}' } }] } : { status: true, data: 'kapabilitas' }
      }
   })
   assert.equal(ack, 0)
})
