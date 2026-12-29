const TARGET_COMMANDS = new Set(['warn', 'unwarn', 'addwarn', 'delwarn', 'kick', 'add', 'promote', 'demote'])
const MEDIA_COMMANDS = new Set(['s', 'sticker', 'stiker', 'stcaudio', 'saudio', 'stickeraudio', 'stikeraudio', 'sai', 'remini', 'hdvideo', 'removebg', 'toimg', 'tovideo', 'ocr', 'toanime', 'take', 'ghibli', 'smeta', 'snobg'])
const AUDIO_COMMANDS = new Set(['sa', 'saveaudio', 'tomp3'])
const URL_COMMANDS = new Set(['tiktok', 'ytmp4', 'ytmp3', 'tikmp3', 'instagram', 'ig', 'igstory', 'facebook', 'fb', 'x', 'threads', 'capcut', 'rednote', 'douyin', 'soundcloud', 'spotify', 'gdrive', 'mediafire', 'terabox', 'shorten', 'screenshot', 'getch'])

const hasMediaInput = message => /image|video|sticker/.test(message.mtype || '') || /image|video|sticker/.test(message.quoted?.mtype || '')
const hasAudioInput = message => /audio/.test(message.mtype || '') || /audio/.test(message.quoted?.mtype || '')

const validateRequirements = (command, argsText, message) => {
   if (MEDIA_COMMANDS.has(command) && !hasMediaInput(message)) throw new Error('This command needs a current or quoted media attachment')
   if (AUDIO_COMMANDS.has(command) && !hasMediaInput(message) && !hasAudioInput(message)) throw new Error('This command needs a current or quoted audio/video attachment')
   if (URL_COMMANDS.has(command) && !/https?:\/\//i.test(argsText)) throw new Error('This command needs an explicit URL')
}

module.exports = { TARGET_COMMANDS, hasMediaInput, validateRequirements }
