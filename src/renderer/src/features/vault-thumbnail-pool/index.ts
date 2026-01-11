export { ThumbnailPoolPanel } from './components/ThumbnailPoolPanel'
export type { ThumbnailPoolPanelProps } from './components/ThumbnailPoolPanel'

export { ThumbnailGrid } from './components/ThumbnailGrid'
export { ThumbnailCard } from './components/ThumbnailCard'
export { UploadDialog } from './components/UploadDialog'

// TanStack Query hooks (source of truth)
export {
  useThumbnailsQuery,
  useUploadThumbnailMutation,
  useUpdateThumbnailMutation,
  useDeleteThumbnailMutation,
  thumbnailKeys
} from './hooks'

