import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { Thumbnail } from '@/features/workspace/types'

export type ThumbnailPoolProjectState = {
  // 缩略图列表
  thumbnails: Thumbnail[]
  // 按ID索引
  thumbnailsById: Record<string, Thumbnail>
  // 加载状态
  loading: boolean
  // 当前激活的缩略图ID
  activeId: string | null
}

export interface ThumbnailPoolStoreState {
  projects: Record<string, ThumbnailPoolProjectState>
  ensure: (vaultId: string, initializer?: () => Partial<ThumbnailPoolProjectState>) => void
  setLoading: (vaultId: string, loading: boolean) => void
  // 从外部加载结果合并进 store
  applyLoadedThumbnails: (vaultId: string, loaded: Thumbnail[]) => void
  // 添加缩略图
  addThumbnail: (vaultId: string, thumbnail: Thumbnail) => void
  // 更新缩略图
  updateThumbnail: (vaultId: string, thumbnailId: string, updates: Partial<Thumbnail>) => void
  // 删除缩略图
  removeThumbnail: (vaultId: string, thumbnailId: string) => void
  // 设置激活ID
  setActiveId: (vaultId: string, id: string | null) => void
  // 重置
  reset: (vaultId: string) => void
}

export const defaultThumbnailPoolProjectState = (): ThumbnailPoolProjectState => ({
  thumbnails: [],
  thumbnailsById: {},
  loading: true,
  activeId: null
})

// 稳定空数组
export const EMPTY_THUMBNAILS: Thumbnail[] = []

export const useThumbnailPoolStore = create<ThumbnailPoolStoreState>()(
  subscribeWithSelector(
    immer<ThumbnailPoolStoreState>((set) => ({
      projects: {},
      ensure: (vaultId, initializer) =>
        set((state) => {
          const current = state.projects[vaultId]
          if (current) {
            if (!initializer) return
            const patch = initializer() ?? {}
            Object.assign(current, patch)
            return
          }
          state.projects[vaultId] = { ...defaultThumbnailPoolProjectState(), ...initializer?.() }
        }),
      setLoading: (vaultId, loading) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          ws.loading = loading
        }),
      applyLoadedThumbnails: (vaultId, loaded) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return

          const loadedById: Record<string, Thumbnail> = {}
          for (const t of loaded) loadedById[t.id] = t

          ws.thumbnailsById = loadedById
          ws.thumbnails = loaded
        }),
      addThumbnail: (vaultId, thumbnail) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return

          ws.thumbnailsById[thumbnail.id] = thumbnail
          ws.thumbnails.push(thumbnail)
        }),
      updateThumbnail: (vaultId, thumbnailId, updates) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return

          const thumbnail = ws.thumbnailsById[thumbnailId]
          if (!thumbnail) return

          Object.assign(thumbnail, updates)

          // 更新列表中的引用
          const index = ws.thumbnails.findIndex((t) => t.id === thumbnailId)
          if (index >= 0) {
            ws.thumbnails[index] = thumbnail
          }
        }),
      removeThumbnail: (vaultId, thumbnailId) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return

          delete ws.thumbnailsById[thumbnailId]
          ws.thumbnails = ws.thumbnails.filter((t) => t.id !== thumbnailId)
        }),
      setActiveId: (vaultId, id) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          ws.activeId = id
        }),
      reset: (vaultId) =>
        set((state) => {
          delete state.projects[vaultId]
        })
    }))
  )
)
