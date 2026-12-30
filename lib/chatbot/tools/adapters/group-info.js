const updateGroupInfo = async (fieldName, value, context) => {
   const field = String(fieldName || '').trim().toLowerCase()
   if (!context.message?.isGroup) throw new Error('Group information requires group chat')
   if (!context.isAdmin && !context.isOwner) throw new Error('Group admin permission required')
   if (!context.isBotAdmin) throw new Error('Bot admin permission required')
   if (!['subject', 'description'].includes(field)) throw new Error('Unsupported group information field')
   const text = String(value || '').trim()
   if (!text) throw new Error('Group information value cannot be empty')
   if (field === 'subject' && text.length > 25) throw new Error('Group subject exceeds 25 characters')
   if (field === 'description' && text.length > 2048) throw new Error('Group description exceeds 2048 characters')
   if (field === 'subject') await context.conn.groupUpdateSubject(context.message.chat, text)
   else await context.conn.groupUpdateDescription(context.message.chat, text)
   return { field, updated: true }
}

const createGroupInfoUpdater = context => (field, value) => updateGroupInfo(field, value, context)

module.exports = { updateGroupInfo, createGroupInfoUpdater }
