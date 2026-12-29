const getBotMenu = (plugins, context, args = {}) => {
   const setting = context.setting || {}
   const categoryFilter = typeof args.category === 'string' ? args.category.trim().toLowerCase() : ''
   const categories = new Map()
   for (const plugin of new Set(plugins.values())) {
      const category = Array.isArray(plugin.tags) ? plugin.tags.join(', ') : plugin.tags
      if (!category || category === 'main' || setting.hidden?.includes(category)) continue
      const fileName = plugin.filePath ? require('node:path').parse(plugin.filePath).name : ''
      if (setting.error?.includes(fileName) || setting.pluginDisable?.includes(fileName)) continue
      const commands = (plugin.help || []).filter(command => !setting.error?.includes(command))
      if (!commands.length) continue
      if (!categories.has(category)) categories.set(category, new Set())
      for (const command of commands) categories.get(category).add(command)
   }

   const selected = [...categories.entries()]
      .filter(([category]) => !categoryFilter || category.toLowerCase() === categoryFilter)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([category, commands]) => ({ category, commandCount: commands.size, commands: [...commands].sort() }))

   if (categoryFilter && !selected.length) return []
   if (args.full === true) return selected
   if (categoryFilter) return selected.map(({ category, commands }) => ({ category, commandCount: commands.length, commands }))
   return selected.map(({ category, commandCount }) => ({ category, commandCount }))
}

module.exports = { getBotMenu }
