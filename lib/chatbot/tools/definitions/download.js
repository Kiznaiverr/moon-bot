const definitions = [
   {
      type: 'function',
      function: {
         name: 'download_media',
         description: 'Download media from an explicit supported URL. Maps to existing downloader plugin. Can be slow; use only when user supplies a link and requests download.',
         parameters: {
            type: 'object',
            properties: {
               platform: { type: 'string', enum: ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'threads', 'soundcloud', 'spotify', 'capcut', 'rednote', 'douyin', 'gdrive', 'mediafire', 'terabox'] },
               format: { type: 'string', enum: ['video', 'audio'], description: 'Defaults to video, except audio-only platforms may default to audio.' },
               url: { type: 'string', description: 'Explicit URL from user.' }
            },
            required: ['platform', 'url'],
            additionalProperties: false
         }
      }
   }
]

module.exports = { definitions }
