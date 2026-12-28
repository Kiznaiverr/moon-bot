const test = require('node:test')
const assert = require('node:assert/strict')
const getPermissions = require('../lib/system/permissions')

const decodeJid = jid => jid

test('owner does not inherit group admin permissions', () => {
   const permissions = getPermissions(
      '628111111111@s.whatsapp.net',
      '628999999999@s.whatsapp.net',
      ['628111111111'],
      [{ id: '628111111111@s.whatsapp.net', admin: null }],
      decodeJid
   )

   assert.equal(permissions.isOwner, true)
   assert.equal(permissions.isAdmin, false)
   assert.equal(permissions.isBotAdmin, false)
})

test('participant aliases resolve sender admin status and bot admin separately', () => {
   const permissions = getPermissions(
      'user-lid@lid',
      'bot-lid@lid',
      ['628111111111'],
      [
         { id: 'user-lid@lid', phoneNumber: '628111111111@s.whatsapp.net', admin: 'admin' },
         { id: 'bot-lid@lid', phoneNumber: '628999999999@s.whatsapp.net', admin: 'superadmin' }
      ],
      decodeJid
   )

   assert.equal(permissions.isOwner, true)
   assert.equal(permissions.isAdmin, true)
   assert.equal(permissions.isBotAdmin, true)
})

test('ordinary member cannot gain admin status from owner configuration', () => {
   const permissions = getPermissions(
      '628222222222@s.whatsapp.net',
      '628999999999@s.whatsapp.net',
      ['628111111111'],
      [{ id: '628222222222@s.whatsapp.net', admin: null }],
      decodeJid
   )

   assert.equal(permissions.isOwner, false)
   assert.equal(permissions.isAdmin, false)
   assert.equal(permissions.isBotAdmin, false)
})
