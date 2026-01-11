import { useEffect, useMemo } from 'react'

import { FolderOpen } from 'lucide-react'
import { Claude } from '@lobehub/icons'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'

import { useVaults, VaultProvider } from '@/app/providers'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'

import { QuickAssistantContent } from './components/QuickAssistantContent'
import { useQuickAssistantStore } from './state/assistantStore'

/**
 * QuickAssistantSheet - 全局对话面板
 *
 * 从右侧滑出的对话面板，可以在任何页面使用
 * 支持选择项目、管理会话、发送消息
 */
export function QuickAssistantSheet() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    isOpen,
    close,
    selectedProjectId,
    setSelectedProjectId,
    referenceFilePath,
    clearReferenceFilePath,
    initialPrompt,
    clearInitialPrompt
  } = useQuickAssistantStore()
  const { vaults: projects } = useVaults()

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  )

  // 如果没有选中项目但有项目列表，自动选择第一个
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id)
    }
  }, [selectedProjectId, projects, setSelectedProjectId])

  function handleOpenChange(open: boolean): void {
    if (!open) {
      close()
    }
  }

  // 如果没有项目，显示空状态
  if (!selectedProject) {
    return (
      <Sheet open={isOpen} onOpenChange={handleOpenChange}>
        <SheetContent
          side="right"
          className="top-10 flex h-[calc(100%-2.5rem)] w-[420px] flex-col sm:max-w-[420px]"
          showCloseButton
        >
          <SheetHeader className="border-b pb-3">
            <SheetTitle className="flex items-center gap-2">
              <Claude className="h-5 w-5" />
              {t('globalChat.title', '对话')}
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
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
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        className="top-10 flex h-[calc(100%-2.5rem)] w-[420px] flex-col p-0 sm:max-w-[420px]"
        showCloseButton={false}
      >
        <VaultProvider vaultId={selectedProject.id}>
          <QuickAssistantContent
            project={selectedProject}
            onClose={close}
            referenceFilePath={referenceFilePath}
            onReferenceConsumed={clearReferenceFilePath}
            initialPrompt={initialPrompt}
            onInitialPromptConsumed={clearInitialPrompt}
          />
        </VaultProvider>
      </SheetContent>
    </Sheet>
  )
}

export default QuickAssistantSheet
