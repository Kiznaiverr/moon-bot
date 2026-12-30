const path = require('node:path')

const pluginName = plugin => plugin.filePath ? path.parse(plugin.filePath).name : ''

const assertCommandAccess = (plugin, command, context) => {
   const name = pluginName(plugin)
   const { message, setting, groupSet, users, env } = context
   if (plugin.group && !message.isGroup) throw new Error('Command requires group chat')
   if (plugin.private && message.isGroup) throw new Error('Command requires private chat')
   if (plugin.owner) throw new Error('Owner-only commands are unavailable to chatbot tools')
   if (plugin.admin && !context.isAdmin && !context.isOwner) throw new Error('Group admin permission required')
   if (plugin.botAdmin && !context.isBotAdmin) throw new Error('Bot admin permission required')
   if (plugin.premium && !context.isPrem) throw new Error('Premium permission required')
   if (plugin.game && !setting?.game) throw new Error('Game commands are disabled')
   if (setting?.self && !context.isOwner) throw new Error('Bot is in self mode')
   if (setting?.pluginDisable?.includes(name) || setting?.error?.includes(command)) throw new Error('Command is disabled')
   if (plugin.limit) {
      if (!context.allowLimited) throw new Error('Limited commands are unavailable to chatbot tools')
      const cost = plugin.limit === 'Boolean' ? 1 : Number(plugin.limit) || 1
      if (!context.isPrem && !context.isOwner) {
         if (!users) throw new Error('LIMIT_EXHAUSTED: Yah limit kakak habis. Upgrade ke Premium untuk lanjut ya.')
         const remaining = Number(users.limit)
         if (!Number.isFinite(remaining) || remaining < cost) throw new Error('LIMIT_EXHAUSTED: Yah limit kakak habis. Upgrade ke Premium untuk lanjut ya.')
      }
   }
   if (plugin.restrict && !context.isPrem && !context.isOwner && context.argsText) {
      const toxic = (setting?.toxic || []).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      if (toxic.length && new RegExp(`\\b(?:${toxic.join('|')})\\b`, 'i').test(context.argsText)) throw new Error('Command arguments violate content restrictions')
   }
   if (plugin.error) throw new Error('Command is unavailable')
   if (plugin.register && !context.isOwner && !users?.registered) throw new Error('Registration required')
   if (users?.banned || Date.now() - (users?.ban_temporary || 0) < (env?.timeout || 0)) throw new Error('User is banned')
   if (message.isGroup && groupSet?.mute && !context.isOwner) throw new Error('Group is muted')
   if (message.isGroup && groupSet?.adminonly && !context.isAdmin && !context.isOwner && !['groupinfo', 'link'].includes(name) && command !== 'me') throw new Error('Group is admin-only')
   if (!message.isGroup && setting?.groupmode && !context.isPrem && !context.isOwner && !users?.banned && !['owner', 'anonymous', 'anonymous-send_contact', 'menfess'].includes(name)) throw new Error('Bot is in group-only mode')
}

module.exports = { assertCommandAccess }
