const definitions = [
   {
      type: 'function',
      function: {
         name: 'moderate_member',
         description: 'Run a common group moderation action on an explicit target. Target must come from current/quoted mention or explicit number supplied by user. Requires group admin and bot admin.',
         parameters: {
            type: 'object',
            properties: {
               action: { type: 'string', enum: ['warn', 'unwarn', 'kick', 'add', 'promote', 'demote'] },
               target: { type: 'string', description: 'Target JID/number from explicit mention, quoted user, or supplied number.' }
            },
            required: ['action', 'target'],
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
