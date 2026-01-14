/**
 * TanStack Query hook for thumbnails
 *
 * This hook makes TanStack Query the source of truth for thumbnail data,
 * replacing the Zustand-based manual loading pattern.
 */

import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useMemo } from 'react'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { fetchFile } from '@/features/docs/api/fsApi'
import {
  parseThumbnailMDX,
  generateThumbnailMDX
} from '@/features/vault-topic-pool/utils/topicParser'
import type { Thumbnail, ThumbnailStatus } from '@/features/workspace/types'
import { isFsTreeNode, type FsTreeNode } from '@shared/orpc/schemas'

// Query key factory
export const thumbnailKeys = {
  all: (vaultId: string) => ['thumbnails', vaultId] as const,
  list: (vaultId: string) => [...thumbnailKeys.all(vaultId), 'list'] as const
}

/**
 * Recursively collect MDX files from a directory node
 */
function collectMdxFiles(node: FsTreeNode): string[] {
  const files: string[] = []

  if (!node.dir && node.name.endsWith('.mdx')) {
    files.push(node.path)
  } else if (node.dir && node.children) {
    for (const child of node.children) {
      if (isFsTreeNode(child)) {
        files.push(...collectMdxFiles(child))
      }
    }
  }

  return files
}

/**
 * Fetch and parse all thumbnail files
 */
async function fetchThumbnails(files: string[]): Promise<Thumbnail[]> {
  const thumbnails: Thumbnail[] = []

  for (const filePath of files) {
    try {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.RANTNOTE,
        path: filePath
      })

      const parsed = parseThumbnailMDX(filePath, content)
      if (parsed) {
        thumbnails.push(parsed)
      }
    } catch (err) {
      console.error(`[Thumbnails] Failed to parse file ${filePath}:`, err)
    }
  }

  return thumbnails
}

/**
 * Hook to query thumbnails for a vault
 *
 * Uses TanStack Query as the source of truth.
 * The query automatically refetches when the file tree changes.
 */
export function useThumbnailsQuery(vaultId: string | null) {
  // Get the file tree to find thumbnail files
  const treeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.RANTNOTE,
    depth: 2,
    enabled: !!vaultId
  })

  // Extract thumbnail file paths from tree
  const thumbnailFiles = useMemo(() => {
    const root = treeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    const targetDir = root.children.find((child): child is FsTreeNode => {
      return (
        child.dir === true && (child.name === 'thumbnail' || child.path?.endsWith('/thumbnail'))
      )
    })
    if (!targetDir?.children) return []

    return collectMdxFiles(targetDir)
  }, [treeQuery.data])

  // Generate a stable key for dependencies
  const filesKey = useMemo(() => {
    return thumbnailFiles.slice().sort().join('\n')
  }, [thumbnailFiles])

  // Main thumbnails query
  const query = useQuery({
    queryKey: [...thumbnailKeys.list(vaultId ?? ''), filesKey],
    queryFn: () => fetchThumbnails(thumbnailFiles),
    enabled: !!vaultId && thumbnailFiles.length > 0,
    staleTime: 30_000, // 30 seconds
    placeholderData: (previousData) => previousData // Keep previous data while refetching
  })

  return {
    thumbnails: query.data ?? [],
    isLoading: treeQuery.isLoading || query.isLoading,
    isFetching: query.isFetching,
    refetch: query.refetch,
    error: query.error
  }
}

/**
 * Mutation to upload a thumbnail
 */
export function useUploadThumbnailMutation(vaultId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ file, topicId }: { file: File; topicId: string }) => {
      if (!vaultId) throw new Error('No vault selected')

      const imagesPath = 'thumbnail/images'
      const now = new Date()
      const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '') // YYYYMMDD
      const ext = file.name.split('.').pop() || 'png'
      const baseName = file.name.slice(0, -ext.length - 1)
      const fileName = `${dateStr}-${baseName}.${ext}`
      const imagePath = `${imagesPath}/${fileName}`

      // Read file as ArrayBuffer
      const buffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(buffer)

      // Write image file (uint8Array is used directly even though types say string - matches original implementation)
      await orpc.fs.write.call({
        base: FS_BASE_KEYS.RANTNOTE,
        path: imagePath,
        content: uint8Array as unknown as string
      })

      // Create thumbnail metadata file
      const thumbnailPath = `thumbnail/${dateStr}-${baseName}.mdx`
      const metadata = generateThumbnailMDX({
        imagePath: `.rantnote/${imagePath}`,
        topicId: topicId || '',
        status: 'draft'
      })

      await orpc.fs.write.call({
        base: FS_BASE_KEYS.RANTNOTE,
        path: thumbnailPath,
        content: metadata
      })

      return { imagePath, thumbnailPath }
    },
    onSuccess: () => {
      // Invalidate thumbnails query to refetch
      void queryClient.invalidateQueries({
        queryKey: thumbnailKeys.all(vaultId ?? '')
      })
    },
    onError: (error) => {
      console.error('Failed to upload thumbnail:', error)
      toast.error(i18n.t('workspace.thumbnails.uploadFailed'))
    }
  })
}

/**
 * Mutation to update thumbnail status
 */
export function useUpdateThumbnailMutation(vaultId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      thumbnail,
      updates
    }: {
      thumbnail: Thumbnail
      updates: Partial<Pick<Thumbnail, 'status' | 'topicId'>>
    }) => {
      if (!vaultId) throw new Error('No vault selected')

      // Generate updated metadata
      const newMetadata = generateThumbnailMDX({
        imagePath: thumbnail.imagePath,
        topicId: updates.topicId ?? thumbnail.topicId ?? '',
        status: (updates.status ?? thumbnail.status) as ThumbnailStatus
      })

      // Write updated file
      await orpc.fs.write.call({
        base: FS_BASE_KEYS.RANTNOTE,
        path: thumbnail.id, // id is the file path
        content: newMetadata
      })

      return { ...thumbnail, ...updates }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: thumbnailKeys.all(vaultId ?? '')
      })
    },
    onError: (error) => {
      console.error('Failed to update thumbnail:', error)
      toast.error(i18n.t('workspace.thumbnails.updateFailed'))
    }
  })
}

/**
 * Mutation to delete a thumbnail
 */
export function useDeleteThumbnailMutation(vaultId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (thumbnail: Thumbnail) => {
      if (!vaultId) throw new Error('No vault selected')

      // Delete the metadata file
      await orpc.fs.remove.call({
        base: FS_BASE_KEYS.RANTNOTE,
        path: thumbnail.id
      })

      // Optionally delete the image file
      // (keeping it for now as it might be referenced elsewhere)

      return thumbnail
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: thumbnailKeys.all(vaultId ?? '')
      })
    },
    onError: (error) => {
      console.error('Failed to delete thumbnail:', error)
      toast.error(i18n.t('workspace.thumbnails.deleteFailed'))
    }
  })
}
