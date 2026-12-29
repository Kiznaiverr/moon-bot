const { getBotCapabilities } = require('./definitions/capabilities')
const { getBotKnowledge } = require('../knowledge/catalog')
const { getBotMenu } = require('./adapters/menu')
const { downloadMedia } = require('./adapters/download')
const { moderateMember } = require('./adapters/moderation')

const parseArguments = rawArguments => {
   let args
   try {
      args = JSON.parse(rawArguments || '{}')
   } catch {
      throw new Error('Tool arguments must be valid JSON')
   }
   if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be an object')
   return args
}

const dispatchTool = (name, rawArguments, context) => {
   const args = parseArguments(rawArguments)
   if (name === 'get_bot_capabilities') {
      if (Object.keys(args).some(key => !['query', 'category', 'includeAll'].includes(key))) throw new Error('Unsupported tool argument')
      if (args.query !== undefined && typeof args.query !== 'string') throw new Error('query must be a string')
      if (args.category !== undefined && typeof args.category !== 'string') throw new Error('category must be a string')
      if (args.includeAll !== undefined && typeof args.includeAll !== 'boolean') throw new Error('includeAll must be a boolean')
      return getBotCapabilities(context.plugins, args)
   }
   if (name === 'get_bot_menu') {
      if (Object.keys(args).some(key => !['category', 'full'].includes(key))) throw new Error('Unsupported tool argument')
      if (args.category !== undefined && typeof args.category !== 'string') throw new Error('category must be a string')
      if (args.full !== undefined && typeof args.full !== 'boolean') throw new Error('full must be a boolean')
      return getBotMenu(context.plugins, context, args)
   }
   if (name === 'search_bot_knowledge') {
      if (Object.keys(args).some(key => !['query', 'category'].includes(key))) throw new Error('Unsupported tool argument')
      if (args.query !== undefined && typeof args.query !== 'string') throw new Error('query must be a string')
      if (args.category !== undefined && typeof args.category !== 'string') throw new Error('category must be a string')
      return getBotKnowledge(args)
   }
   if (name === 'update_group_info') {
      if (Object.keys(args).some(key => !['field', 'value'].includes(key))) throw new Error('Unsupported tool argument')
      if (typeof args.field !== 'string') throw new Error('field must be a string')
      if (typeof args.value !== 'string') throw new Error('value must be a string')
      return context.updateGroupInfo(args.field, args.value)
   }
   if (name === 'set_group_feature') {
      if (Object.keys(args).some(key => !['feature', 'enabled'].includes(key))) throw new Error('Unsupported tool argument')
      if (typeof args.feature !== 'string') throw new Error('feature must be a string')
      if (typeof args.enabled !== 'boolean') throw new Error('enabled must be a boolean')
      return context.setGroupFeature(args.feature, args.enabled)
   }
   if (name === 'download_media') {
      if (Object.keys(args).some(key => !['platform', 'format', 'url'].includes(key))) throw new Error('Unsupported tool argument')
      if (typeof args.platform !== 'string') throw new Error('platform must be a string')
      if (args.format !== undefined && typeof args.format !== 'string') throw new Error('format must be a string')
      if (typeof args.url !== 'string') throw new Error('url must be a string')
      return downloadMedia(args, context)
   }
   if (name === 'moderate_member') {
      if (Object.keys(args).some(key => !['action', 'target'].includes(key))) throw new Error('Unsupported tool argument')
      if (typeof args.action !== 'string') throw new Error('action must be a string')
      if (typeof args.target !== 'string') throw new Error('target must be a string')
      return moderateMember(args, context)
   }
   if (name === 'execute_bot_command') {
      if (Object.keys(args).some(key => !['command', 'arguments'].includes(key))) throw new Error('Unsupported tool argument')
      if (typeof args.command !== 'string') throw new Error('command must be a string')
      if (args.arguments !== undefined && typeof args.arguments !== 'string') throw new Error('arguments must be a string')
      return context.executeCommand(args.command, args.arguments || '')
   }
   throw new Error(`Unknown chatbot tool: ${name}`)
}

module.exports = { dispatchTool }
