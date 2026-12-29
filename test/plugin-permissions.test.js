const test = require('node:test')
const assert = require('node:assert/strict')

test('critical group-mutating plugins declare admin and bot-admin guards', () => {
   const deletePlugin = require('../plugins/group/delete')
   const approvePlugin = require('../plugins/admin/approve')
   const antiSticker = require('../plugins/_events/protector/anti_sticker')
   const antiToxic = require('../plugins/_events/protector/anti_toxic')

   assert.equal(deletePlugin.admin, true)
   assert.equal(deletePlugin.botAdmin, true)
   assert.equal(approvePlugin.admin, true)
   assert.equal(approvePlugin.botAdmin, true)
   assert.equal(approvePlugin.isBotAdmin, undefined)
   assert.equal(antiSticker.botAdmin, true)
   assert.equal(antiToxic.botAdmin, true)
})
