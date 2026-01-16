import { Settings, FolderOpen, GitBranch, Clock, Trash2, ExternalLink, Copy } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { useActiveVault } from '@/hooks'
import { useVaults } from '@/app/providers'

export function ProjectSettingsPanel() {
  const vault = useActiveVault()
  const { removeVault } = useVaults()

  const handleCopyPath = () => {
    void navigator.clipboard.writeText(vault.repoPath)
    toast.success('路径已复制到剪贴板')
  }

  const handleOpenInFinder = () => {
    const bridge = (
      window as unknown as {
        orpc?: (path: string[], input: unknown) => Promise<unknown>
      }
    ).orpc
    void bridge?.(['app', 'openPath'], vault.repoPath)
  }

  const handleRemoveVault = async () => {
    const ok = window.confirm(
      `确定要从列表中移除 ${vault.name || vault.repoPath} 吗？文件仍保留在磁盘上。`
    )
    if (!ok) return
    await removeVault(vault.id)
  }

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col gap-6 p-6">
      {/* Header with gradient accent */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6">
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 shadow-sm">
            <Settings className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">项目设置</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">管理项目配置和信息</p>
          </div>
        </div>
      </div>

      {/* Basic Info Card */}
      <Card className="group overflow-hidden border-border/50 bg-gradient-to-br from-background to-muted/20 shadow-sm transition-all hover:shadow-md">
        <div className="border-b border-border/30 bg-muted/30 px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            基本信息
          </h2>
        </div>
        <div className="divide-y divide-border/30 p-0">
          {/* Project Name */}
          <div className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/30">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
              <FolderOpen className="h-5 w-5 text-blue-500" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                项目名称
              </div>
              <div className="mt-1 text-sm font-medium">{vault.name || '未命名项目'}</div>
            </div>
          </div>

          {/* Repo Path */}
          <div className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/30">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
              <GitBranch className="h-5 w-5 text-emerald-500" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                仓库路径
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="truncate font-mono text-sm text-foreground/80">
                  {vault.repoPath}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={handleCopyPath}
                title="复制路径"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={handleOpenInFinder}
                title="在 Finder 中打开"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Created At */}
          {vault.createdAt && (
            <div className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/30">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-500/10">
                <Clock className="h-5 w-5 text-violet-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  创建时间
                </div>
                <div className="mt-1 text-sm font-medium">
                  {new Date(vault.createdAt).toLocaleString('zh-CN', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Danger Zone Card */}
      <Card className="overflow-hidden border-destructive/20 bg-gradient-to-br from-destructive/5 to-transparent shadow-sm">
        <div className="border-b border-destructive/20 bg-destructive/10 px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-medium text-destructive">
            <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
            危险操作
          </h2>
        </div>
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-medium">从列表中移除项目</div>
            <p className="mt-1 text-xs text-muted-foreground">
              移除后文件仍保留在磁盘上，不会删除任何文件。
            </p>
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="shrink-0 gap-2 shadow-sm"
            onClick={() => void handleRemoveVault()}
          >
            <Trash2 className="h-4 w-4" />
            移除项目
          </Button>
        </div>
      </Card>
    </div>
  )
}
