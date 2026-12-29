const { TARGET_COMMANDS, hasMediaInput, validateRequirements } = require('../inputs/requirements')
const { assertCommandAccess } = require('../policies/command-access')

const normalizeCommand = command => String(command || '').trim().toLowerCase()

const resolvePlugin = (command, context) => context.ctx?.loadCmd?.get(command) || [...(context.plugins?.values() || [])].find(plugin => plugin.help?.includes(command) || plugin.aliases?.includes(command))

const resolveTargets = (context, argsText) => {
   const message = context.message
   const mentions = (message.mentionedJid || []).filter(jid => jid !== context.botJid && jid !== context.botLid)
   if (mentions.length) return mentions
   if (message.quoted?.sender && message.quoted.sender !== context.botJid && message.quoted.sender !== context.botLid) return [message.quoted.sender]
   const rawTarget = argsText.match(/(?:^|\s)(@?\+?\d{7,15}(?:@(?:s\.whatsapp\.net|lid))?)(?:\s|$)/)?.[1]
   if (!rawTarget) return []
   const digits = rawTarget.replace(/\D/g, '')
   const targetJid = rawTarget.endsWith('@lid') ? rawTarget : `${digits}@s.whatsapp.net`
   const participant = (context.participants || []).find(item => [item.id, item.phoneNumber, item.jid, item.lid]
      .filter(Boolean)
      .some(id => {
         const normalized = context.conn.decodeJid(id)
         const idDigits = String(id).replace(/\D/g, '')
         const normalizedDigits = String(normalized).replace(/\D/g, '')
         return normalized === targetJid || idDigits === digits || normalizedDigits === digits
      }))
   return participant ? [participant.phoneNumber || participant.id] : []
}

const adaptTargetMessage = (message, command, context, argsText) => {
   let target = message
   if (hasMediaInput(message) && message.quoted && !/image|video|sticker/.test(message.quoted.mtype || '')) {
      target = Object.create(message)
      target.quoted = false
   }
   if (TARGET_COMMANDS.has(command)) {
      const targets = resolveTargets(context, argsText)
      if (!targets.length) throw new Error('This command needs an explicit group member target')
      target = Object.create(target)
      target.mentionedJid = targets
   }
   return target
}

const resolveCommand = (rawCommand, rawArguments = '', context) => {
   const command = normalizeCommand(rawCommand)
   const argsText = typeof rawArguments === 'string' ? rawArguments.trim() : ''
   if (!command || command.length > 64) throw new Error('Invalid command name')
   if (argsText.length > 4000) throw new Error('Command arguments are too long')
   const plugin = resolvePlugin(command, context)
   if (!plugin || typeof plugin.run !== 'function') throw new Error('Command is unavailable')
   return { command, argsText, plugin }
}

const createCommandExecutor = context => {
   const execute = async (rawCommand, rawArguments = '', options = {}) => {
      const { command, argsText, plugin } = resolveCommand(rawCommand, rawArguments, context)
      const invocationContext = { ...context, argsText, allowLimited: Boolean(options?.allowLimited) }
      assertCommandAccess(plugin, command, invocationContext)
      validateRequirements(command, argsText, context.message)

      const prefix = context.ctx?.prefix || context.setting?.onlyprefix || '#'
      await plugin.run(adaptTargetMessage(context.message, command, context, argsText), {
         ctx: context.ctx, conn: context.conn, store: context.store, body: context.body,
         usedPrefix: prefix, plugins: context.plugins, commands: context.ctx?.commands || [],
         args: argsText ? argsText.split(/\s+/) : [], command, text: argsText,
         prefixes: context.ctx?.prefixes || [prefix], core: context.ctx?.core || {}, isCommand: true,
         database: context.database, env: context.env, groupSet: context.groupSet, chats: context.chats,
         users: context.users, setting: context.setting, isOwner: context.isOwner, isPrem: context.isPrem,
         groupMetadata: context.groupMetadata, participants: context.participants,
         isAdmin: context.isAdmin, isBotAdmin: context.isBotAdmin, Func: context.Func, Scraper: context.Scraper
      })
      if (plugin.limit && options?.allowLimited && !context.isPrem && !context.isOwner) {
         const cost = plugin.limit === 'Boolean' ? 1 : Number(plugin.limit) || 1
         context.users.limit = Math.max(0, Number(context.users.limit) - cost)
      }
      return { executed: command }
   }
   execute.validate = (rawCommand, rawArguments = '', options = {}) => {
      const { command, argsText, plugin } = resolveCommand(rawCommand, rawArguments, context)
      const invocationContext = { ...context, argsText, allowLimited: Boolean(options?.allowLimited) }
      assertCommandAccess(plugin, command, invocationContext)
      validateRequirements(command, argsText, context.message)
      return { command, argsText, plugin }
   }
   return execute
}

module.exports = createCommandExecutor
