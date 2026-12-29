const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const config = require('../lib/chatbot/config')
const { estimateHistoryTokens, trimHistoryToTokenBudget, splitHistoryByTokenBudget, loadHistory } = require('../lib/chatbot/agent/history')

test('history estimate uses serialized character count divided by four', () => {
   const messages = [{ role: 'user', content: 'hello' }]
   assert.equal(estimateHistoryTokens(messages), Math.ceil(JSON.stringify(messages).length / 4))
})

test('history trimming removes oldest messages and preserves recent conversation', () => {
   const history = [
      { role: 'user', content: 'old '.repeat(40) },
      { role: 'assistant', content: 'old response '.repeat(40) },
      { role: 'user', content: 'recent question' },
      { role: 'assistant', content: 'recent response' },
   ]
   const trimmed = trimHistoryToTokenBudget(history, 30)
   assert.ok(estimateHistoryTokens(trimmed) <= 30)
   assert.deepEqual(trimmed.slice(-2), history.slice(-2))
   assert.ok(trimmed.length < history.length)
})

test('history trimming keeps newest content bounded when one message exceeds budget', () => {
   const history = [{ role: 'user', content: 'x'.repeat(1000) }]
   const trimmed = trimHistoryToTokenBudget(history, 20)
   assert.equal(trimmed.length, 1)
   assert.ok(estimateHistoryTokens(trimmed) <= 20)
   assert.ok(trimmed[0].content.length < 1000)
})

test('history load enforces token budget for an older oversized chat file', () => {
   const chatId = `history-budget-test-${process.pid}`
   const cacheDir = path.join(process.cwd(), '.cache', 'chatbot')
   const file = path.join(cacheDir, `${chatId}.json`)
   fs.mkdirSync(cacheDir, { recursive: true })
   const previousFreshBudget = config.freshHistoryTokenBudget
   const previousOldBudget = config.oldHistoryTokenBudget
   config.freshHistoryTokenBudget = 20
   config.oldHistoryTokenBudget = 20
   try {
      fs.writeFileSync(file, JSON.stringify([
         { role: 'user', content: 'old '.repeat(200) },
         { role: 'assistant', content: 'recent answer' },
      ]))
      const history = loadHistory(chatId)
      assert.ok(estimateHistoryTokens(history) <= 40)
      assert.equal(history.at(-1).content, 'recent answer')
   } finally {
      config.freshHistoryTokenBudget = previousFreshBudget
      config.oldHistoryTokenBudget = previousOldBudget
      fs.rmSync(file, { force: true })
   }
})

test('fresh history stays within 10k while older messages occupy 20k bucket', () => {
   const history = [
      ...Array.from({ length: 10 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: `old-${index} `.repeat(80) })),
      ...Array.from({ length: 10 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: `fresh-${index} `.repeat(30) })),
   ]
   const split = splitHistoryByTokenBudget(history, 250, 500)
   let boundary = split.length
   while (boundary > 0 && estimateHistoryTokens(split.slice(boundary - 1)) <= 250) boundary -= 1
   const oldHistory = split.slice(0, boundary)
   const freshHistory = split.slice(boundary)
   assert.ok(estimateHistoryTokens(freshHistory) <= 250)
   assert.ok(estimateHistoryTokens(oldHistory) <= 500)
   assert.ok(split.length > freshHistory.length)
   assert.deepEqual(split.slice(-freshHistory.length), history.slice(-freshHistory.length))
})

test('old history evicts oldest messages while retaining fresh history', () => {
   const history = [
      { role: 'user', content: 'oldest marker '.repeat(100) },
      { role: 'assistant', content: 'old answer '.repeat(100) },
      { role: 'user', content: 'middle question '.repeat(40) },
      { role: 'assistant', content: 'middle answer '.repeat(40) },
      { role: 'user', content: 'fresh question' },
      { role: 'assistant', content: 'fresh answer' },
   ]
   const split = splitHistoryByTokenBudget(history, 100, 160)
   assert.ok(estimateHistoryTokens(split) <= 260)
   assert.ok(split.every(message => !message.content.includes('oldest marker')))
   assert.deepEqual(split.slice(-2), history.slice(-2))
})

test('history trimming filters malformed records and preserves legacy message shape', () => {
   const history = [
      null,
      { role: 'tool', content: 'internal' },
      { role: 'user', content: 'legacy user' },
      { role: 'assistant', content: 'legacy reply' },
   ]
   assert.deepEqual(trimHistoryToTokenBudget(history, 100), history.slice(2))
})
