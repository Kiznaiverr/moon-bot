const TARGET_ACTIONS = new Set(['warn', 'unwarn', 'kick', 'add', 'promote', 'demote'])

const resolveTarget = (target, context) => {
   const value = String(target || '').trim()
   if (!value) throw new Error('This action needs an explicit group member target')
   const message = context.message || {}
   const mentioned = (message.mentionedJid || []).filter(jid => jid !== context.botJid && jid !== context.botLid)
   const quoted = message.quoted?.sender
   if (value.startsWith('@') || value.endsWith('@s.whatsapp.net') || value.endsWith('@lid')) {
      const jid = value.endsWith('@lid') ? value : `${value.replace(/^@/, '').replace(/@s\.whatsapp\.net$/, '').replace(/\D/g, '')}@s.whatsapp.net`
      const participants = context.participants || []
      const match = participants.find(participant => [participant.id, participant.phoneNumber].filter(Boolean).some(id => context.conn?.decodeJid?.(id) === jid))
      if (!match) throw new Error('Target is not a group participant')
      return match.phoneNumber || match.id
   }
   const number = value.replace(/\D/g, '')
   if (number.length < 7 || number.length > 15) throw new Error('Target must be a valid group member number or mention')
   const participants = context.participants || []
   const match = participants.find(participant => [participant.id, participant.phoneNumber].filter(Boolean).some(id => String(id).replace(/\D/g, '').endsWith(number)))
   if (!match) throw new Error('Target is not a group participant')
   if (mentioned.length && !mentioned.some(jid => [match.id, match.phoneNumber].includes(jid))) throw new Error('Target must match the mentioned member')
   if (quoted && ![match.id, match.phoneNumber, match.lid].filter(Boolean).includes(quoted)) throw new Error('Target must match the quoted member')
   return match.phoneNumber || match.id
}

const moderateMember = async (args, context) => {
   const action = String(args.action || '').trim().toLowerCase()
   if (!TARGET_ACTIONS.has(action)) throw new Error('Unsupported moderation action')
   if (!context.message?.isGroup) throw new Error('Moderation requires group chat')
   if (!context.isAdmin && !context.isOwner) throw new Error('Group admin permission required')
   if (!context.isBotAdmin) throw new Error('Bot admin permission required')
   const target = resolveTarget(args.target, context)
   return context.executeCommand(action, target)
}

const createModerationRunner = context => (action, target) => moderateMember({ action, target }, context)

module.exports = { TARGET_ACTIONS, moderateMember, createModerationRunner }
