/**
 * TopicPool 拖拽逻辑 Hook
 *
 * 封装 dnd-kit 的 sensors 和拖拽事件处理
 */

import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { toast } from 'sonner'

import { fetchFile } from '@/features/docs/api/fsApi'
import type { Topic, TopicStatus } from '@/features/workspace/types'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'

import { useTopicPoolStore } from '@renderer/store'
import { generateTopicMDX, parseTopicMDX } from '../utils/topicParser'
import { canTransitionTo } from '../components/constants'

export interface UseTopicPoolDndOptions {
  vaultId: string
  topics: Topic[]
}

export interface UseTopicPoolDndReturn {
  sensors: ReturnType<typeof useSensors>
  handleDragStart: (event: DragStartEvent) => void
  handleDragOver: (event: DragOverEvent) => void
  handleDragEnd: (event: DragEndEvent) => Promise<void>
  activeId: string | null
  activeTopic: Topic | null
}

function isTopicStatus(v: unknown): v is TopicStatus {
  return (
    v === 'idea' ||
    v === 'validated' ||
    v === 'scheduled' ||
    v === 'in-progress' ||
    v === 'published' ||
    v === 'archived'
  )
}

export function useTopicPoolDnd({
  vaultId,
  topics
}: UseTopicPoolDndOptions): UseTopicPoolDndReturn {
  // Store actions
  const applyTopicStatusLocal = useTopicPoolStore((s) => s.applyTopicStatusLocal)
  const moveWithinStatus = useTopicPoolStore((s) => s.moveWithinStatus)
  const moveToStatus = useTopicPoolStore((s) => s.moveToStatus)
  const setTopicPoolActiveId = useTopicPoolStore((s) => s.setActiveId)
  const setTopicPoolLastOverId = useTopicPoolStore((s) => s.setLastOverId)

  const activeId = useTopicPoolStore((s) =>
    vaultId ? (s.projects[vaultId]?.activeId ?? null) : null
  )

  // DnD 传感器
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  // 获取当前拖拽的选题
  const activeTopic = activeId ? (topics.find((t) => t.id === activeId) ?? null) : null

  // 处理拖拽开始
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    setTopicPoolActiveId(vaultId, active.id as string)
  }

  // 处理拖拽悬停
  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event
    if (over) {
      setTopicPoolLastOverId(vaultId, over.id as string)
    }
  }

  // 处理拖拽结束
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setTopicPoolActiveId(vaultId, null)
    setTopicPoolLastOverId(vaultId, null)

    if (!over) return

    const activeIdLocal = active.id as string
    const overId = over.id as string

    // 拖拽到列
    if (overId.startsWith('column-')) {
      const targetStatus = overId.replace('column-', '') as TopicStatus
      const activeTopic = topics.find((t) => t.id === activeIdLocal)

      if (!activeTopic || !isTopicStatus(targetStatus)) return

      // 检查状态转换是否合法
      if (!canTransitionTo(activeTopic.status, targetStatus)) {
        toast.error(`无法从 "${activeTopic.status}" 转换到 "${targetStatus}"`)
        return
      }

      // 乐观更新
      applyTopicStatusLocal(vaultId, activeIdLocal, targetStatus)

      // 持久化到文件
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: activeTopic.id
        })

        const existingTopic = parseTopicMDX(activeTopic.id, content)
        if (!existingTopic) {
          throw new Error('Failed to parse existing topic')
        }

        const updatedTopic: Topic = {
          ...existingTopic,
          status: targetStatus,
          updatedAt: new Date().toISOString()
        }

        const newContent = generateTopicMDX(updatedTopic)

        await orpc.fs.write.call({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: activeTopic.id,
          content: newContent
        })

        toast.success('状态已更新')
      } catch (error) {
        console.error('Failed to update topic status:', error)
        toast.error('更新状态失败')
        // 回滚状态
        applyTopicStatusLocal(vaultId, activeIdLocal, activeTopic.status)
      }
      return
    }

    // 拖拽到卡片
    const overTopic = topics.find((t) => t.id === overId)
    const draggedTopic = topics.find((t) => t.id === activeIdLocal)

    if (!overTopic || !draggedTopic) return

    // 同列内排序
    if (draggedTopic.status === overTopic.status) {
      moveWithinStatus(vaultId, draggedTopic.status, activeIdLocal, overId)
    } else {
      // 跨列移动
      if (!canTransitionTo(draggedTopic.status, overTopic.status)) {
        toast.error(`无法从 "${draggedTopic.status}" 转换到 "${overTopic.status}"`)
        return
      }

      // 乐观更新
      moveToStatus(vaultId, activeIdLocal, overTopic.status, overId)

      // 持久化到文件
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: draggedTopic.id
        })

        const existingTopic = parseTopicMDX(draggedTopic.id, content)
        if (!existingTopic) {
          throw new Error('Failed to parse existing topic')
        }

        const updatedTopic: Topic = {
          ...existingTopic,
          status: overTopic.status,
          updatedAt: new Date().toISOString()
        }

        const newContent = generateTopicMDX(updatedTopic)

        await orpc.fs.write.call({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: draggedTopic.id,
          content: newContent
        })

        toast.success('状态已更新')
      } catch (error) {
        console.error('Failed to update topic status:', error)
        toast.error('更新状态失败')
        // 回滚状态
        moveToStatus(vaultId, activeIdLocal, draggedTopic.status, activeIdLocal)
      }
    }
  }

  return {
    sensors,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    activeId,
    activeTopic
  }
}
