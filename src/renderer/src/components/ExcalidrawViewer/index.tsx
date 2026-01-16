/**
 * Excalidraw 查看器/编辑器组件
 *
 * 支持 Obsidian Excalidraw 插件的 .excalidraw.md 格式
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Excalidraw } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { parseExcalidrawMd, serializeExcalidrawMd } from './parser'
import type { ExcalidrawViewerProps, ParsedExcalidraw } from './types'
import { cn } from '@/lib/utils'

// Debounce 延迟（毫秒）
const SAVE_DEBOUNCE_MS = 500

/**
 * Excalidraw 查看器/编辑器
 *
 * 支持只读预览和编辑模式，自动保存变更
 */
export function ExcalidrawViewer({
  data,
  editable = false,
  onContentChange,
  onDirtyChange,
  className
}: ExcalidrawViewerProps) {
  // 解析数据
  const parsed = useMemo(() => parseExcalidrawMd(data), [data])

  // 用于强制重新挂载 Excalidraw 组件的 key
  // 当 data 变化时，生成新的 key 来重新渲染
  const [instanceKey, setInstanceKey] = useState(0)

  // 跟踪修改状态
  const [isDirty, setIsDirty] = useState(false)
  const initialDataRef = useRef(data)
  const parsedRef = useRef<ParsedExcalidraw | null>(parsed)

  // 保存防抖定时器
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 更新 parsedRef
  useEffect(() => {
    parsedRef.current = parsed
  }, [parsed])

  // 当外部 data 变化时重置状态并强制重新挂载
  useEffect(() => {
    if (data !== initialDataRef.current) {
      initialDataRef.current = data
      setIsDirty(false)
      // 强制重新挂载 Excalidraw 组件
      setInstanceKey((k) => k + 1)
    }
  }, [data])

  // 通知 dirty 状态变化
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  // 清理定时器
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  // 处理内容变更
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleChange = useCallback(
    (elements: readonly unknown[], appState: unknown, files: unknown) => {
      if (!editable || !parsedRef.current) return

      // 标记为脏
      if (!isDirty) {
        setIsDirty(true)
      }

      // 清除之前的定时器
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }

      // 延迟保存
      saveTimeoutRef.current = setTimeout(() => {
        if (!parsedRef.current) return

        const serialized = serializeExcalidrawMd(
          parsedRef.current,
          elements as Parameters<typeof serializeExcalidrawMd>[1],
          appState as Parameters<typeof serializeExcalidrawMd>[2],
          files as Parameters<typeof serializeExcalidrawMd>[3]
        )
        onContentChange?.(serialized)
      }, SAVE_DEBOUNCE_MS)
    },
    [editable, isDirty, onContentChange]
  )

  // 解析失败显示错误
  if (!parsed) {
    return (
      <div
        className={cn(
          'flex h-full w-full items-center justify-center text-sm text-muted-foreground',
          className
        )}
      >
        无法解析 Excalidraw 内容
      </div>
    )
  }

  // 准备初始数据 - 使用 any 绕过严格类型检查
  // 因为我们的简化类型和 excalidraw 内部类型不完全匹配
  /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment */
  const initialData: any = {
    elements: parsed.elements,
    appState: {
      ...parsed.appState,
      // 确保主题跟随应用
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light'
    },
    files: parsed.files
  }

  return (
    <div className={cn('h-full w-full', className)}>
      <Excalidraw
        key={instanceKey}
        initialData={initialData}
        onChange={handleChange}
        viewModeEnabled={!editable}
        // UI 配置
        UIOptions={{
          canvasActions: {
            // 编辑模式下启用所有操作
            changeViewBackgroundColor: editable,
            clearCanvas: editable,
            export: false, // 禁用导出（使用应用自己的导出）
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: false // 使用应用主题
          }
        }}
      />
    </div>
  )
}

export default ExcalidrawViewer
