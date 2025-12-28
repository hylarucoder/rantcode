/**
 * Topic Suggest Card
 *
 * AI-powered topic suggestions based on PARA content.
 * Clicking generate opens QuickAssistant with a pre-filled prompt.
 */

import { Lightbulb, Sparkles, Plus, Wand2, Star } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useTopicSuggestions } from '@/features/workspace-dashboard/hooks/useTopicSuggestions'

interface TopicSuggestCardProps {
  vaultId: string
  refreshKey?: number
}

export function TopicSuggestCard({ vaultId: projectId }: TopicSuggestCardProps) {
  const { data: suggestions, loading, error, treeQueryLoading, treeQueryError, generateSuggestions } = useTopicSuggestions(projectId)

  const getDifficultyConfig = (difficulty?: string) => {
    switch (difficulty) {
      case 'low':
        return {
          label: '简单',
          className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
        }
      case 'medium':
        return {
          label: '中等',
          className: 'bg-amber-500/10 text-amber-600 border-amber-500/20'
        }
      case 'high':
        return {
          label: '复杂',
          className: 'bg-rose-500/10 text-rose-600 border-rose-500/20'
        }
      default:
        return {
          label: '未知',
          className: 'bg-slate-500/10 text-slate-600 border-slate-500/20'
        }
    }
  }

  return (
    <Card className="group relative flex flex-col overflow-hidden border-border/50 bg-gradient-to-br from-card via-card to-violet-500/5 shadow-sm transition-all duration-300 hover:shadow-md hover:shadow-violet-500/5">
      {/* Decorative gradient accent */}
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/10 blur-2xl transition-all group-hover:scale-150" />
      <div className="absolute -left-10 bottom-0 h-20 w-20 rounded-full bg-gradient-to-tr from-pink-500/10 to-transparent blur-2xl" />

      <CardHeader className="relative flex flex-row items-center justify-between px-5 py-4">
        <CardTitle className="flex items-center gap-2.5 text-sm font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/15 to-purple-500/5">
            <Sparkles className="h-4 w-4 text-violet-500" />
          </div>
          选题推荐
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 border-violet-500/20 bg-violet-500/5 text-xs text-violet-600 hover:bg-violet-500/10 hover:text-violet-700"
          onClick={() => void generateSuggestions()}
          disabled={loading}
        >
          {loading ? (
            <Wand2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          生成推荐
        </Button>
      </CardHeader>

      <CardContent className="relative flex-1 px-5 pb-5">
        {loading ? (
          <div className="flex h-32 flex-col items-center justify-center">
            <div className="relative">
              <div className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
              <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-500">
                <Wand2 className="h-5 w-5 text-white animate-pulse" />
              </div>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">正在生成选题推荐...</p>
          </div>
        ) : error ? (
          <div className="flex h-32 items-center justify-center text-sm text-rose-500">{error}</div>
        ) : suggestions && suggestions.length > 0 ? (
          <div className="space-y-3">
            {suggestions.map((suggestion, index) => (
              <TopicItem
                key={index}
                suggestion={suggestion}
                getDifficultyConfig={getDifficultyConfig}
                index={index}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            treeQueryLoading={treeQueryLoading}
            treeQueryError={treeQueryError}
            onGenerate={() => void generateSuggestions()}
          />
        )}
      </CardContent>
    </Card>
  )
}

function TopicItem({
  suggestion,
  getDifficultyConfig,
  index
}: {
  suggestion: {
    title: string
    description: string
    sourcePaths: string[]
    confidence: number
    tags: string[]
    estimatedDifficulty?: string
  }
  getDifficultyConfig: (difficulty?: string) => { label: string; className: string }
  index: number
}) {
  const difficultyConfig = getDifficultyConfig(suggestion.estimatedDifficulty)

  return (
    <div className="group/item rounded-xl border border-border/30 bg-gradient-to-r from-background to-violet-500/5 p-4 transition-all duration-200 hover:border-violet-500/30 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-violet-500/10 text-xs font-medium text-violet-600">
            {index + 1}
          </span>
          <h4 className="text-sm font-semibold">{suggestion.title}</h4>
        </div>
        <Badge variant="outline" className={cn('text-xs border', difficultyConfig.className)}>
          {difficultyConfig.label}
        </Badge>
      </div>

      <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{suggestion.description}</p>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 flex-wrap">
          {suggestion.tags.slice(0, 3).map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="bg-muted/50 text-xs font-normal hover:bg-muted"
            >
              {tag}
            </Badge>
          ))}
        </div>
        {suggestion.confidence > 0 && (
          <div className="flex items-center gap-1 text-xs text-amber-600">
            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
            <span>{Math.round(suggestion.confidence * 100)}%</span>
          </div>
        )}
      </div>
    </div>
  )
}

function EmptyState({
  treeQueryLoading,
  treeQueryError,
  onGenerate
}: {
  treeQueryLoading?: boolean
  treeQueryError?: unknown
  onGenerate: () => void
}) {
  return (
    <div className="flex h-32 flex-col items-center justify-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/10 to-purple-500/5">
        <Lightbulb className="h-7 w-7 text-violet-500/60" />
      </div>
      {treeQueryLoading ? (
        <p className="mb-3 text-sm text-muted-foreground">正在加载项目文件...</p>
      ) : treeQueryError ? (
        <div className="text-center">
          <p className="mb-2 text-sm text-rose-500">加载项目文件失败</p>
          <p className="text-xs text-muted-foreground">{treeQueryError instanceof Error ? treeQueryError.message : '未知错误'}</p>
        </div>
      ) : (
        <p className="mb-3 text-sm text-muted-foreground">AI 帮你从素材中推荐选题</p>
      )}
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 border-violet-500/20 bg-violet-500/5 text-violet-600 hover:bg-violet-500/10"
        onClick={onGenerate}
        disabled={treeQueryLoading || !!treeQueryError}
      >
        <Sparkles className="h-3.5 w-3.5" />
        开始生成
      </Button>
    </div>
  )
}
