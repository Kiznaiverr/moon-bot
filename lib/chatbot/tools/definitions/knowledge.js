const definitions = [
   {
      type: 'function',
      function: {
         name: 'search_bot_knowledge',
         description: 'Search curated information about this bot architecture, chatbot, and permission model. Use when plugin metadata cannot explain the system. Results are informational, not authorization.',
         parameters: {
            type: 'object',
            properties: {
               query: { type: 'string', description: 'Words or topic to search for.' },
               category: { type: 'string', description: 'Optional exact category: architecture, chatbot, security, or usage.' }
            },
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
