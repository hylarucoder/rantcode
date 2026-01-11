import { DndContext, DragOverlay, type CollisionDetection, type DragStartEvent, type DragEndEvent, type DragOverEvent } from '@dnd-kit/core'
import type { SensorDescriptor, SensorOptions } from '@dnd-kit/core'
import type { TFunction } from 'i18next'
import type { Task, TaskStatus } from '@shared/schemas/task'
import { KanbanProvider } from './KanbanContext'
import { KanbanColumn } from './KanbanColumn'
import { TaskCardOverlay } from './TaskCard'
import { TASK_COLUMNS } from './constants'

interface KanbanBoardProps {
    t: TFunction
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
    t,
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
        <KanbanProvider
            value={{
                onOpenFile,
                onChatWithFile,
                onStatusChange: (task, newStatus) => onStatusChange(task, newStatus),
                onDelete: (task) => onDelete(task)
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
                    {TASK_COLUMNS.map((column) => (
                        <KanbanColumn
                            key={column.id}
                            columnId={column.id}
                            tasks={filteredTasksByStatus[column.id] || []}
                            activeId={activeId}
                            t={t}
                        />
                    ))}
                </div>

                <DragOverlay
                    dropAnimation={{
                        duration: 0.2,
                        easing: 'ease-out'
                    }}
                >
                    {activeTask ? <TaskCardOverlay task={activeTask} t={t} /> : null}
                </DragOverlay>
            </DndContext>
        </KanbanProvider>
    )
}
