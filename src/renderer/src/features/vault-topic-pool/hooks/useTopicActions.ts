/**
 * TopicPool CRUD 操作 Hook
 *
 * 封装选题的创建、编辑、删除、状态更改等操作
 */

import { toast } from 'sonner'

import { fetchFile } from '@/features/docs/api/fsApi'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import type { Topic, TopicStatus } from '@/features/workspace/types'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { getTopicAnalysisPrompt } from '@shared/prompts'

import { DEFAULT_PARA_DIRS } from '@shared/orpc/schemas'

import { useTopicPoolStore } from '@renderer/store'
import { generateTopicMDX, parseTopicMDX } from '../utils/topicParser'
import { canTransitionTo } from '../components/constants'

export interface UseTopicActionsOptions {
  vaultId: string
  loadTopics: () => Promise<void>
  /** PARA Area directory path (e.g., "002-Area") */
  areaPath?: string
}

export interface UseTopicActionsReturn {
  handleCreateTopic: (data: {
    title: string
    description: string
    status: TopicStatus
    sourceType: 'inbox' | 'transcript' | 'manual' | 'ai-suggested'
    tags: string[]
  }) => Promise<void>
  handleSaveEdit: (topicId: string, updates: Partial<Topic>) => Promise<void>
  handleDeleteTopic: (topic: Topic) => Promise<void>
  handleStatusChange: (topic: Topic, newStatus: TopicStatus) => Promise<void>
  handleChatWithTopic: (topic: Topic) => void
}

export function useTopicActions({
  vaultId,
  loadTopics,
  areaPath = DEFAULT_PARA_DIRS.area
}: UseTopicActionsOptions): UseTopicActionsReturn {
  // 全局聊天 store
  const {
    setInitialPrompt,
    setSelectedProjectId,
    open: openQuickAssistant
  } = useQuickAssistantStore()

  // Store actions
  const applyTopicStatusLocal = useTopicPoolStore((s) => s.applyTopicStatusLocal)
  const addTopicLocal = useTopicPoolStore((s) => s.addTopicLocal)
  const updateTopicLocal = useTopicPoolStore((s) => s.updateTopicLocal)
  const removeTopicLocal = useTopicPoolStore((s) => s.removeTopicLocal)

  // 处理新建选题
  const handleCreateTopic = async (data: {
    title: string
    description: string
    status: TopicStatus
    sourceType: 'inbox' | 'transcript' | 'manual' | 'ai-suggested'
    tags: string[]
  }) => {
    if (!vaultId) return

    try {
      // 生成唯一 ID: YYYYMMDD-slug.mdx
      const now = new Date()
      const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '') // YYYYMMDD
      const slug = data.title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      const topicId = `${areaPath}/topic/${dateStr}-${slug}.mdx`

      // 创建临时选题对象用于乐观更新
      const tempTopic: Topic = {
        id: topicId,
        title: data.title,
        status: data.status,
        description: data.description || undefined,
        sourceType: data.sourceType,
        tags: data.tags.length > 0 ? data.tags : undefined,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      }

      // 生成 MDX 内容
      const content = generateTopicMDX(tempTopic)

      console.log('[TopicPool] Creating topic:', {
        topicId,
        vaultId
      })
      console.log('[TopicPool] Generated MDX content:')
      console.log(content)

      // 写入文件
      const result = await orpc.fs.write.call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: topicId,
        content
      })

      console.log('[TopicPool] Write result:', result)

      // 写入成功后才做乐观更新，避免写入失败时UI不一致
      addTopicLocal(vaultId, tempTopic)
      toast.success('选题已创建')
    } catch (error) {
      console.error('[TopicPool] Failed to create topic:', error)
      toast.error('创建选题失败: ' + (error as Error).message)
      // 失败时重新加载以确保数据一致性
      void loadTopics()
    }
  }

  // 处理保存编辑
  const handleSaveEdit = async (topicId: string, updates: Partial<Topic>) => {
    if (!vaultId) return

    try {
      // 读取现有文件
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: topicId
      })

      const existingTopic = parseTopicMDX(topicId, content)
      if (!existingTopic) {
        throw new Error('Failed to parse existing topic')
      }

      // 合并更新
      const updatedTopic: Topic = {
        ...existingTopic,
        ...updates,
        updatedAt: new Date().toISOString()
      }

      // 生成新的 MDX 内容
      const newContent = generateTopicMDX(updatedTopic)

      // 写入文件
      await orpc.fs.write.call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: topicId,
        content: newContent
      })

      // 写入成功后更新 store
      updateTopicLocal(vaultId, topicId, updatedTopic)
      toast.success('选题已更新')
    } catch (error) {
      console.error('Failed to update topic:', error)
      toast.error('更新选题失败: ' + (error as Error).message)
      // 失败时重新加载以确保数据一致性
      void loadTopics()
    }
  }

  // 处理删除选题
  const handleDeleteTopic = async (topic: Topic) => {
    if (!vaultId) return

    try {
      await orpc.fs.remove.call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: topic.id
      })

      // 删除成功后才做乐观更新
      removeTopicLocal(vaultId, topic.id)
      toast.success('选题已删除')
    } catch (error) {
      console.error('Failed to delete topic:', error)
      toast.error('删除选题失败: ' + (error as Error).message)
      // 失败时重新加载以确保数据一致性
      void loadTopics()
    }
  }

  // 处理状态变化（通过菜单）
  const handleStatusChange = async (topic: Topic, newStatus: TopicStatus) => {
    if (!canTransitionTo(topic.status, newStatus)) {
      toast.error(`无法从 "${topic.status}" 转换到 "${newStatus}"`)
      return
    }

    // 乐观更新
    applyTopicStatusLocal(vaultId, topic.id, newStatus)

    // 持久化到文件
    try {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: topic.id
      })

      const existingTopic = parseTopicMDX(topic.id, content)
      if (!existingTopic) {
        throw new Error('Failed to parse existing topic')
      }

      const updatedTopic: Topic = {
        ...existingTopic,
        status: newStatus,
        updatedAt: new Date().toISOString()
      }

      const newContent = generateTopicMDX(updatedTopic)

      await orpc.fs.write.call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: topic.id,
        content: newContent
      })

      toast.success('状态已更新')
    } catch (error) {
      console.error('Failed to update topic status:', error)
      toast.error('更新状态失败')
      // 回滚状态
      applyTopicStatusLocal(vaultId, topic.id, topic.status)
    }
  }

  // 处理选题点击 - 打开聊天助手
  const handleChatWithTopic = (topic: Topic) => {
    console.log('[TopicPool] Chat with topic, setting vaultId:', vaultId)
    const prompt = getTopicAnalysisPrompt({
      title: topic.title,
      description: topic.description,
      tags: topic.tags,
      sourceType: topic.sourceType,
      confidence: topic.confidence,
      status: topic.status
    })

    setSelectedProjectId(vaultId)
    setInitialPrompt(prompt)
    openQuickAssistant()
  }

  return {
    handleCreateTopic,
    handleSaveEdit,
    handleDeleteTopic,
    handleStatusChange,
    handleChatWithTopic
  }
}
