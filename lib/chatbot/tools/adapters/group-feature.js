const BOT_ADMIN_FEATURES = new Set(['antilink', 'antivirtex', 'antitoxic', 'antisticker', 'antitagsw', 'antibot'])
const FEATURES = new Set(['welcome', 'left', 'adminonly', 'autodetect', 'antidelete', 'antilink', 'antivirtex', 'autosticker', 'antisticker', 'antitagsw', 'antiporn', 'antitoxic', 'antibot', 'chatbot'])

const setGroupFeature = (featureName, enabled, context) => {
   const feature = String(featureName || '').trim().toLowerCase()
   if (!FEATURES.has(feature)) throw new Error('Unsupported group feature')
   if (!context.message?.isGroup) throw new Error('Group feature requires group chat')
   if (!context.isAdmin && !context.isOwner) throw new Error('Group admin permission required')
   if (BOT_ADMIN_FEATURES.has(feature) && !context.isBotAdmin) throw new Error('Bot admin permission required')
   if (!context.groupSet || typeof context.groupSet !== 'object') throw new Error('Group settings unavailable')
   context.groupSet[feature] = Boolean(enabled)
   return { feature, enabled: Boolean(enabled) }
}

const createGroupFeatureSetter = context => (feature, enabled) => setGroupFeature(feature, enabled, context)

module.exports = { FEATURES, BOT_ADMIN_FEATURES, setGroupFeature, createGroupFeatureSetter }
