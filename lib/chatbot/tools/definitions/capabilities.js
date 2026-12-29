const definitions = [
   {
      type: 'function',
      function: {
         name: 'get_bot_capabilities',
         description: 'Search bot command capabilities by keyword or category. For broad questions, return compact category summaries with a few examples. Set includeAll true only when user explicitly asks for full menu/catalog.',
         parameters: {
            type: 'object',
            properties: {
               query: { type: 'string', description: 'Optional command or feature keyword to search.' },
               category: { type: 'string', description: 'Optional exact or partial category filter.' },
               includeAll: { type: 'boolean', description: 'Set true only when user explicitly requests full command menu.' }
            },
            additionalProperties: false
         }
      }
   }
]

const getBotCapabilities = (plugins, args = {}) => {
   const category = typeof args.category === 'string' ? args.category.trim().toLowerCase() : ''
   const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
   const matches = [...plugins.values()]
      .map(plugin => ({
         category: Array.isArray(plugin.tags) ? plugin.tags.join(', ') : plugin.tags || 'other',
         commands: [...new Set([...(plugin.help || []), ...(plugin.aliases || [])])],
         description: plugin.use || ''
      }))
      .filter(item => (!category || item.category.toLowerCase().includes(category)) && (!query || `${item.category} ${item.commands.join(' ')} ${item.description}`.toLowerCase().includes(query)))

   if (args.includeAll === true) return matches
   if (query || category) return matches.slice(0, 12)

   const grouped = new Map()
   for (const item of matches) {
      const key = item.category || 'other'
      if (!grouped.has(key)) grouped.set(key, [])
      grouped.get(key).push(...item.commands)
   }
   return [...grouped.entries()].map(([name, commands]) => ({
      category: name,
      commandCount: new Set(commands).size,
      examples: [...new Set(commands)].slice(0, 3)
   }))
}

module.exports = { definitions, getBotCapabilities }
