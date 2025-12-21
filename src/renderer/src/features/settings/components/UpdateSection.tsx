import { useEffect, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Download, RefreshCw, Rocket, CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import { SettingsCardHeader } from './SettingsCardHeader'
import { orpc } from '@/lib/orpcQuery'
import type { UpdateState } from '@shared/orpc/schemas/updater'

export function UpdateSection() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [localState, setLocalState] = useState<UpdateState | null>(null)

  // 获取更新信息
  const { data: updateInfo, isLoading } = useQuery({
    ...orpc.updater.getInfo.queryOptions({}),
    refetchOnWindowFocus: false
  })

  // 检查更新
  const checkMutation = useMutation({
    mutationFn: () => window.api.orpcCall(['updater', 'checkForUpdates'], undefined) as Promise<UpdateState>,
    onSuccess: (state) => {
      setLocalState(state)
      void queryClient.invalidateQueries({ queryKey: ['updater', 'getInfo'] })
    }
  })

  // 下载更新
  const downloadMutation = useMutation({
    mutationFn: () => window.api.orpcCall(['updater', 'downloadUpdate'], undefined) as Promise<{ ok: boolean }>,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['updater', 'getInfo'] })
    }
  })

  // 安装更新
  const installMutation = useMutation({
    mutationFn: () => window.api.orpcCall(['updater', 'quitAndInstall'], undefined) as Promise<{ ok: boolean }>
  })

  // 监听更新状态变化
  useEffect(() => {
    const unsubscribe = window.api.updater?.onStateChanged?.((state: UpdateState) => {
      setLocalState(state)
    })
    return () => {
      unsubscribe?.()
    }
  }, [])

  // 合并服务器状态和本地状态
  const currentState = localState || updateInfo?.state
  const status = currentState?.status || 'idle'
  const progress = currentState?.progress
  const newVersion = currentState?.info?.version
  const error = currentState?.error

  const handleCheck = useCallback(() => {
    checkMutation.mutate()
  }, [checkMutation])

  const handleDownload = useCallback(() => {
    downloadMutation.mutate()
  }, [downloadMutation])

  const handleInstall = useCallback(() => {
    installMutation.mutate()
  }, [installMutation])

  const renderStatus = () => {
    switch (status) {
      case 'checking':
        return (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('settings.update.checking')}</span>
          </div>
        )
      case 'available':
        return (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t('settings.update.available', { version: newVersion })}</span>
            </div>
            <Button
              size="sm"
              onClick={handleDownload}
              disabled={downloadMutation.isPending}
              className="gap-1.5"
            >
              {downloadMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {t('settings.update.download')}
            </Button>
          </div>
        )
      case 'not-available':
        return (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>{t('settings.update.upToDate')}</span>
          </div>
        )
      case 'downloading':
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{t('settings.update.downloading')}</span>
              <span className="font-medium">{progress?.toFixed(0)}%</span>
            </div>
            <Progress
              value={progress}
              className="h-2 [&>div]:bg-gradient-to-r [&>div]:from-blue-500 [&>div]:to-emerald-500 [&>div]:animate-pulse"
            />
          </div>
        )
      case 'downloaded':
        return (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t('settings.update.downloaded', { version: newVersion })}</span>
            </div>
            <Button size="sm" onClick={handleInstall} className="gap-1.5">
              <Rocket className="h-3.5 w-3.5" />
              {t('settings.update.installNow')}
            </Button>
          </div>
        )
      case 'error':
        return (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <XCircle className="h-4 w-4" />
            <span>{error || t('settings.update.error')}</span>
          </div>
        )
      default:
        return null
    }
  }

  if (isLoading) {
    return (
      <Card className="border-border/50 shadow-sm overflow-hidden">
        <SettingsCardHeader
          icon={<Download className="h-5 w-5 text-blue-500" />}
          iconClassName="bg-blue-500/10"
          title={t('settings.update.title')}
          description={t('settings.update.description')}
        />
        <CardContent className="py-4">
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-border/50 shadow-sm overflow-hidden">
      <SettingsCardHeader
        icon={<Download className="h-5 w-5 text-blue-500" />}
        iconClassName="bg-blue-500/10"
        title={t('settings.update.title')}
        description={t('settings.update.description')}
      />
      <CardContent className="py-4 space-y-4">
        {/* 版本信息 */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="text-sm font-medium">
              {t('settings.update.currentVersion')}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>v{updateInfo?.currentVersion}</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary">
                {updateInfo?.channel === 'nightly' ? 'Nightly' : 'Stable'}
              </span>
            </div>
          </div>
          {status === 'idle' || status === 'not-available' || status === 'error' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCheck}
              disabled={checkMutation.isPending}
              className="gap-1.5"
            >
              {checkMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {t('settings.update.checkNow')}
            </Button>
          ) : null}
        </div>

        {/* 状态显示 */}
        {renderStatus()}
      </CardContent>
    </Card>
  )
}

