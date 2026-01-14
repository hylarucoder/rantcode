/**
 * ProjectsPanel Component
 *
 * Panel for viewing all PARA projects with status filtering and detail preview.
 */

import { useState, useEffect } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import {
  FolderKanban,
  ChevronRight,
  Loader2,
  Flame,
  Target,
  Rocket,
  Filter,
  Minus,
  Plus
} from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useProjects } from '@/hooks/useProjects'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { fetchFile } from '@/features/docs/api/fsApi'
import { updateFrontmatter } from '@/features/workspace/utils/frontmatterParser'
import { PROJECT_META_FILE } from '@shared/schemas/project'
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
    case 'P0':
      return { label: 'P0', icon: Flame, color: 'text-rose-500' }
    case 'P1':
      return { label: 'P1', icon: Target, color: 'text-amber-500' }
    case 'P2':
      return { label: 'P2', icon: null, color: 'text-slate-400' }
    default:
      return { label: priority, icon: null, color: 'text-slate-400' }
  }
}

// UI status options for Select dropdown
const statusOptions: { value: ActiveProject['status']; label: string }[] = [
  { value: 'in-progress', label: '进行中' },
  { value: 'planning', label: '计划中' },
  { value: 'review', label: '审核中' },
  { value: 'done', label: '已完成' }
]

// Priority options for Select dropdown
const priorityOptions: { value: ActiveProject['priority']; label: string; color: string }[] = [
  { value: 'P0', label: 'P0 - 紧急', color: 'text-rose-500' },
  { value: 'P1', label: 'P1 - 重要', color: 'text-amber-500' },
  { value: 'P2', label: 'P2 - 普通', color: 'text-slate-400' }
]

// Map UI status to project.md status
function mapUiStatusToFileStatus(
  uiStatus: ActiveProject['status']
): 'active' | 'paused' | 'completed' | 'archived' {
  const map: Record<ActiveProject['status'], 'active' | 'paused' | 'completed' | 'archived'> = {
    'in-progress': 'active',
    planning: 'paused',
    review: 'active', // review 仍然是活跃状态
    done: 'completed'
  }
  return map[uiStatus]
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
            <Badge
              variant="outline"
              className={cn('text-xs border shrink-0', statusConfig.className)}
            >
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

function ProjectDetail({
  project,
  onProgressChange,
  onStatusChange,
  onPriorityChange
}: {
  project: ActiveProject
  onProgressChange: (projectId: string, newProgress: number) => void
  onStatusChange: (projectId: string, newStatus: ActiveProject['status']) => void
  onPriorityChange: (projectId: string, newPriority: ActiveProject['priority']) => void
}) {
  const statusConfig = getStatusConfig(project.status)

  // 本地进度状态，用于拖拽时即时反馈
  const [localProgress, setLocalProgress] = useState(project.progress)

  // 当外部 project 变化时同步本地状态
  useEffect(() => {
    setLocalProgress(project.progress)
  }, [project.progress])

  const handleProgressChange = (delta: number) => {
    const newProgress = Math.max(0, Math.min(100, localProgress + delta))
    if (newProgress !== localProgress) {
      setLocalProgress(newProgress)
      onProgressChange(project.id, newProgress)
    }
  }

  // 拖拽时只更新本地状态
  const handleSliderChange = (value: number) => {
    setLocalProgress(value)
  }

  // 拖拽结束时保存
  const handleSliderCommit = () => {
    if (localProgress !== project.progress) {
      onProgressChange(project.id, localProgress)
    }
  }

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
          {/* Status & Priority Selects */}
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-border/50 p-4">
              <div className="text-xs text-muted-foreground mb-2">状态</div>
              <Select
                value={project.status}
                onValueChange={(v) => onStatusChange(project.id, v as ActiveProject['status'])}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'h-2 w-2 rounded-full',
                            getStatusConfig(opt.value).className.split(' ')[0]
                          )}
                        />
                        {opt.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/50 p-4">
              <div className="text-xs text-muted-foreground mb-2">优先级</div>
              <Select
                value={project.priority}
                onValueChange={(v) => onPriorityChange(project.id, v as ActiveProject['priority'])}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorityOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span className={opt.color}>{opt.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Progress display */}
          <div className="rounded-lg border border-border/50 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground">进度</span>
              <span className="text-lg font-semibold">{localProgress}%</span>
            </div>
            <Progress value={localProgress} className="h-2" />
          </div>

          {/* Progress bar with controls */}
          <div>
            <div className="text-sm font-medium mb-2">调整进度</div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => handleProgressChange(-10)}
                disabled={localProgress <= 0}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={localProgress}
                onChange={(e) => handleSliderChange(Number(e.target.value))}
                onMouseUp={handleSliderCommit}
                onTouchEnd={handleSliderCommit}
                className="flex-1 h-2 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => handleProgressChange(10)}
                disabled={localProgress >= 100}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex justify-between mt-2 text-xs text-muted-foreground">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Updated at */}
          {project.updatedAt && (
            <div className="text-sm text-muted-foreground">最后更新: {project.updatedAt}</div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

export function ProjectsPanel() {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<ProjectStatus>('all')

  const { data: allProjects = [], loading, refresh } = useProjects()

  // Filter projects based on status
  const filteredProjects =
    statusFilter === 'all' ? allProjects : allProjects.filter((p) => p.status === statusFilter)

  const selectedProject = allProjects.find((p) => p.id === selectedProjectId)

  // Auto-select first project if none selected
  useEffect(() => {
    if (!selectedProjectId && filteredProjects.length > 0) {
      setSelectedProjectId(filteredProjects[0].id)
    }
  }, [filteredProjects, selectedProjectId])

  const currentFilter = statusFilters.find((f) => f.id === statusFilter)

  // 更新项目进度
  const handleProgressChange = async (projectId: string, newProgress: number) => {
    const project = allProjects.find((p) => p.id === projectId)
    if (!project) return

    const projectMetaPath = `${project.filePath}/${PROJECT_META_FILE}`

    try {
      // 读取当前文件内容
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: projectMetaPath
      })

      // 更新 progress 字段
      const newContent = updateFrontmatter(content, 'progress', String(newProgress))

      // 写回文件
      await (
        orpc.fs.write as {
          call: (opts: { base: string; path: string; content: string }) => Promise<{ ok: boolean }>
        }
      ).call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: projectMetaPath,
        content: newContent
      })

      toast.success(`进度已更新为 ${newProgress}%`)
      refresh()
    } catch (error) {
      console.error('Failed to update progress:', error)
      toast.error('更新进度失败')
    }
  }

  // 更新项目状态
  const handleStatusChange = async (projectId: string, newStatus: ActiveProject['status']) => {
    const project = allProjects.find((p) => p.id === projectId)
    if (!project) return

    const projectMetaPath = `${project.filePath}/${PROJECT_META_FILE}`
    const fileStatus = mapUiStatusToFileStatus(newStatus)

    try {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: projectMetaPath
      })

      const newContent = updateFrontmatter(content, 'status', fileStatus)

      await (
        orpc.fs.write as {
          call: (opts: { base: string; path: string; content: string }) => Promise<{ ok: boolean }>
        }
      ).call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: projectMetaPath,
        content: newContent
      })

      toast.success('状态已更新')
      refresh()
    } catch (error) {
      console.error('Failed to update status:', error)
      toast.error('更新状态失败')
    }
  }

  // 更新项目优先级
  const handlePriorityChange = async (
    projectId: string,
    newPriority: ActiveProject['priority']
  ) => {
    const project = allProjects.find((p) => p.id === projectId)
    if (!project) return

    const projectMetaPath = `${project.filePath}/${PROJECT_META_FILE}`

    try {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: projectMetaPath
      })

      const newContent = updateFrontmatter(content, 'priority', newPriority)

      await (
        orpc.fs.write as {
          call: (opts: { base: string; path: string; content: string }) => Promise<{ ok: boolean }>
        }
      ).call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: projectMetaPath,
        content: newContent
      })

      toast.success('优先级已更新')
      refresh()
    } catch (error) {
      console.error('Failed to update priority:', error)
      toast.error('更新优先级失败')
    }
  }

  return (
    <Group
      orientation="horizontal"
      className="h-full bg-gradient-to-br from-background via-background to-muted/20"
    >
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

      <Separator className="w-px bg-border/70 hover:bg-primary/50 data-[separator-active]:bg-primary" />

      {/* Right: Project detail */}
      <Panel defaultSize={70} minSize={40}>
        {selectedProject ? (
          <ProjectDetail
            project={selectedProject}
            onProgressChange={handleProgressChange}
            onStatusChange={handleStatusChange}
            onPriorityChange={handlePriorityChange}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <FolderKanban className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">选择一个项目查看详情</p>
          </div>
        )}
      </Panel>
    </Group>
  )
}
