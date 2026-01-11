export { ThumbnailPoolPanel } from './components/ThumbnailPoolPanel'
export type { ThumbnailPoolPanelProps } from './components/ThumbnailPoolPanel'

export { ThumbnailGrid } from './components/ThumbnailGrid'
export { ThumbnailCard } from './components/ThumbnailCard'
export { UploadDialog } from './components/UploadDialog'

// TanStack Query hooks (preferred)
export {
  useThumbnailsQuery,
  useUploadThumbnailMutation,
  useUpdateThumbnailMutation,
  useDeleteThumbnailMutation,
  thumbnailKeys
} from './hooks'

// Legacy Zustand store (kept for backward compatibility)
export { useThumbnailPoolStore } from './state/thumbnailPoolStore'
export { EMPTY_THUMBNAILS } from './state/thumbnailPoolStore'
