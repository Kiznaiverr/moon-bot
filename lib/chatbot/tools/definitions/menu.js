const definitions = [
   {
      type: 'function',
      function: {
         name: 'get_bot_menu',
         description: 'Get a compact menu category list or command list for one category. Set full true only when user explicitly requests all commands.',
         parameters: {
            type: 'object',
            properties: {
               category: { type: 'string', description: 'Optional single menu category.' },
               full: { type: 'boolean', description: 'Return all menu entries only when explicitly requested.' }
            },
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
