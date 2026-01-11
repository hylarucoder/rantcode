/**
 * ProjectsPanel Component
 *
 * Panel for viewing all PARA projects with status filtering and detail preview.
 */

import { useState, useEffect } from 'react'
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels'
import {
    FolderKanban,
    ChevronRight,
    Loader2,
    Flame,
    Target,
    Rocket,
    Filter
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useAllProjects } from '../hooks/useAllProjects'
import type { ActiveProject } from '@/features/vault-dashboard/types/para'

type ProjectStatus = 'all' | 'in-progress' | 'planning' | 'review' | 'done'

const statusFilters: { id: ProjectStatus; label: string }[] = [
    { id: 'all', label: '全部' },
    { id: 'in-progress', label: '进行中' },
    { id: 'planning', label: '计划中' },
    { id: 'review', label: '审核中' },
    { id: 'done', label: '已完成' }
]

function getStatusConfig(status: string) {
    switch (status) {
        case 'in-progress':
            return {
                label: '进行中',
                className: 'bg-blue-500/10 text-blue-600 border-blue-500/20'
            }
        case 'planning':
            return {
                label: '计划中',
                className: 'bg-slate-500/10 text-slate-600 border-slate-500/20'
            }
        case 'review':
            return {
                label: '审核中',
                className: 'bg-violet-500/10 text-violet-600 border-violet-500/20'
            }
        case 'done':
            return {
                label: '已完成',
                className: 'bg-green-500/10 text-green-600 border-green-500/20'
            }
        default:
            return {
                label: status,
                className: 'bg-gray-500/10 text-gray-600 border-gray-500/20'
            }
    }
}

function getPriorityConfig(priority: string) {
    switch (priority) {
        case 'high':
            return { label: '高', icon: Flame, color: 'text-rose-500' }
        case 'medium':
            return { label: '中', icon: Target, color: 'text-amber-500' }
        case 'low':
            return { label: '低', icon: null, color: 'text-slate-400' }
        default:
            return { label: priority, icon: null, color: 'text-slate-400' }
    }
}

function ProjectCard({
    project,
    isSelected,
    onClick
}: {
    project: ActiveProject
    isSelected: boolean
    onClick: () => void
}) {
    const statusConfig = getStatusConfig(project.status)
    const priorityConfig = getPriorityConfig(project.priority)
    const PriorityIcon = priorityConfig.icon

    return (
        <Card
            className={cn(
                'cursor-pointer p-3 transition-all hover:bg-accent/50 overflow-hidden',
                isSelected && 'border-primary bg-accent'
            )}
            onClick={onClick}
        >
            <div className="flex items-start gap-2 overflow-hidden">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <FolderKanban className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-medium">{project.title}</h3>
                        <Badge variant="outline" className={cn('text-xs border shrink-0', statusConfig.className)}>
                            {statusConfig.label}
                        </Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        {PriorityIcon && <PriorityIcon className={cn('h-3 w-3', priorityConfig.color)} />}
                        <span className={priorityConfig.color}>优先级: {priorityConfig.label}</span>
                        <span className="text-muted-foreground/50">•</span>
                        <span>{project.progress}%</span>
                    </div>
                    <Progress value={project.progress} className="mt-2 h-1.5" />
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground" />
            </div>
        </Card>
    )
}

function ProjectDetail({ project }: { project: ActiveProject }) {
    const statusConfig = getStatusConfig(project.status)
    const priorityConfig = getPriorityConfig(project.priority)
    const PriorityIcon = priorityConfig.icon

    return (
        <div className="flex h-full flex-col">
            <div className="border-b border-border/50 px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                        <FolderKanban className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                        <h2 className="text-lg font-semibold">{project.title}</h2>
                        <p className="text-sm text-muted-foreground">{project.filePath}</p>
                    </div>
                    <Badge variant="outline" className={cn('text-sm border', statusConfig.className)}>
                        {statusConfig.label}
                    </Badge>
                </div>
            </div>

            <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                    {/* Priority & Progress */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-lg border border-border/50 p-4">
                            <div className="text-xs text-muted-foreground mb-1">优先级</div>
                            <div className="flex items-center gap-2">
                                {PriorityIcon && <PriorityIcon className={cn('h-4 w-4', priorityConfig.color)} />}
                                <span className={cn('font-medium', priorityConfig.color)}>{priorityConfig.label}</span>
                            </div>
                        </div>
                        <div className="rounded-lg border border-border/50 p-4">
                            <div className="text-xs text-muted-foreground mb-1">进度</div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-semibold">{project.progress}%</span>
                            </div>
                        </div>
                    </div>

                    {/* Progress bar */}
                    <div>
                        <div className="text-sm font-medium mb-2">完成进度</div>
                        <Progress value={project.progress} className="h-2" />
                    </div>

                    {/* Updated at */}
                    {project.updatedAt && (
                        <div className="text-sm text-muted-foreground">
                            最后更新: {project.updatedAt}
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    )
}

export function ProjectsPanel() {
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
    const [statusFilter, setStatusFilter] = useState<ProjectStatus>('all')

    const { data: allProjects = [], loading } = useAllProjects()

    // Filter projects based on status
    const filteredProjects = statusFilter === 'all'
        ? allProjects
        : allProjects.filter((p) => p.status === statusFilter)

    const selectedProject = allProjects.find((p) => p.id === selectedProjectId)

    // Auto-select first project if none selected
    useEffect(() => {
        if (!selectedProjectId && filteredProjects.length > 0) {
            setSelectedProjectId(filteredProjects[0].id)
        }
    }, [filteredProjects, selectedProjectId])

    const currentFilter = statusFilters.find((f) => f.id === statusFilter)

    return (
        <PanelGroup direction="horizontal" className="h-full bg-gradient-to-br from-background via-background to-muted/20">
            {/* Left: Projects list */}
            <Panel defaultSize={30} minSize={20} className="flex flex-col border-r border-border/50">
                <div className="flex h-14 items-center justify-between gap-3 border-b border-border/50 px-4 bg-background/30 backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                            <FolderKanban className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-sm font-semibold">项目</h1>
                            <p className="text-xs text-muted-foreground">{filteredProjects.length} 个项目</p>
                        </div>
                    </div>

                    {/* Filter dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="h-7 gap-1.5">
                                <Filter className="h-3.5 w-3.5" />
                                {currentFilter?.label}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {statusFilters.map((filter) => (
                                <DropdownMenuItem
                                    key={filter.id}
                                    onClick={() => setStatusFilter(filter.id)}
                                    className={cn(statusFilter === filter.id && 'bg-accent')}
                                >
                                    {filter.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <ScrollArea className="flex-1 p-3">
                    {loading ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredProjects.length === 0 ? (
                        <div className="py-8 text-center text-sm text-muted-foreground">
                            <Rocket className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            暂无项目
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {filteredProjects.map((project) => (
                                <ProjectCard
                                    key={project.id}
                                    project={project}
                                    isSelected={selectedProjectId === project.id}
                                    onClick={() => setSelectedProjectId(project.id)}
                                />
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </Panel>

            <PanelResizeHandle className="w-px bg-border/70 hover:bg-primary/50 data-[resize-handle-active]:bg-primary" />

            {/* Right: Project detail */}
            <Panel defaultSize={70} minSize={40}>
                {selectedProject ? (
                    <ProjectDetail project={selectedProject} />
                ) : (
                    <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
                        <FolderKanban className="h-12 w-12 mb-4 opacity-50" />
                        <p className="text-sm">选择一个项目查看详情</p>
                    </div>
                )}
            </Panel>
        </PanelGroup>
    )
}

