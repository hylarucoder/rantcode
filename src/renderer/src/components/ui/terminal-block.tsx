import * as React from 'react'
import { Copy, Check, Terminal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'

export interface TerminalBlockProps extends React.ComponentPropsWithoutRef<'div'> {
    /** 终端输出内容 */
    content: string
    /** 可选的命令行（显示在输出上方，带 $ 提示符） */
    command?: string
    /** 是否显示复制按钮，默认 true */
    showCopy?: boolean
    /** 是否显示终端图标，默认 false */
    showIcon?: boolean
    /** 最大高度，超出滚动 */
    maxHeight?: string | number
}

/**
 * 终端输出展示组件
 *
 * 用于在对话或文档中展示终端命令和输出，
 * 提供深色背景 + 等宽字体的终端风格渲染。
 */
export const TerminalBlock = React.forwardRef<HTMLDivElement, TerminalBlockProps>(
    (
        {
            content,
            command,
            showCopy = true,
            showIcon = false,
            maxHeight,
            className,
            ...props
        },
        ref
    ) => {
        const { copied, copy } = useCopyToClipboard()
        const textToCopy = command ? `$ ${command}\n${content}` : content

        return (
            <div
                ref={ref}
                className={cn(
                    'group relative rounded-lg border border-border/50',
                    'bg-zinc-900 dark:bg-zinc-950',
                    'text-zinc-100 dark:text-zinc-200',
                    className
                )}
                {...props}
            >
                {/* Header: 图标 + 复制按钮 */}
                {(showIcon || showCopy) && (
                    <div className="flex items-center justify-between px-3 py-1.5 border-b border-zinc-800">
                        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                            {showIcon && <Terminal className="size-3.5" />}
                            {showIcon && <span>Terminal</span>}
                        </div>
                        {showCopy && (
                            <button
                                type="button"
                                onClick={() => void copy(textToCopy)}
                                className={cn(
                                    'p-1 rounded transition-all',
                                    'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800',
                                    'opacity-0 group-hover:opacity-100'
                                )}
                                title="复制"
                            >
                                {copied ? (
                                    <Check className="size-3.5 text-green-500" />
                                ) : (
                                    <Copy className="size-3.5" />
                                )}
                            </button>
                        )}
                    </div>
                )}

                {/* Content */}
                <div
                    className={cn('overflow-auto', !showIcon && !showCopy && 'pt-3')}
                    style={{ maxHeight: maxHeight ?? undefined }}
                >
                    <pre className="px-3 pb-3 text-[13px] leading-relaxed font-mono whitespace-pre-wrap break-all">
                        {/* 命令行 */}
                        {command && (
                            <div className="text-green-400 mb-1">
                                <span className="text-zinc-500 select-none">$ </span>
                                {command}
                            </div>
                        )}
                        {/* 输出 */}
                        <code className="text-zinc-300">{content}</code>
                    </pre>
                </div>
            </div>
        )
    }
)

TerminalBlock.displayName = 'TerminalBlock'
