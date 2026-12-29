const test = require('node:test')
const assert = require('node:assert/strict')

process.env.CHATBOT_API_KEY = 'test-key'
process.env.CHATBOT_BASE_URL = 'https://provider.test/v1'
process.env.CHATBOT_MODEL = 'test-model'

const { callOpenAI } = require('../lib/chatbot/provider/openai-compatible')

test('image fallback preserves prompt, tool definitions, and tool history messages', async () => {
   const requests = []
   const fetchImpl = async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) })
      if (requests.length === 1) return { ok: false, status: 400, text: async () => 'image unsupported' }
      return {
         ok: true,
         status: 200,
         json: async () => ({ choices: [{ message: { content: 'fallback response' } }] })
      }
   }
   const tools = [{ type: 'function', function: { name: 'test_tool' } }]
   const extraMessages = [
      { role: 'assistant', content: null, tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'test_tool', arguments: '{}' } }] },
      { role: 'tool', tool_call_id: 'call-1', content: '{"ok":true}' }
   ]

   const result = await callOpenAI('user prompt', [], {
      imageUrl: 'data:image/jpeg;base64,AA==', tools, extraMessages, fetchImpl
   })

   assert.equal(result.status, true)
   assert.equal(requests.length, 2)
   assert.equal(requests[1].url, 'https://provider.test/v1/chat/completions')
   const body = requests[1].body
   assert.equal(body.messages.at(-1).role, 'user')
   assert.equal(body.messages.at(-1).content, 'user prompt')
   assert.deepEqual(body.messages.slice(1, 3), extraMessages)
   assert.deepEqual(body.tools, tools)
   assert.equal(body.messages.some(message => JSON.stringify(message).includes('data:image/jpeg')), false)
})
