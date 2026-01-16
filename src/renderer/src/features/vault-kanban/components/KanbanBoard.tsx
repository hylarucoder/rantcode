import {
  DndContext,
  DragOverlay,
  type CollisionDetection,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
  type SensorDescriptor,
  type SensorOptions
} from '@dnd-kit/core'
import type { Task, TaskStatus } from '@shared/schemas/task'
import { BoardProvider } from '@/components/board'
import { KanbanColumn } from './KanbanColumn'
import {
  TaskCardOverlay,
  taskColumns,
  taskStatusConfig,
  createTaskCallbacks,
  createTaskMenuActions
} from './TaskCard'

interface KanbanBoardProps {
  sensors: SensorDescriptor<SensorOptions>[]
  collisionDetection: CollisionDetection
  filteredTasksByStatus: Record<TaskStatus, Task[]>
  activeId: string | null
  activeTask: Task | null
  onDragStart: (event: DragStartEvent) => void
  onDragOver: (event: DragOverEvent) => void
  onDragEnd: (event: DragEndEvent) => void
  onOpenFile: (filePath: string) => void
  onChatWithFile?: (filePath: string) => void
  onStatusChange: (task: Task, newStatus: TaskStatus) => void
  onDelete: (task: Task) => void
}

/**
 * 看板主体 - DnD 上下文和列渲染
 */
export function KanbanBoard({
  sensors,
  collisionDetection,
  filteredTasksByStatus,
  activeId,
  activeTask,
  onDragStart,
  onDragOver,
  onDragEnd,
  onOpenFile,
  onChatWithFile,
  onStatusChange,
  onDelete
}: KanbanBoardProps) {
  return (
    <BoardProvider
      value={{
        columns: taskColumns,
        statusConfig: taskStatusConfig,
        callbacks: createTaskCallbacks({
          onOpenFile,
          onStatusChange,
          onDelete
        }),
        menuActions: createTaskMenuActions({
          onOpenFile,
          onChatWithFile
        })
      }}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
      >
        <div className="flex flex-1 gap-3 overflow-x-auto p-4">
          {taskColumns.map((column) => (
            <KanbanColumn
              key={column.id}
              columnId={column.id}
              tasks={filteredTasksByStatus[column.id] || []}
              activeId={activeId}
            />
          ))}
        </div>

        <DragOverlay
          dropAnimation={{
            duration: 0.2,
            easing: 'ease-out'
          }}
        >
          {activeTask ? <TaskCardOverlay task={activeTask} /> : null}
        </DragOverlay>
      </DndContext>
    </BoardProvider>
  )
}
