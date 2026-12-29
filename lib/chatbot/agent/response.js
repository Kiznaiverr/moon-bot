const config = require('../config')

const parseResponse = rawText => {
   if (!rawText || rawText.trim() === 'NO_REPLY' || rawText.includes('◡silent')) {
      return { cleanMessage: '', hasSticker: false, stickerCategory: null, hasTts: false, ttsLang: 'id', ttsText: null, isSilent: true }
   }

   let cleanMessage = rawText
   let hasSticker = false
   let stickerCategory = null
   let hasTts = false
   let ttsLang = 'id'
   let ttsText = null

   if (cleanMessage.includes('◡stk_')) {
      const [message, tag] = cleanMessage.split('◡stk_')
      cleanMessage = message || ''
      const category = (tag || '').trim().split(/\s+/)[0]
      if (category) {
         hasSticker = true
         stickerCategory = category.toLowerCase()
      }
   }

   if (cleanMessage.includes('◡tts_')) {
      const [message, tag] = cleanMessage.split('◡tts_')
      cleanMessage = message || ''
      const value = (tag || '').trim()
      const separator = value.indexOf('|')
      if (separator >= 0) {
         const language = value.slice(0, separator).trim().toLowerCase()
         if (/^[a-z]{2}$/.test(language)) ttsLang = language
         ttsText = value.slice(separator + 1).trim()
      } else {
         ttsText = value
      }
      if (ttsText) {
         ttsText = ttsText.slice(0, config.ttsMaxLength || 4500).trim()
         hasTts = Boolean(ttsText)
      }
   }

   return { cleanMessage: cleanMessage.trim(), hasSticker, stickerCategory, hasTts, ttsLang, ttsText, isSilent: false }
}

module.exports = { parseResponse }
