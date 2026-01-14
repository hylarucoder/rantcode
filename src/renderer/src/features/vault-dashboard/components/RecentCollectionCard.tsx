/**
 * Recent Collection Card
 *
 * Displays recent collections from the Resource directory,
 * sorted by captured_at date.
 */

import { useEffect } from 'react'
import { Clock, Youtube, Rss, FileText, MessageCircle, Inbox, ExternalLink } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useRecentCollections } from '@/hooks/useRecentCollections'

interface RecentCollectionCardProps {
  refreshKey?: number
  /** 点击采集条目时的回调，传入文件路径 */
  onItemClick?: (path: string) => void
}

export function RecentCollectionCard({ refreshKey, onItemClick }: RecentCollectionCardProps) {
  const { data: collections, loading, refresh } = useRecentCollections()

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refresh()
    }
  }, [refreshKey, refresh])

  const formatRelativeTime = (dateString: string): string => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return '今天'
    if (diffDays === 1) return '昨天'
    if (diffDays < 7) return `${diffDays} 天前`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} 周前`
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} 月前`
    return `${Math.floor(diffDays / 365)} 年前`
  }

  const getSourceConfig = (source: string) => {
    switch (source) {
      case 'youtube':
        return {
          label: 'YouTube',
          icon: Youtube,
          gradient: 'from-red-500 to-red-600',
          bgColor: 'bg-red-500/10'
        }
      case 'twitter':
        return {
          label: 'Twitter',
          icon: MessageCircle,
          gradient: 'from-sky-500 to-blue-500',
          bgColor: 'bg-sky-500/10'
        }
      case 'rss':
        return {
          label: 'RSS',
          icon: Rss,
          gradient: 'from-orange-500 to-amber-500',
          bgColor: 'bg-orange-500/10'
        }
      case 'manual':
        return {
          label: '手动',
          icon: FileText,
          gradient: 'from-slate-500 to-slate-600',
          bgColor: 'bg-slate-500/10'
        }
      default:
        return {
          label: '其他',
          icon: FileText,
          gradient: 'from-gray-500 to-gray-600',
          bgColor: 'bg-gray-500/10'
        }
    }
  }

  return (
    <Card className="group relative flex flex-col overflow-hidden border-border/50 bg-gradient-to-br from-card via-card to-teal-500/5 shadow-sm transition-all duration-300 hover:shadow-md hover:shadow-teal-500/5">
      {/* Decorative gradient accent */}
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br from-teal-500/20 to-cyan-500/10 blur-2xl transition-all group-hover:scale-150" />

      <CardHeader className="relative flex flex-row items-center justify-between px-5 py-4">
        <CardTitle className="flex items-center gap-2.5 text-sm font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500/15 to-cyan-500/5">
            <Clock className="h-4 w-4 text-teal-500" />
          </div>
          最近采集
        </CardTitle>
        {collections && collections.length > 0 && (
          <Badge variant="secondary" className="bg-teal-500/10 text-xs font-medium text-teal-600">
            最近 5 条
          </Badge>
        )}
      </CardHeader>

      <CardContent className="relative flex-1 px-5 pb-5">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-border/30 bg-muted/20 p-3"
              >
                <div className="h-9 w-9 animate-pulse rounded-lg bg-muted" />
                <div className="flex-1 min-w-0">
                  <div className="h-4 w-3/4 mb-1.5 animate-pulse rounded-md bg-muted" />
                  <div className="h-3 w-1/2 animate-pulse rounded-md bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : collections && collections.length > 0 ? (
          <div className="space-y-2.5">
            {collections.map((collection) => (
              <CollectionItem
                key={collection.path}
                collection={collection}
                formatRelativeTime={formatRelativeTime}
                getSourceConfig={getSourceConfig}
                onClick={onItemClick}
              />
            ))}
          </div>
        ) : (
          <div className="flex h-32 flex-col items-center justify-center text-sm text-muted-foreground">
            <Inbox className="mb-2 h-8 w-8 opacity-30" />
            <p>暂无最近采集</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function CollectionItem({
  collection,
  formatRelativeTime,
  getSourceConfig,
  onClick
}: {
  collection: {
    path: string
    title: string
    source: string
    capturedAt: string
    type: string
  }
  formatRelativeTime: (date: string) => string
  getSourceConfig: (source: string) => {
    label: string
    icon: typeof Youtube
    gradient: string
    bgColor: string
  }
  onClick?: (path: string) => void
}) {
  const sourceConfig = getSourceConfig(collection.source)
  const SourceIcon = sourceConfig.icon

  return (
    <div
      role="button"
      tabIndex={0}
      className="group/item flex items-center gap-3 rounded-xl border border-border/30 bg-gradient-to-r from-background to-teal-500/5 p-3 transition-all duration-200 hover:border-teal-500/30 hover:shadow-sm cursor-pointer"
      onClick={() => onClick?.(collection.path)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick?.(collection.path)
        }
      }}
    >
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br shadow-sm',
          sourceConfig.gradient
        )}
      >
        <SourceIcon className="h-4 w-4 text-white" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-medium truncate">{collection.title}</h4>
          <ExternalLink className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover/item:opacity-100" />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn(
              'font-medium',
              `text-${collection.source === 'youtube' ? 'red' : collection.source === 'twitter' ? 'sky' : collection.source === 'rss' ? 'orange' : 'slate'}-500`
            )}
          >
            {sourceConfig.label}
          </span>
          <span className="text-muted-foreground/40">•</span>
          <span>{formatRelativeTime(collection.capturedAt)}</span>
        </div>
      </div>
    </div>
  )
}
