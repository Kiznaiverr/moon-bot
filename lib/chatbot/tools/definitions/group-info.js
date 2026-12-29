const definitions = [
   {
      type: 'function',
      function: {
         name: 'update_group_info',
         description: 'Update group subject or description after explicit user request. Requires group admin and bot admin. Subject limited to 25 characters; description limited to 2048 characters.',
         parameters: {
            type: 'object',
            properties: {
               field: { type: 'string', enum: ['subject', 'description'] },
               value: { type: 'string' }
            },
            required: ['field', 'value'],
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
