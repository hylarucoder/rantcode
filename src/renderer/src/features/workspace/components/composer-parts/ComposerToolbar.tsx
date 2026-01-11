import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { RUNNER_UI_LIST } from '@shared/runners'
import { Send, Square, Loader2, Sparkles } from 'lucide-react'
import { Claude } from '@lobehub/icons'
import type { RunnerRunOptions } from '@shared/types/webui'

type ExecRunner = NonNullable<RunnerRunOptions['runner']>

interface ComposerToolbarProps {
    runner: ExecRunner
    onRunnerChange: (runner: ExecRunner) => void
    runnerConfigured?: boolean
    isRunning: boolean
    canSend: boolean
    onSend: () => void
    onInterrupt: () => void
    onOpenSlashMenu: () => void
}

export function ComposerToolbar({
    runner,
    onRunnerChange,
    runnerConfigured,
    isRunning,
    canSend,
    onSend,
    onInterrupt,
    onOpenSlashMenu
}: ComposerToolbarProps) {
    const { t } = useTranslation()
    const isMac = window.api.electron.process.platform === 'darwin'

    return (
        <div className="flex items-center justify-between gap-2 border-t border-border/40 px-2 py-1.5">
            {/* 左侧：Runner 选择器 + Slash 按钮 */}
            <div className="flex items-center gap-1">
                {/* Slash 命令按钮 */}
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={onOpenSlashMenu}
                    title="Skills & Commands (/)"
                >
                    <Sparkles className="h-3.5 w-3.5" />
                </Button>

                <Select value={runner} onValueChange={(v) => onRunnerChange(v as ExecRunner)}>
                    <SelectTrigger
                        size="sm"
                        className={cn(
                            'h-7 w-auto gap-1 border-0 bg-transparent px-2 text-xs shadow-none hover:bg-accent/50 focus:ring-0',
                            runnerConfigured === false ? 'text-muted-foreground/60' : 'text-muted-foreground'
                        )}
                        title={t('workspace.composer.selectRunner')}
                    >
                        <Claude
                            className={cn(
                                'h-3 w-3',
                                runnerConfigured === false ? 'text-muted-foreground/50' : 'text-primary'
                            )}
                        />
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {RUNNER_UI_LIST.map((r) => (
                            <SelectItem key={r.value} value={r.value}>
                                {r.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {/* 中间：快捷键提示 */}
            <span className="hidden text-[10px] text-muted-foreground/60 sm:block">
                {isMac ? '⌘' : 'Ctrl'}+Enter {t('workspace.composer.sendHint')}
            </span>

            {/* 右侧：发送/中断按钮 */}
            <Button
                type="button"
                size="sm"
                variant={isRunning ? 'destructive' : 'default'}
                className="group relative h-7 gap-1.5 rounded-lg px-3 text-xs overflow-hidden"
                onClick={isRunning ? onInterrupt : onSend}
                disabled={isRunning ? false : !canSend}
            >
                {isRunning ? (
                    <>
                        <span className="flex items-center gap-1.5 transition-opacity group-hover:opacity-0">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            {t('workspace.composer.sending')}
                        </span>
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 text-xs opacity-0 transition-opacity group-hover:opacity-100">
                            <Square className="h-3 w-3" />
                            {t('workspace.composer.interruptHint')}
                        </span>
                    </>
                ) : (
                    <>
                        <Send className="h-3 w-3" />
                        {t('workspace.composer.send')}
                    </>
                )}
            </Button>
        </div>
    )
}
