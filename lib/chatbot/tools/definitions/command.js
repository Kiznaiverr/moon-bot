const definitions = [
   {
      type: 'function',
      function: {
         name: 'execute_bot_command',
         description: 'Execute one existing bot command using its command name and plain-text arguments. Runtime checks permissions, context, and required inputs before dispatch.',
         parameters: {
            type: 'object',
            properties: {
               command: { type: 'string', description: 'Canonical command name or alias.' },
               arguments: { type: 'string', description: 'Plain-text command arguments. Empty when command needs no arguments.' }
            },
            required: ['command'],
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
