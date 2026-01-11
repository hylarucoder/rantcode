import { z } from 'zod'

/**
 * YouTube download input schema
 */
export const youtubeDownloadInputSchema = z.object({
  url: z.string().url()
})

/**
 * YouTube download result schema
 */
export const youtubeDownloadResultSchema = z.object({
  videoId: z.string(),
  markdownPath: z.string()
})

/**
 * YouTube validate URL input schema
 */
export const youtubeValidateUrlInputSchema = z.object({
  url: z.string()
})

/**
 * YouTube validate URL result schema
 */
export const youtubeValidateUrlResultSchema = z.object({
  valid: z.boolean(),
  videoId: z.string().optional(),
  error: z.string().optional()
})

/**
 * YouTube fetch info input schema
 */
export const youtubeFetchInfoInputSchema = z.object({
  url: z.string()
})

/**
 * YouTube fetch info result schema
 */
export const youtubeFetchInfoResultSchema = z.object({
  videoId: z.string(),
  title: z.string(),
  thumbnailUrl: z.string().optional(),
  uploader: z.string().optional(),
  duration: z.number().optional()
})

// ============================================================================
// Inferred Types
// ============================================================================

export type YouTubeDownloadInput = z.infer<typeof youtubeDownloadInputSchema>
export type YouTubeDownloadResult = z.infer<typeof youtubeDownloadResultSchema>
export type YouTubeValidateUrlInput = z.infer<typeof youtubeValidateUrlInputSchema>
export type YouTubeValidateUrlResult = z.infer<typeof youtubeValidateUrlResultSchema>
export type YouTubeFetchInfoInput = z.infer<typeof youtubeFetchInfoInputSchema>
export type YouTubeFetchInfoResult = z.infer<typeof youtubeFetchInfoResultSchema>
