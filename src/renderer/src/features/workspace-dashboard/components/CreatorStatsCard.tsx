/**
 * Creator Stats Card
 *
 * Displays creator statistics: weekly published, in-progress projects,
 * pending materials, and topic pool size.
 */

import { useEffect } from 'react'
import { BarChart3, CheckCircle, Clock, Inbox, Lightbulb, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { useCreatorStats } from '@/features/workspace-dashboard/hooks/useCreatorStats'

interface CreatorStatsCardProps {
  vaultId: string
  refreshKey?: number
}

export function CreatorStatsCard({ vaultId: projectId, refreshKey }: CreatorStatsCardProps) {
  const { data: stats, loading, refresh } = useCreatorStats(projectId)

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refresh()
    }
  }, [refreshKey, refresh])

  return (
    <Card className="group relative overflow-hidden border-border/50 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm transition-all duration-300 hover:shadow-md hover:shadow-primary/5">
      {/* Decorative gradient accent */}
      <div className="absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full bg-gradient-to-br from-primary/20 to-accent/10 blur-2xl transition-all group-hover:scale-150" />

      <CardHeader className="relative flex flex-row items-center justify-between px-5 py-4">
        <CardTitle className="flex items-center gap-2.5 text-sm font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-primary/5">
            <BarChart3 className="h-4 w-4 text-primary" />
          </div>
          创作统计
        </CardTitle>
        <div className="flex items-center gap-1.5 text-xs text-emerald-600">
          <TrendingUp className="h-3.5 w-3.5" />
          <span className="font-medium">本周进展</span>
        </div>
      </CardHeader>

      <CardContent className="relative px-5 pb-5">
        {loading ? (
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-border/30 bg-muted/30 p-3"
              >
                <div className="h-10 w-10 animate-pulse rounded-lg bg-muted" />
                <div className="flex-1">
                  <div className="mb-1.5 h-6 w-10 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-14 animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : stats ? (
          <div className="grid grid-cols-2 gap-3">
            <StatItem
              icon={CheckCircle}
              label="本周发布"
              value={stats.publishedThisWeek}
              gradient="from-emerald-500 to-teal-500"
              bgGradient="from-emerald-500/10 to-teal-500/5"
            />
            <StatItem
              icon={Clock}
              label="进行中"
              value={stats.inProgress}
              gradient="from-blue-500 to-indigo-500"
              bgGradient="from-blue-500/10 to-indigo-500/5"
            />
            <StatItem
              icon={Inbox}
              label="待处理素材"
              value={stats.pendingMaterials}
              gradient="from-amber-500 to-orange-500"
              bgGradient="from-amber-500/10 to-orange-500/5"
            />
            <StatItem
              icon={Lightbulb}
              label="选题池"
              value={stats.topicPoolSize}
              gradient="from-violet-500 to-purple-500"
              bgGradient="from-violet-500/10 to-purple-500/5"
            />
          </div>
        ) : (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            <div className="text-center">
              <BarChart3 className="mx-auto mb-2 h-8 w-8 opacity-30" />
              <p>暂无统计数据</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function StatItem({
  icon: Icon,
  label,
  value,
  gradient,
  bgGradient
}: {
  icon: typeof CheckCircle
  label: string
  value: number
  gradient: string
  bgGradient: string
}) {
  return (
    <div
      className={cn(
        'group/item flex items-center gap-3 rounded-xl border border-border/30 bg-gradient-to-br p-3 transition-all duration-200 hover:border-border/50 hover:shadow-sm',
        bgGradient
      )}
    >
      <div
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br shadow-sm transition-transform duration-200 group-hover/item:scale-105',
          gradient
        )}
      >
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div className="flex flex-col">
        <span className="text-2xl font-bold tracking-tight">{value}</span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
    </div>
  )
}
