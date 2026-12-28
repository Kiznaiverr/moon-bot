const normalizeJid = (jid, decodeJid) => {
   if (!jid) return ''
   const value = String(jid).trim()
   try {
      return decodeJid(value) || value
   } catch {
      return value
   }
}

const aliasesFor = (jid, participants, decodeJid) => {
   const aliases = new Set()
   const add = value => {
      const normalized = normalizeJid(value, decodeJid)
      if (normalized) aliases.add(normalized)
   }

   add(jid)
   for (const participant of participants || []) {
      const ids = [participant?.id, participant?.phoneNumber, participant?.jid, participant?.lid]
         .filter(Boolean)
         .map(value => normalizeJid(value, decodeJid))
      if (ids.includes(normalizeJid(jid, decodeJid))) ids.forEach(add)
   }
   return aliases
}

const ownerNumber = value => {
   const jid = String(value || '').trim()
   if (jid.includes('@') && !jid.endsWith('@s.whatsapp.net')) return ''
   const number = jid.split('@')[0].replace(/\D/g, '')
   return number ? `${number}@s.whatsapp.net` : ''
}

module.exports = (sender, botJid, ownerIds, participants, decodeJid) => {
   const senderIds = aliasesFor(sender, participants, decodeJid)
   const botIds = aliasesFor(botJid, participants, decodeJid)
   const owners = new Set((ownerIds || []).map(ownerNumber).filter(Boolean))
   const isOwner = [...senderIds].some(id => owners.has(ownerNumber(id)))
   const adminIds = new Set((participants || [])
      .filter(participant => participant?.admin === 'admin' || participant?.admin === 'superadmin')
      .flatMap(participant => [participant.id, participant.phoneNumber, participant.jid, participant.lid])
      .filter(Boolean)
      .map(id => normalizeJid(id, decodeJid)))

   return {
      isOwner,
      isAdmin: [...senderIds].some(id => adminIds.has(id)),
      isBotAdmin: [...botIds].some(id => adminIds.has(id))
   }
}
