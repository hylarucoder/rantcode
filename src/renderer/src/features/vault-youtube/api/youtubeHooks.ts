import { useMutation } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'

/**
 * Download YouTube content (subtitles, thumbnail, metadata)
 */
export function useYouTubeDownloadMutation() {
  return useMutation(orpc.youtube.download.mutationOptions())
}

/**
 * Validate YouTube URL
 */
export function useYouTubeValidateUrlMutation() {
  return useMutation(orpc.youtube.validateUrl.mutationOptions())
}

/**
 * Fetch YouTube video info (title, thumbnail, etc.) for preview
 */
export function useYouTubeFetchInfoMutation() {
  return useMutation(orpc.youtube.fetchInfo.mutationOptions())
}
