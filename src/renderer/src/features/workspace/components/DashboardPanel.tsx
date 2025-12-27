/**
 * Dashboard Panel
 *
 * Creator-centric dashboard with PARA workspace insights.
 * Displays topic suggestions, creator stats, recent collections, and active projects.
 */

import { useState } from 'react'
import { RefreshCw, Sparkles, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { CreatorStatsCard } from './dashboard/CreatorStatsCard'
import { ActiveProjectsCard } from './dashboard/ActiveProjectsCard'
import { RecentCollectionCard } from './dashboard/RecentCollectionCard'
import { TopicSuggestCard } from './dashboard/TopicSuggestCard'

interface DashboardPanelProps {
  projectId: string
  /** 点击采集条目时在侧边栏打开文档 */
  onOpenInDocs?: (path: string) => void
}

export function DashboardPanel({ projectId, onOpenInDocs }: DashboardPanelProps) {
  const [refreshKey, setRefreshKey] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = () => {
    setIsRefreshing(true)
    setRefreshKey((prev) => prev + 1)
    setTimeout(() => setIsRefreshing(false), 800)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-br from-background via-background to-accent/20">
      {/* Header with gradient accent */}
      <div className="relative overflow-hidden border-b border-border/40 bg-gradient-to-r from-primary/5 via-transparent to-accent/5">
        {/* Decorative background elements */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute -left-10 -top-10 h-32 w-32 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -right-10 -bottom-10 h-32 w-32 rounded-full bg-accent/20 blur-3xl" />
        </div>

        <div className="relative flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            {/* Animated icon container */}
            <div className="group relative">
              <div className="absolute inset-0 animate-pulse rounded-xl bg-gradient-to-br from-primary/30 to-accent/30 blur-lg transition-all group-hover:blur-xl" />
              <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/25 transition-transform duration-300 hover:scale-105">
                <Sparkles className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
            <div>
              <h2 className="bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-lg font-bold tracking-tight">
                创作者工作台
              </h2>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Zap className="h-3.5 w-3.5 text-amber-500" />
                查看创作进度、素材和选题推荐
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className={cn(
              'gap-2 border-border/50 bg-background/50 backdrop-blur-sm transition-all hover:border-primary/50 hover:bg-primary/5',
              isRefreshing && 'pointer-events-none'
            )}
            onClick={handleRefresh}
          >
            <RefreshCw
              className={cn('h-4 w-4 transition-transform', isRefreshing && 'animate-spin')}
            />
            刷新
          </Button>
        </div>
      </div>

      {/* Dashboard Content with better spacing */}
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top Row: Stats + Active Projects */}
          <CreatorStatsCard projectId={projectId} refreshKey={refreshKey} />
          <ActiveProjectsCard projectId={projectId} refreshKey={refreshKey} />

          {/* Bottom Row: Topic Suggestions + Recent Collections */}
          <TopicSuggestCard projectId={projectId} refreshKey={refreshKey} />
          <RecentCollectionCard
            projectId={projectId}
            refreshKey={refreshKey}
            onItemClick={onOpenInDocs}
          />
        </div>
      </div>
    </div>
  )
}

/**
 * Empty state for dashboard
 */
export function DashboardEmpty({
  icon: Icon = Sparkles,
  title = '开始使用创作者工作台',
  description = '设置 PARA 目录结构来开始追踪您的创作项目'
}: {
  icon?: typeof Sparkles
  title?: string
  description?: string
}) {
  return (
    <div className="flex h-full items-center justify-center bg-gradient-to-br from-background via-background to-accent/10">
      <div className="text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20">
          <Icon className="h-10 w-10 text-primary/70" />
        </div>
        <p className="mb-2 text-base font-medium text-foreground/80">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}
