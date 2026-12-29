const definitions = [
   {
      type: 'function',
      function: {
         name: 'set_group_feature',
         description: 'Enable or disable a supported group moderation feature. Requires group admin and bot admin for features that need bot-admin rights. Use only when user explicitly requested changing feature state.',
         parameters: {
            type: 'object',
            properties: {
               feature: { type: 'string', enum: ['welcome', 'left', 'adminonly', 'autodetect', 'antidelete', 'antilink', 'antivirtex', 'autosticker', 'antisticker', 'antitagsw', 'antiporn', 'antitoxic', 'antibot', 'chatbot'] },
               enabled: { type: 'boolean' }
            },
            required: ['feature', 'enabled'],
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
