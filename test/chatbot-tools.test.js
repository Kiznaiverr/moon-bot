const test = require('node:test')
const assert = require('node:assert/strict')
const { definitions, executeTool, runToolLoop, createCommandExecutor, createGroupFeatureSetter, createGroupInfoUpdater } = require('../lib/chatbot/tools')

const makeCommandContext = (plugin, overrides = {}) => ({
   ctx: { loadCmd: new Map([[plugin.help[0], plugin]]) }, plugins: new Map(),
   message: { isGroup: true, mtype: 'conversation', mentionedJid: [] }, participants: [],
   setting: {}, users: { registered: true }, groupSet: {}, env: {},
   conn: { decodeJid: jid => jid }, isAdmin: true, isBotAdmin: true,
   isOwner: false, isPrem: false, ...overrides
})

test('capability tool lists plugin command metadata', () => {
   const plugins = new Map([
      ['warn', { tags: 'admin', help: ['warn', 'unwarn'], aliases: ['addwarn'], use: 'mention / reply' }],
      ['play', { tags: 'downloader', help: ['play'], use: 'song' }]
   ])

   const result = executeTool('get_bot_capabilities', '{"category":"admin","includeAll":true}', { plugins })
   assert.deepEqual(result, [{ category: 'admin', commands: ['warn', 'unwarn', 'addwarn'], description: 'mention / reply' }])
})

test('capability lookup returns compact overview, matched commands, and explicit full catalog', () => {
   const plugins = new Map([
      ['download', { tags: 'downloader', help: ['tiktok', 'youtube'], use: 'URL' }],
      ['convert', { tags: 'converter', help: ['sticker', 'toimg'] }],
   ])
   assert.deepEqual(executeTool('get_bot_capabilities', '{}', { plugins }), [
      { category: 'downloader', commandCount: 2, examples: ['tiktok', 'youtube'] },
      { category: 'converter', commandCount: 2, examples: ['sticker', 'toimg'] },
   ])
   assert.deepEqual(executeTool('get_bot_capabilities', '{"query":"tik"}', { plugins }), [
      { category: 'downloader', commands: ['tiktok', 'youtube'], description: 'URL' },
   ])
   assert.equal(executeTool('get_bot_capabilities', '{"includeAll":true}', { plugins }).length, 2)
   assert.throws(() => executeTool('get_bot_capabilities', '{"includeAll":"yes"}', { plugins }), /includeAll must be a boolean/)
})

test('menu tool returns categories and commands on demand', () => {
   const plugins = new Map([
      ['one', { filePath: 'plugins/downloader/one.js', tags: 'downloader', help: ['tiktok', 'ytmp3'] }],
      ['two', { filePath: 'plugins/tools/two.js', tags: 'tools', help: ['calculator'] }],
   ])
   const context = { plugins, setting: { hidden: [], error: [], pluginDisable: [] } }
   assert.deepEqual(executeTool('get_bot_menu', '{}', context), [
      { category: 'downloader', commandCount: 2 },
      { category: 'tools', commandCount: 1 },
   ])
   assert.deepEqual(executeTool('get_bot_menu', '{"category":"tools"}', context), [
      { category: 'tools', commandCount: 1, commands: ['calculator'] },
   ])
   assert.equal(executeTool('get_bot_menu', '{"full":true}', context).length, 2)
   assert.throws(() => executeTool('get_bot_menu', '{"full":"yes"}', context), /full must be a boolean/)
})

test('knowledge tool returns curated matching records and rejects invalid arguments', () => {
   const result = executeTool('search_bot_knowledge', '{"query":"permission"}', { plugins: new Map() })
   assert.ok(result.length > 0)
   assert.ok(result.every(entry => `${entry.title} ${entry.content}`.toLowerCase().includes('permission')))
   assert.throws(() => executeTool('search_bot_knowledge', '{"category":false}', { plugins: new Map() }), /category must be a string/)
   assert.ok(definitions.some(tool => tool.function.name === 'search_bot_knowledge'))
})

test('group feature tool changes only supported group settings', () => {
   const groupSet = {}
   const setGroupFeature = createGroupFeatureSetter({ message: { isGroup: true }, groupSet, isAdmin: true, isBotAdmin: true })
   const result = executeTool('set_group_feature', '{"feature":"chatbot","enabled":false}', { plugins: new Map(), setGroupFeature })
   assert.deepEqual(result, { feature: 'chatbot', enabled: false })
   assert.equal(groupSet.chatbot, false)
   assert.throws(() => executeTool('set_group_feature', '{"feature":"mute","enabled":true}', { setGroupFeature }), /Unsupported group feature/)
   assert.throws(() => executeTool('set_group_feature', '{"feature":"chatbot","enabled":"yes"}', { setGroupFeature }), /enabled must be a boolean/)
})

test('group feature tool requires group admin and bot admin separately, with owner bypass for group admin', () => {
   const feature = (overrides = {}) => createGroupFeatureSetter({
      message: { isGroup: true }, groupSet: {}, isAdmin: true, isBotAdmin: true, isOwner: false, ...overrides
   })
   assert.throws(() => feature({ message: { isGroup: false } })('chatbot', true), /requires group chat/)
   assert.throws(() => feature({ isAdmin: false })('chatbot', true), /Group admin permission required/)
   assert.doesNotThrow(() => feature({ isAdmin: false, isOwner: true })('chatbot', true))
   assert.throws(() => feature({ isAdmin: false, isOwner: true, isBotAdmin: false })('antilink', true), /Bot admin permission required/)
   assert.doesNotThrow(() => feature({ isBotAdmin: false })('adminonly', true))
})

test('group info tool updates explicit subject and description', async () => {
   const calls = []
   const updateGroupInfo = createGroupInfoUpdater({
      message: { isGroup: true, chat: 'group@g.us' }, isAdmin: true, isBotAdmin: true,
      conn: {
         groupUpdateSubject: async (...args) => calls.push(['subject', ...args]),
         groupUpdateDescription: async (...args) => calls.push(['description', ...args])
      }
   })
   assert.deepEqual(await executeTool('update_group_info', '{"field":"subject","value":"New title"}', { updateGroupInfo }), { field: 'subject', updated: true })
   assert.deepEqual(await executeTool('update_group_info', '{"field":"description","value":"Group rules"}', { updateGroupInfo }), { field: 'description', updated: true })
   assert.deepEqual(calls, [['subject', 'group@g.us', 'New title'], ['description', 'group@g.us', 'Group rules']])
   await assert.rejects(executeTool('update_group_info', `{"field":"subject","value":"${'x'.repeat(26)}"}`, { updateGroupInfo }), /exceeds 25 characters/)
   await assert.rejects(executeTool('update_group_info', `{"field":"description","value":"${'x'.repeat(2049)}"}`, { updateGroupInfo }), /exceeds 2048 characters/)
   await assert.rejects(executeTool('update_group_info', '{"field":"unknown","value":"text"}', { updateGroupInfo }), /Unsupported group information field/)
})

test('group info tool denies missing context and permissions, with owner bypass for group admin', async () => {
   const updater = overrides => createGroupInfoUpdater({
      message: { isGroup: true, chat: 'group@g.us' }, isAdmin: true, isBotAdmin: true, isOwner: false,
      conn: { groupUpdateSubject: async () => {}, groupUpdateDescription: async () => {} }, ...overrides
   })
   await assert.rejects(updater({ message: { isGroup: false } })('subject', 'Name'), /requires group chat/)
   await assert.rejects(updater({ isAdmin: false })('subject', 'Name'), /Group admin permission required/)
   await assert.doesNotReject(updater({ isAdmin: false, isOwner: true })('subject', 'Name'))
   await assert.rejects(updater({ isAdmin: false, isOwner: true, isBotAdmin: false })('subject', 'Name'), /Bot admin permission required/)
   await assert.rejects(updater({})('subject', ' '), /cannot be empty/)
})

test('unknown tools and invalid arguments fail closed', () => {
   const context = { plugins: new Map() }
   assert.throws(() => executeTool('delete_everything', '{}', context), /Unknown chatbot tool/)
   assert.throws(() => executeTool('get_bot_capabilities', '{', context), /valid JSON/)
   assert.throws(() => executeTool('get_bot_capabilities', '{"unexpected":true}', context), /Unsupported tool argument/)
})

test('tool loop returns final model response after tool results', async () => {
   const requests = []
   let call = 0
   const response = await runToolLoop({
      prompt: 'what can bot do?', history: [], tools: definitions, maxRounds: 3,
      execute: async () => ({ safe: true }),
      callModel: async (prompt, history, options) => {
         requests.push({ prompt, history, options })
         call += 1
         if (call === 1) return { status: true, data: '', toolCalls: [{ id: 'call-1', function: { name: 'get_bot_capabilities', arguments: '{}' } }] }
         return { status: true, data: 'It can help.' }
      }
   })

   assert.equal(response.data, 'It can help.')
   assert.equal(requests.length, 2)
   assert.deepEqual(requests[1].options.extraMessages.map(message => message.role), ['user', 'assistant', 'tool'])
   assert.equal(requests[1].options.extraMessages[2].tool_call_id, 'call-1')
})

test('tool loop executes every tool call from one assistant response', async () => {
   const executed = []
   const response = await runToolLoop({
      prompt: 'show features', history: [], tools: definitions, maxRounds: 3,
      execute: async name => { executed.push(name); return { name } },
      callModel: async (prompt, history, options) => {
         if (!options?.extraMessages) return {
            status: true,
            data: '',
            toolCalls: [
               { id: 'call-a', function: { name: 'get_bot_capabilities', arguments: '{}' } },
               { id: 'call-b', function: { name: 'get_bot_capabilities', arguments: '{"category":"admin"}' } }
            ]
         }
         return { status: true, data: 'Features listed.' }
      }
   })

   assert.deepEqual(executed, ['get_bot_capabilities', 'get_bot_capabilities'])
   assert.equal(response.data, 'Features listed.')
})

test('tool loop stops after round cap even when model keeps requesting tools', async () => {
   let calls = 0
   const response = await runToolLoop({
      prompt: 'loop', history: [], tools: definitions, maxRounds: 2, hardMaxRounds: 7,
      execute: async () => ({ ok: true }),
      callModel: async () => {
         calls += 1
         return { status: true, data: '', toolCalls: [{ id: `call-${calls}`, function: { name: 'get_bot_capabilities', arguments: '{}' } }] }
      }
   })

   assert.equal(calls, 2)
   assert.match(response.data, /belum bisa menyelesaikan/)
})

test('tool loop returns provider failures unchanged', async () => {
   const failure = { status: false, code: 503, msg: 'unavailable' }
   const response = await runToolLoop({ callModel: async () => failure })
   assert.equal(response, failure)
})

test('native command executor allows owner bypass for admin-only commands', async () => {
   let ran = false
   const plugin = { help: ['admincmd'], admin: true, group: true, run: async () => { ran = true } }
   const execute = createCommandExecutor({
      ctx: { loadCmd: new Map([['admincmd', plugin]]) }, plugins: new Map(),
      message: { isGroup: true, mtype: 'conversation', mentionedJid: [] }, participants: [],
      isAdmin: false, isBotAdmin: true, isOwner: true, isPrem: false, users: {},
      setting: {}, conn: { decodeJid: jid => jid },
   })
   await execute('admincmd', '')
   assert.equal(ran, true)
})

test('native command executor still denies non-owner non-admin actions', async () => {
   let ran = false
   const plugin = { help: ['warn'], admin: true, group: true, run: async () => { ran = true } }
   const execute = createCommandExecutor({
      ctx: { loadCmd: new Map([['warn', plugin]]) }, plugins: new Map(),
      message: { isGroup: true, mtype: 'conversation', mentionedJid: [] }, participants: [],
      isAdmin: false, isBotAdmin: true, isOwner: false, isPrem: false, users: {},
      setting: {}, conn: { decodeJid: jid => jid },
   })
   await assert.rejects(execute('warn', '628123456789'), /Group admin permission required/)
   assert.equal(ran, false)
})

test('native command executor rejects owner-only commands', async () => {
   const plugin = { help: ['restart'], owner: true, run: async () => assert.fail('must not run') }
   const execute = createCommandExecutor({
      ctx: { loadCmd: new Map([['restart', plugin]]) }, plugins: new Map(),
      message: { isGroup: false }, participants: [], isOwner: true,
   })
   await assert.rejects(execute('restart', ''), /Owner-only commands are unavailable/)
})

test('native command executor enforces mute, disabled plugin, and game policies', async () => {
   const plugin = { help: ['run'], filePath: 'plugins/tools/run.js', run: async () => assert.fail('must not run') }
   await assert.rejects(createCommandExecutor(makeCommandContext(plugin, { groupSet: { mute: true } }))('run', ''), /Group is muted/)
   await assert.rejects(createCommandExecutor(makeCommandContext(plugin, { setting: { pluginDisable: ['run'] } }))('run', ''), /Command is disabled/)
   const gamePlugin = { ...plugin, game: true }
   await assert.rejects(createCommandExecutor(makeCommandContext(gamePlugin))('run', ''), /Game commands are disabled/)
})

test('native command executor requires target, media, and explicit URL', async () => {
   const targetPlugin = { help: ['kick'], group: true, admin: true, botAdmin: true, run: async () => assert.fail('must not run') }
   await assert.rejects(createCommandExecutor(makeCommandContext(targetPlugin))('kick', ''), /explicit group member target/)
   const mediaPlugin = { help: ['sticker'], run: async () => assert.fail('must not run') }
   await assert.rejects(createCommandExecutor(makeCommandContext(mediaPlugin))('sticker', ''), /media attachment/)
   const urlPlugin = { help: ['tiktok'], run: async () => assert.fail('must not run') }
   await assert.rejects(createCommandExecutor(makeCommandContext(urlPlugin))('tiktok', 'not-a-url'), /explicit URL/)
})

test('hard loop cap limits requests beyond normal cap', async () => {
   let calls = 0
   const result = await runToolLoop({
      prompt: 'loop', history: [], tools: definitions, maxRounds: 10, hardMaxRounds: 2,
      execute: async () => ({ ok: true }),
      callModel: async () => {
         calls += 1
         return { status: true, data: '', toolCalls: [{ id: `hard-${calls}`, function: { name: 'get_bot_capabilities', arguments: JSON.stringify({ category: `category-${calls}` }) } }] }
      }
   })
   assert.equal(calls, 3)
   assert.match(result.data, /belum bisa menyelesaikan/)
})

test('tool loop is bounded and definitions use function schema', () => {
   assert.equal(require('../lib/chatbot/config').maxToolRounds, 5)
   assert.equal(require('../lib/chatbot/config').hardMaxToolRounds, 7)
   assert.equal(require('../lib/chatbot/config').freshHistoryTokenBudget, 10_000)
   assert.equal(require('../lib/chatbot/config').oldHistoryTokenBudget, 20_000)
   assert.equal(definitions[0].type, 'function')
   assert.equal(definitions[0].function.name, 'get_bot_capabilities')
})
