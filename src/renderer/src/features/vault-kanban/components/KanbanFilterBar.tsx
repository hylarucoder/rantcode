import { Search, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@/components/ui/select'
import type { TaskPriority } from '@shared/schemas/task'

interface KanbanFilterBarProps {
    searchQuery: string
    priorityFilter: TaskPriority | 'all'
    hasActiveFilters: boolean
    onSearchChange: (query: string) => void
    onPriorityChange: (priority: TaskPriority | 'all') => void
    onClearFilters: () => void
}

/**
 * 看板筛选和搜索栏
 */
export function KanbanFilterBar({
    searchQuery,
    priorityFilter,
    hasActiveFilters,
    onSearchChange,
    onPriorityChange,
    onClearFilters
}: KanbanFilterBarProps) {
    return (
        <div className="flex items-center gap-3 border-b border-border/50 px-4 py-2">
            <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                    type="text"
                    placeholder="搜索任务..."
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    className="h-8 w-48"
                />
            </div>

            <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={priorityFilter} onValueChange={(v) => onPriorityChange(v as TaskPriority | 'all')}>
                    <SelectTrigger className="w-32 h-8">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">全部优先级</SelectItem>
                        <SelectItem value="P0">P0</SelectItem>
                        <SelectItem value="P1">P1</SelectItem>
                        <SelectItem value="P2">P2</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {hasActiveFilters && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClearFilters}
                    className="ml-auto text-xs"
                >
                    清除筛选
                </Button>
            )}
        </div>
    )
}
