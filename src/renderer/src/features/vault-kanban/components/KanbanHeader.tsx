import type { TFunction } from 'i18next'
import { RefreshCw } from 'lucide-react'

import type { TaskPriority, TaskStatus } from '@shared/schemas/task'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { NewTaskDialog } from './NewTaskDialog'

interface KanbanHeaderProps {
    t: TFunction
    filteredCount: number
    totalCount: number
    loading: boolean
    newTaskDialogOpen: boolean
    onNewTaskDialogOpenChange: (open: boolean) => void
    onCreateTask: (params: { prompt: string; status: TaskStatus; priority: TaskPriority; owner: string }) => void
    onRefresh: () => void
}

/**
 * 看板顶部标题栏
 */
export function KanbanHeader({
    t,
    filteredCount,
    totalCount,
    loading,
    newTaskDialogOpen,
    onNewTaskDialogOpenChange,
    onCreateTask,
    onRefresh
}: KanbanHeaderProps) {
    return (
        <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
            <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">{t('workspace.kanban.title')}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {filteredCount}/{totalCount}
                </span>
            </div>
            <div className="flex items-center gap-2">
                <NewTaskDialog
                    onCreateTask={onCreateTask}
                    t={t}
                    open={newTaskDialogOpen}
                    onOpenChange={onNewTaskDialogOpenChange}
                />
                <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                    onClick={onRefresh}
                    disabled={loading}
                >
                    <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
                    {t('common.button.refresh')}
                </Button>
            </div>
        </div>
    )
}
