import { useEffect, useRef } from 'react'

import { FolderOpen, GripVertical, MessageSquare, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'

import { useVaults, VaultProvider } from '@/app/providers'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { QuickAssistantContent } from './components/QuickAssistantContent'
import { useQuickAssistantStore } from './state/assistantStore'

const MIN_PANEL_WIDTH = 320
const MAX_PANEL_WIDTH = 800

interface DragState {
  isDragging: boolean
  startX: number
  startWidth: number
}

/**
 * QuickAssistantPanel - 全局对话面板（挤压式）
 *
 * 从右侧挤压主内容区域的对话面板
 * 支持选择项目、管理会话、发送消息、拖拽调整宽度
 */
export function QuickAssistantPanel() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    isOpen,
    close,
    selectedProjectId,
    setSelectedProjectId,
    panelWidth,
    setPanelWidth,
    referenceFilePath,
    clearReferenceFilePath,
    initialPrompt,
    clearInitialPrompt
  } = useQuickAssistantStore()
  const { vaults: projects } = useVaults()

  const panelRef = useRef<HTMLDivElement>(null)
  const dragStateRef = useRef<DragState>({
    isDragging: false,
    startX: 0,
    startWidth: panelWidth
  })

  function handleMouseDown(e: React.MouseEvent): void {
    e.preventDefault()
    dragStateRef.current = {
      isDragging: true,
      startX: e.clientX,
      startWidth: panelWidth
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  useEffect(() => {
    function handleMouseMove(e: MouseEvent): void {
      if (!dragStateRef.current.isDragging) return
      const delta = dragStateRef.current.startX - e.clientX
      const newWidth = Math.max(
        MIN_PANEL_WIDTH,
        Math.min(MAX_PANEL_WIDTH, dragStateRef.current.startWidth + delta)
      )
      setPanelWidth(newWidth)
    }

    function handleMouseUp(): void {
      if (dragStateRef.current.isDragging) {
        dragStateRef.current.isDragging = false
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [setPanelWidth])

  // 当前选中的项目
  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? null

  // 如果没有选中项目但有项目列表，自动选择第一个
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id)
    }
  }, [selectedProjectId, projects, setSelectedProjectId])

  if (!isOpen) return null

  // 拖拽手柄组件
  const dragHandle = (
    <div
      className="absolute left-0 top-0 z-10 flex h-full w-1 cursor-col-resize items-center justify-center hover:bg-primary/20 active:bg-primary/30"
      onMouseDown={handleMouseDown}
    >
      <GripVertical className="h-4 w-4 text-muted-foreground/30" />
    </div>
  )

  // 如果没有项目，显示空状态
  if (!selectedProject) {
    return (
      <div
        ref={panelRef}
        style={{ width: panelWidth }}
        className={cn(
          'relative flex h-full flex-col border-l bg-background',
          'animate-in slide-in-from-right-full duration-300'
        )}
      >
        {dragHandle}
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">{t('globalChat.title', '对话')}</span>
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={close}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center px-4">
          <FolderOpen className="h-12 w-12 text-muted-foreground/50" />
          <div className="space-y-1">
            <p className="text-sm font-medium">{t('globalChat.noProject', '没有可用的项目')}</p>
            <p className="text-xs text-muted-foreground">
              {t('globalChat.addProjectHint', '请先添加一个项目')}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void navigate('/')}>
            {t('globalChat.goToProjects', '前往项目列表')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={panelRef}
      style={{ width: panelWidth }}
      className={cn(
        'relative flex h-full shrink-0 flex-col border-l bg-background',
        'animate-in slide-in-from-right-full duration-300'
      )}
    >
      <div
        className="absolute left-0 top-0 z-10 flex h-full w-1 cursor-col-resize items-center justify-center hover:bg-primary/20 active:bg-primary/30"
        onMouseDown={handleMouseDown}
      >
        <GripVertical className="h-4 w-4 text-muted-foreground/30 opacity-0 hover:opacity-100" />
      </div>
      <VaultProvider key={selectedProject.id} vaultId={selectedProject.id}>
        <QuickAssistantContent
          project={selectedProject}
          onClose={close}
          referenceFilePath={referenceFilePath}
          onReferenceConsumed={clearReferenceFilePath}
          initialPrompt={initialPrompt}
          onInitialPromptConsumed={clearInitialPrompt}
        />
      </VaultProvider>
    </div>
  )
}

export default QuickAssistantPanel
