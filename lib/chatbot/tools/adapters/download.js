const PLATFORM_COMMANDS = {
   youtube: { video: 'ytmp4', audio: 'ytmp3' },
   tiktok: { video: 'tiktok', audio: 'tikmp3' },
   instagram: { video: 'instagram', audio: 'instagram' },
   facebook: { video: 'facebook', audio: 'facebook' },
   x: { video: 'x', audio: 'x' },
   threads: { video: 'threads', audio: 'threads' },
   soundcloud: { video: 'soundcloud', audio: 'soundcloud' },
   spotify: { video: 'spotify', audio: 'spotify' },
   capcut: { video: 'capcut', audio: 'capcut' },
   rednote: { video: 'rednote', audio: 'rednote' },
   douyin: { video: 'douyin', audio: 'douyin' },
   gdrive: { video: 'gdrive', audio: 'gdrive' },
   mediafire: { video: 'mediafire', audio: 'mediafire' },
   terabox: { video: 'terabox', audio: 'terabox' },
}
const AUDIO_ONLY = new Set(['soundcloud', 'spotify'])
const URL_PATTERNS = {
   youtube: /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i,
   tiktok: /^https?:\/\/(?:www\.|m\.|vm\.|vt\.)?(?:tiktok\.com|tt\.site)\//i,
   instagram: /^https?:\/\/(?:www\.)?instagram\.com\//i,
   facebook: /^https?:\/\/(?:www\.|m\.)?facebook\.com\//i,
   x: /^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\//i,
   threads: /^https?:\/\/(?:www\.)?threads\.(?:com|net)\//i,
   soundcloud: /^https?:\/\/(?:www\.)?soundcloud\.com\//i,
   spotify: /^https?:\/\/(?:open\.)?spotify\.com\//i,
   capcut: /^https?:\/\/(?:www\.)?capcut\.com\//i,
   rednote: /^https?:\/\/(?:www\.)?(?:xiaohongshu\.com|rednote\.com)\//i,
   douyin: /^https?:\/\/(?:www\.)?douyin\.com\//i,
   gdrive: /^https?:\/\/(?:drive\.google\.com|docs\.google\.com)\//i,
   mediafire: /^https?:\/\/(?:www\.)?mediafire\.com\//i,
   terabox: /^https?:\/\/(?:www\.)?(?:terabox\.com|1024tera\.com|teraboxapp\.com)\//i,
}

const prepareDownloadMedia = args => {
   const platform = String(args.platform || '').trim().toLowerCase()
   if (!PLATFORM_COMMANDS[platform]) throw new Error('Unsupported download platform')
   const format = String(args.format || (AUDIO_ONLY.has(platform) ? 'audio' : 'video')).toLowerCase()
   if (!['video', 'audio'].includes(format)) throw new Error('format must be video or audio')
   if (format === 'video' && AUDIO_ONLY.has(platform)) throw new Error('This platform supports audio downloads only')
   const url = String(args.url || '').trim()
   if (!URL_PATTERNS[platform].test(url)) throw new Error(`URL does not match ${platform}`)
   return { platform, format, url, command: PLATFORM_COMMANDS[platform][format] }
}

const downloadMedia = async (args, context) => {
   const { url, command } = prepareDownloadMedia(args)
   return context.executeCommand(command, url, { allowLimited: true })
}

const createDownloadMedia = context => (platform, format, url) => downloadMedia({ platform, format, url }, context)

module.exports = { PLATFORM_COMMANDS, prepareDownloadMedia, downloadMedia, createDownloadMedia }
