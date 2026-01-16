import { useTranslation } from 'react-i18next'
import { FileText, RefreshCw } from 'lucide-react'

interface KanbanEmptyStateProps {
  loading: boolean
  taskCount: number
}

/**
 * 看板空状态和加载状态显示
 */
export function KanbanEmptyState({ loading, taskCount }: KanbanEmptyStateProps) {
  const { t } = useTranslation()
  // Loading state
  if (loading && taskCount === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center text-muted-foreground">
          <RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin" />
          <p className="text-sm">{t('workspace.kanban.loading')}</p>
        </div>
      </div>
    )
  }

  // Empty state
  if (!loading && taskCount === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center text-muted-foreground">
          <FileText className="mx-auto mb-2 h-8 w-8 opacity-50" />
          <p className="mb-1 text-sm font-medium">{t('workspace.kanban.empty')}</p>
          <p className="text-xs">{t('workspace.kanban.emptyHint')}</p>
        </div>
      </div>
    )
  }

  return null
}
