/**
 * Active Projects Card
 *
 * Displays in-progress projects with status, priority, and progress.
 */

import { useEffect } from 'react'
import { FolderKanban, MoreHorizontal, Flame, Rocket, Target, ChevronRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useActiveProjects } from '@/features/vault-dashboard/hooks/useActiveProjects'
import { useVaultUI } from '@/features/workspace/hooks/useVaultUI'

interface ActiveProjectsCardProps {
  refreshKey?: number
  onNavigateToProjects?: () => void
}

export function ActiveProjectsCard({ refreshKey }: ActiveProjectsCardProps) {
  const { data: projects, loading, refresh } = useActiveProjects()
  const { setActiveView } = useVaultUI()

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refresh()
    }
  }, [refreshKey, refresh])

  const handleNavigateToProjects = () => {
    setActiveView('projects')
  }

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'in-progress':
        return {
          label: '进行中',
          variant: 'default' as const,
          className: 'bg-blue-500/10 text-blue-600 border-blue-500/20 hover:bg-blue-500/20'
        }
      case 'planning':
        return {
          label: '计划中',
          variant: 'secondary' as const,
          className: 'bg-slate-500/10 text-slate-600 border-slate-500/20 hover:bg-slate-500/20'
        }
      case 'review':
        return {
          label: '审核中',
          variant: 'outline' as const,
          className: 'bg-violet-500/10 text-violet-600 border-violet-500/20 hover:bg-violet-500/20'
        }
      default:
        return {
          label: status,
          variant: 'secondary' as const,
          className: 'bg-gray-500/10 text-gray-600 border-gray-500/20'
        }
    }
  }

  const getPriorityConfig = (priority: string) => {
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

  return (
    <Card
      className="group relative flex flex-col overflow-hidden border-border/50 bg-gradient-to-br from-card via-card to-accent/5 shadow-sm transition-all duration-300 hover:shadow-md hover:shadow-accent/5 cursor-pointer"
      onClick={handleNavigateToProjects}
    >
      {/* Decorative gradient accent */}
      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-accent/20 to-primary/10 blur-2xl transition-all group-hover:scale-150" />

      <CardHeader
        className="relative flex flex-row items-center justify-between px-5 py-4"
      >
        <CardTitle className="flex items-center gap-2.5 text-sm font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent/15 to-accent/5">
            <FolderKanban className="h-4 w-4 text-primary" />
          </div>
          进行中项目
        </CardTitle>
        <div className="flex items-center gap-2">
          {projects && projects.length > 0 && (
            <Badge variant="secondary" className="bg-accent/10 text-xs font-medium">
              {projects.length} 个项目
            </Badge>
          )}
          <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
      </CardHeader>

      <CardContent className="relative flex-1 px-5 pb-5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-xl border border-border/30 bg-muted/20 p-4"
              >
                <div className="flex-1 min-w-0">
                  <div className="h-4 w-3/4 mb-2 animate-pulse rounded-md bg-muted" />
                  <div className="h-3 w-1/2 mb-3 animate-pulse rounded-md bg-muted" />
                  <div className="h-2 w-full animate-pulse rounded-full bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : projects && projects.length > 0 ? (
          <div className="space-y-3">
            {projects.map((project) => (
              <ProjectItem
                key={project.id}
                project={project}
                getStatusConfig={getStatusConfig}
                getPriorityConfig={getPriorityConfig}
              />
            ))}
          </div>
        ) : (
          <div className="flex h-32 flex-col items-center justify-center text-sm text-muted-foreground">
            <Rocket className="mb-2 h-8 w-8 opacity-30" />
            <p>暂无进行中的项目</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ProjectItem({
  project,
  getStatusConfig,
  getPriorityConfig
}: {
  project: {
    id: string
    title: string
    status: string
    priority: string
    progress: number
    filePath: string
  }
  getStatusConfig: (status: string) => {
    label: string
    variant: 'default' | 'secondary' | 'destructive' | 'outline'
    className: string
  }
  getPriorityConfig: (priority: string) => {
    label: string
    icon: typeof Flame | null
    color: string
  }
}) {
  const statusConfig = getStatusConfig(project.status)
  const priorityConfig = getPriorityConfig(project.priority)
  const PriorityIcon = priorityConfig.icon

  return (
    <div className="group/item flex items-start gap-3 rounded-xl border border-border/30 bg-gradient-to-r from-background to-muted/20 p-4 transition-all duration-200 hover:border-border/50 hover:shadow-sm">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <h4 className="text-sm font-semibold truncate">{project.title}</h4>
          <Badge variant="outline" className={cn('text-xs border', statusConfig.className)}>
            {statusConfig.label}
          </Badge>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
          {PriorityIcon && <PriorityIcon className={cn('h-3.5 w-3.5', priorityConfig.color)} />}
          <span className={cn(priorityConfig.color)}>优先级: {priorityConfig.label}</span>
          <span className="text-muted-foreground/50">•</span>
          <span>{project.progress}% 完成</span>
        </div>

        {/* Enhanced progress bar */}
        <div className="relative">
          <Progress value={project.progress} className="h-2 bg-muted/50" />
          {project.progress > 0 && (
            <div
              className="absolute top-0 left-0 h-2 rounded-full bg-gradient-to-r from-primary to-primary/80"
              style={{ width: `${project.progress}%` }}
            />
          )}
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 opacity-0 transition-opacity group-hover/item:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-36">
          <DropdownMenuItem className="text-sm">打开项目</DropdownMenuItem>
          <DropdownMenuItem className="text-sm">查看详情</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
