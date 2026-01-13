/**
 * Hook for fetching AI-powered topic suggestions
 * Integrates with QuickAssistant to generate topic recommendations based on PARA content
 */

import { useState, useCallback } from 'react'
import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { fetchFile } from '@/features/docs/api/fsApi'
import type { FsTreeNode } from '@/types'
import type { TopicSuggestion } from '@/features/vault-dashboard/types/para'
import { getParaStructure } from '@/features/vault-dashboard/utils/paraScanner'
import { parseFrontmatter } from '@/features/workspace/utils/frontmatterParser'
import { collectMarkdownFiles, findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { FS_BASE_KEYS } from '@shared/constants'
import { useActiveVaultIdOptional } from '@/hooks/useActiveVault'

/**
 * Collect recent content from PARA directories for AI analysis
 */
async function collectContentForAnalysis(
  vaultId: string,
  tree: FsTreeNode,
  paraStructure: ReturnType<typeof getParaStructure>
): Promise<{ inbox: string[]; resource: string[] }> {
  const inboxContent: string[] = []
  const resourceContent: string[] = []

  // Helper to find node and collect files
  const collectFromDir = async (dirPath: string | null, targetArray: string[], limit = 10) => {
    if (!dirPath) return

    const dirNode = findNodeByPath(tree, dirPath)
    if (!dirNode) return

    const files = collectMarkdownFiles(dirNode).slice(0, limit)

    for (const file of files) {
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: file.path,
          vaultId
        })
        // Extract title and brief content (first 200 chars)
        const fm = parseFrontmatter(content)
        const title = fm.title || file.name
        const brief = content
          .replace(/^---[\s\S]*?---\n/, '')
          .slice(0, 200)
          .trim()
        targetArray.push(`## ${title}\n${brief}...`)
      } catch {
        // Skip files that can't be read
      }
    }
  }

  // Collect from Inbox
  await collectFromDir(paraStructure.inbox?.path || null, inboxContent, 5)

  // Collect from Resource
  await collectFromDir(paraStructure.resource?.path || null, resourceContent, 10)

  return { inbox: inboxContent, resource: resourceContent }
}

export function useTopicSuggestions(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId ?? undefined

  const [suggestions, setSuggestions] = useState<TopicSuggestion[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Global chat integration
  const setInitialPrompt = useQuickAssistantStore((s) => s.setInitialPrompt)
  const setSelectedProjectId = useQuickAssistantStore((s) => s.setSelectedProjectId)
  const open = useQuickAssistantStore((s) => s.open)

  // Get the file tree from project root
  const treeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.VAULT_ROOT,
    depth: 3,
    vaultId,
    enabled: !!vaultId
  })

  /**
   * Generate topic recommendations using AI
   */
  const generateSuggestions = useCallback(async () => {
    if (!vaultId) {
      setError('项目 ID 不存在')
      return
    }

    if (treeQuery.isLoading) {
      setError('正在加载项目数据，请稍候...')
      return
    }

    if (treeQuery.error) {
      setError(`加载失败: ${treeQuery.error.message || '未知错误'}`)
      return
    }

    if (!treeQuery.data) {
      setError('无法加载项目数据，请确保项目目录存在')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const tree = treeQuery.data as FsTreeNode
      const paraStructure = getParaStructure(tree)

      // Collect content from PARA directories
      const { inbox, resource } = await collectContentForAnalysis(vaultId, tree, paraStructure)

      if (inbox.length === 0 && resource.length === 0) {
        setSuggestions([])
        setLoading(false)
        return
      }

      // Build the prompt for AI
      const prompt = `基于用户的素材库，推荐 5 个视频选题：

## 素材概况
- Inbox 笔记: ${inbox.length} 篇
- Resource 素材: ${resource.length} 篇

## Inbox 内容
${inbox.map((item, i) => `${i + 1}. ${item}`).join('\n')}

## Resource 内容
${resource.map((item, i) => `${i + 1}. ${item}`).join('\n')}

## 用户偏好
- 视频类型: 教程类视频，软件工具流程
- 目标受众: 开发者/技术爱好者

请按以下 JSON 格式推荐选题（直接输出 JSON 数组，不要有其他内容）：
[
  {
    "title": "选题标题",
    "description": "简要描述",
    "sourcePaths": ["相关的素材文件路径"],
    "confidence": 0.8,
    "tags": ["标签1", "标签2"],
    "estimatedDifficulty": "low|medium|high"
  }
]`

      // Set up quick assistant with the prompt
      setSelectedProjectId(vaultId)
      setInitialPrompt(prompt)
      open()

      // Note: The actual AI response will come through the QuickAssistant UI
      // For now, we'll set empty suggestions and let the user interact with the chat
      setSuggestions([])
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成选题失败')
    } finally {
      setLoading(false)
    }
  }, [
    vaultId,
    treeQuery.data,
    treeQuery.isLoading,
    treeQuery.error,
    setInitialPrompt,
    setSelectedProjectId,
    open
  ])

  /**
   * Parse AI response into topic suggestions
   */
  function parseSuggestions(response: string): TopicSuggestion[] {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\[[\s\S]*\]/)
      if (!jsonMatch) return []

      const parsed = JSON.parse(jsonMatch[0]) as TopicSuggestion[]
      return parsed
    } catch {
      return []
    }
  }

  return {
    data: suggestions,
    loading,
    error,
    treeQueryLoading: treeQuery.isLoading,
    treeQueryError: treeQuery.error,
    generateSuggestions,
    parseSuggestions
  }
}
