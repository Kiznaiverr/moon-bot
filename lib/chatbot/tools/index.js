const runToolLoop = require('../agent/run')
const { definitions: capabilityDefinitions } = require('./definitions/capabilities')
const { definitions: menuDefinitions } = require('./definitions/menu')
const { definitions: downloadDefinitions } = require('./definitions/download')
const { definitions: moderationDefinitions } = require('./definitions/moderation')
const { definitions: commandDefinitions } = require('./definitions/command')
const { definitions: knowledgeDefinitions } = require('./definitions/knowledge')
const { definitions: groupFeatureDefinitions } = require('./definitions/group-feature')
const { createGroupFeatureSetter } = require('./adapters/group-feature')
const { definitions: groupInfoDefinitions } = require('./definitions/group-info')
const { createGroupInfoUpdater } = require('./adapters/group-info')
const { dispatchTool } = require('./dispatch')
const createCommandExecutor = require('./adapters/plugin-command')

const definitions = [...capabilityDefinitions, ...menuDefinitions, ...downloadDefinitions, ...moderationDefinitions, ...knowledgeDefinitions, ...groupFeatureDefinitions, ...groupInfoDefinitions, ...commandDefinitions]
const executeTool = (name, rawArguments, context) => dispatchTool(name, rawArguments, context)

const prepareTool = (name, rawArguments, context) => {
   let args
   try {
      args = JSON.parse(rawArguments || '{}')
   } catch {
      throw new Error('Tool arguments must be valid JSON')
   }
   if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be an object')
   if (name === 'download_media') {
      if (typeof args.platform !== 'string' || typeof args.url !== 'string') throw new Error('platform and url must be strings')
      if (args.format !== undefined && typeof args.format !== 'string') throw new Error('format must be a string')
      const { command, url } = require('./adapters/download').prepareDownloadMedia(args)
      return context.executeCommand.validate(command, url, { allowLimited: true })
   }
   return null
}

module.exports = { definitions, executeTool, runToolLoop, createCommandExecutor, createGroupFeatureSetter, createGroupInfoUpdater, prepareTool }
