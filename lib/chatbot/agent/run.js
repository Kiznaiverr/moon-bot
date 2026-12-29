const runToolLoop = async ({ callModel, prompt, history, imageUrl, tools, execute, prepareTool, maxRounds, hardMaxRounds, onSlowToolCall }) => {
   const hardCap = Number.isInteger(hardMaxRounds) && hardMaxRounds > 0 ? hardMaxRounds : 7
   const normalCap = Math.min(hardCap, Number.isInteger(maxRounds) && maxRounds > 0 ? maxRounds : 5)
   const seenCalls = new Set()
   let previousRoundHadError = false
   let acknowledged = false
   let response = await callModel(prompt, history, { imageUrl, tools })
   const extraMessages = [{
      role: 'user',
      content: imageUrl
         ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: imageUrl } }]
         : prompt,
   }]
   let rounds = 0

   while (response.status && response.toolCalls?.length && rounds < hardCap) {
      const toolCalls = response.toolCalls
      const signatures = toolCalls.map(toolCall => `${toolCall.function?.name || ''}:${toolCall.function?.arguments || ''}`)
      if (signatures.some(signature => seenCalls.has(signature))) {
         return { status: true, data: 'Aku belum bisa menyelesaikan permintaan itu sekarang.' }
      }
      for (const signature of signatures) seenCalls.add(signature)
      if (rounds >= normalCap && !previousRoundHadError) {
         return { status: true, data: 'Aku belum bisa menyelesaikan permintaan itu sekarang.' }
      }
      rounds += 1
      extraMessages.push({ role: 'assistant', content: response.data || null, tool_calls: toolCalls })
      previousRoundHadError = false
      for (const toolCall of toolCalls) {
         let content
         try {
            const executeTool = async () => {
               const name = toolCall.function?.name
               const args = toolCall.function?.arguments
               if (!acknowledged && name === 'download_media' && onSlowToolCall && typeof prepareTool === 'function') {
                  await prepareTool(name, args)
                  acknowledged = true
                  await onSlowToolCall()
               }
               return execute(name, args)
            }
            content = JSON.stringify(await executeTool())
         } catch (error) {
            previousRoundHadError = true
            content = JSON.stringify({ error: error.message })
         }
         extraMessages.push({ role: 'tool', tool_call_id: toolCall.id, content })
      }
      response = await callModel('', history, { skipUserMessage: true, extraMessages, tools })
   }

   if (response.status && response.toolCalls?.length) {
      return { status: true, data: 'Aku belum bisa menyelesaikan permintaan itu sekarang.' }
   }
   return response
}

module.exports = runToolLoop
