import { os } from '@orpc/server'

import {
  youtubeDownloadInputSchema,
  youtubeDownloadResultSchema,
  youtubeFetchInfoInputSchema,
  youtubeFetchInfoResultSchema,
  youtubeValidateUrlInputSchema,
  youtubeValidateUrlResultSchema
} from '@shared/orpc/schemas'

import { YouTubeService } from '../../services/youtube'
import { withInputErrorHandler } from '../context'

const ytSvc = new YouTubeService()

export const youtubeRouter = os.router({
  download: os
    .input(youtubeDownloadInputSchema)
    .output(youtubeDownloadResultSchema)
    .handler(withInputErrorHandler('youtube.download', (input) => ytSvc.download(input))),
  validateUrl: os
    .input(youtubeValidateUrlInputSchema)
    .output(youtubeValidateUrlResultSchema)
    .handler(
      withInputErrorHandler('youtube.validateUrl', async (input) => {
        const videoId = ytSvc.extractVideoId(input.url)
        return {
          valid: !!videoId,
          videoId: videoId || undefined,
          error: videoId ? undefined : 'Invalid YouTube URL'
        }
      })
    ),
  fetchInfo: os
    .input(youtubeFetchInfoInputSchema)
    .output(youtubeFetchInfoResultSchema)
    .handler(withInputErrorHandler('youtube.fetchInfo', (input) => ytSvc.fetchInfo(input)))
})
