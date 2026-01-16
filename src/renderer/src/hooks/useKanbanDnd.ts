import { type DragStartEvent, type DragEndEvent, type DragOverEvent } from '@dnd-kit/core'
import type { Task, TaskStatus } from '@shared/schemas/task'
import { useProjectKanbanStore } from '@renderer/store'
import { useBoardDndSensors, findActiveItem } from './useBoardDndSensors'

export interface UseKanbanDndOptions {
  vaultId: string | undefined
  tasks: Task[]
  tasksRef: React.MutableRefObject<Task[]>
  onStatusChange: (task: Task, newStatus: TaskStatus) => void
}

export interface UseKanbanDndReturn {
  sensors: ReturnType<typeof useBoardDndSensors>['sensors']
  collisionDetection: ReturnType<typeof useBoardDndSensors>['collisionDetection']
  handleDragStart: (event: DragStartEvent) => void
  handleDragOver: (event: DragOverEvent) => void
  handleDragEnd: (event: DragEndEvent) => void
  activeId: string | null
  activeTask: Task | null
}

/**
 * 封装看板拖拽逻辑
 */
export function useKanbanDnd({
  vaultId,
  tasks,
  tasksRef,
  onStatusChange
}: UseKanbanDndOptions): UseKanbanDndReturn {
  const setKanbanActiveId = useProjectKanbanStore((s) => s.setActiveId)
  const setKanbanLastOverId = useProjectKanbanStore((s) => s.setLastOverId)
  const moveWithinStatus = useProjectKanbanStore((s) => s.moveWithinStatus)
  const moveToStatus = useProjectKanbanStore((s) => s.moveToStatus)
  const activeId = useProjectKanbanStore((s) =>
    vaultId ? (s.projects[vaultId]?.activeId ?? null) : null
  )

  // 使用共享的传感器配置
  const { sensors, collisionDetection } = useBoardDndSensors()

  // 获取当前拖拽的任务
  const activeTask = findActiveItem(tasks, activeId)

  // 拖拽事件处理
  const handleDragStart = (event: DragStartEvent) => {
    const id = event.active.id as string
    if (vaultId) setKanbanActiveId(vaultId, id)
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeIdLocal = active.id as string
    const overId = over.id as string

    if (activeIdLocal === overId) return

    if (vaultId) setKanbanLastOverId(vaultId, overId)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (vaultId) setKanbanActiveId(vaultId, null)

    const activeIdLocal = active.id as string
    const overId =
      (over?.id as string | undefined) ??
      (vaultId ? useProjectKanbanStore.getState().projects[vaultId]?.lastOverId : null) ??
      null
    if (vaultId) setKanbanLastOverId(vaultId, null)

    if (!overId || overId === activeIdLocal) return

    const snapshot = tasksRef.current
    const draggedTask = snapshot.find((t) => t.id === activeIdLocal)
    if (!draggedTask) return

    const isOverColumn = overId.startsWith('column-')
    const overTask = isOverColumn ? null : snapshot.find((t) => t.id === overId)

    let targetStatus: TaskStatus
    if (isOverColumn) {
      targetStatus = overId.replace('column-', '') as TaskStatus
    } else if (overTask) {
      targetStatus = overTask.status
    } else {
      return
    }

    // 先更新 UI 的排序/归属（一次性）
    if (!vaultId) return
    if (draggedTask.status === targetStatus) {
      if (!overTask) return
      moveWithinStatus(vaultId, targetStatus, activeIdLocal, overId)
    } else {
      moveToStatus(vaultId, activeIdLocal, targetStatus, overTask ? overId : null)
    }

    // 再持久化 status（只在跨列时）
    if (draggedTask.status !== targetStatus) {
      onStatusChange(draggedTask, targetStatus)
    }
  }

  return {
    sensors,
    collisionDetection,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    activeId,
    activeTask
  }
}
