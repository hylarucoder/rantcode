/**
 * Card Dropdown Menu - 通用卡片下拉菜单
 *
 * 从 BoardContext 读取配置，渲染状态切换和自定义动作。
 */

import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import type { BoardItem } from './types'
import { useBoardContext } from './BoardContext'

interface CardDropdownMenuProps<T extends BoardItem> {
  item: T
}

/**
 * 通用卡片下拉菜单
 *
 * 自动渲染：
 * 1. 自定义动作（menuActions）
 * 2. 状态切换菜单项
 * 3. 删除选项（如果提供）
 */
export function CardDropdownMenu<T extends BoardItem>({ item }: CardDropdownMenuProps<T>) {
  const ctx = useBoardContext<T, T['status']>()
  if (!ctx) return null

  const { columns, statusConfig, callbacks, menuActions } = ctx

  // 过滤可见的自定义动作
  const visibleActions = menuActions?.filter((action) => action.show?.(item) !== false) ?? []

  // 可切换的状态（排除当前状态）
  const availableStatuses = columns.filter((c) => c.id !== item.status)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {/* 自定义动作 */}
        {visibleActions.map((action) => (
          <DropdownMenuItem
            key={action.id}
            onClick={() => action.onClick(item)}
            className={action.destructive ? 'text-destructive focus:text-destructive' : undefined}
          >
            {action.icon && <action.icon className="mr-2 h-3.5 w-3.5" />}
            {action.label}
          </DropdownMenuItem>
        ))}

        {visibleActions.length > 0 && <DropdownMenuSeparator />}

        {/* 状态切换 */}
        {availableStatuses.map((col) => (
          <DropdownMenuItem
            key={col.id}
            onClick={() => callbacks.onStatusChange(item, col.id)}
            disabled={!statusConfig.canTransition(item.status, col.id)}
          >
            <span className={cn('mr-2 h-2 w-2 rounded-full', col.color)} />
            {col.label}
          </DropdownMenuItem>
        ))}

        {/* 删除 */}
        {callbacks.onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => callbacks.onDelete?.(item)}
              className="text-destructive focus:text-destructive"
            >
              删除
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
