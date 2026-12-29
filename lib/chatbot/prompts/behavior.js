const characterPrompt = require('./character')
const safetyPrompt = require('./safety')
const toolsPrompt = require('./tools')

const getSystemPrompt = () => [characterPrompt, safetyPrompt, toolsPrompt].join('\n\n')

module.exports = getSystemPrompt
