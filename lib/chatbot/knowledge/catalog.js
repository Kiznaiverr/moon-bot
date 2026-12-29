const entries = [
   {
      category: 'architecture',
      title: 'Command and event architecture',
      content: 'Bot commands are plugins under plugins/ and are dispatched by handler.js. Message events, including chatbot, live under plugins/_events/. Plugin metadata describes categories, aliases, and some usage, but runtime handler checks remain authoritative.'
   },
   {
      category: 'chatbot',
      title: 'Chatbot flow',
      content: 'Chatbot lives in plugins/_events/chatbot.js. It builds context from current message, optional quoted content, and conversation history; calls an OpenAI-compatible chat completions provider; and can use registered tools in a bounded loop. Tool access does not bypass plugin authorization.'
   },
   {
      category: 'chatbot',
      title: 'Chatbot module layout',
      content: 'lib/chatbot/agent/ contains loop, history, and response handling. lib/chatbot/provider/ contains provider integration. lib/chatbot/prompts/ contains persona and behavior. lib/chatbot/tools/ contains tool definitions, dispatch, policies, input requirements, and plugin adapters.'
   },
   {
      category: 'security',
      title: 'Command permissions',
      content: 'Tool command execution checks chat context, group admin and bot admin separately, plugin state, user state, and required inputs before calling a plugin. Owner status does not substitute for group-admin status. Owner-only commands are unavailable through chatbot tools. Limited download commands are allowed only through dedicated download_media with user-limit checks; generic execute_bot_command denies limited commands.'
   },
   {
      category: 'usage',
      title: 'Capability lookup limits',
      content: 'get_bot_capabilities reads loaded plugin metadata. Sparse or missing plugin descriptions mean capability results may be incomplete; metadata alone does not guarantee that a command is usable in the current chat.'
   }
]

const getBotKnowledge = (args = {}) => {
   const category = typeof args.category === 'string' ? args.category.trim().toLowerCase() : ''
   const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
   return entries.filter(entry => {
      const categoryMatch = !category || entry.category === category
      const queryMatch = !query || `${entry.title} ${entry.content}`.toLowerCase().includes(query)
      return categoryMatch && queryMatch
   })
}

module.exports = { entries, getBotKnowledge }
