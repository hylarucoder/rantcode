/**
 * 看板拖拽传感器 Hook
 *
 * 封装 dnd-kit 的通用传感器配置。
 * 可在 KanbanDnd 和 TopicPoolDnd 中复用。
 */

import {
  closestCorners,
  pointerWithin,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type CollisionDetection
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

/** 拖拽激活距离（像素） */
const DRAG_ACTIVATION_DISTANCE = 8

// ─────────────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────────────

export interface UseBoardDndSensorsReturn {
  sensors: ReturnType<typeof useSensors>
  collisionDetection: CollisionDetection
}

/**
 * 通用看板拖拽传感器配置
 *
 * 包含：
 * - PointerSensor（鼠标/触摸，激活距离 8px）
 * - KeyboardSensor（键盘导航）
 * - 碰撞检测策略（pointer-within 优先，fallback 到 closest-corners）
 */
export function useBoardDndSensors(): UseBoardDndSensorsReturn {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  // 自定义碰撞检测：优先使用 pointerWithin，fallback 到 closestCorners
  const collisionDetection: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args)
    if (pointerCollisions.length > 0) {
      return pointerCollisions
    }
    return closestCorners(args)
  }

  return { sensors, collisionDetection }
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 从 overId 解析列状态
 *
 * @example
 * parseColumnStatus('column-todo') // 'todo'
 * parseColumnStatus('task-123') // null
 */
export function parseColumnStatus<T extends string>(overId: string): T | null {
  if (overId.startsWith('column-')) {
    return overId.replace('column-', '') as T
  }
  return null
}

/**
 * 从列表中查找活动项
 */
export function findActiveItem<T extends { id: string }>(
  items: T[],
  activeId: string | null
): T | null {
  if (!activeId) return null
  return items.find((item) => item.id === activeId) ?? null
}
