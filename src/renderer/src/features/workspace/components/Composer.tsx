import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Textarea } from '@/components/ui/textarea'
import { FS_BASE_KEYS } from '@shared/constants'
import type { RunnerRunOptions } from '@shared/types/webui'
import { useSlashCommands, type SlashCommand } from '@/hooks/useSlashCommands'
import { useMenuState } from '@/hooks/useMenuState'
import { useFilePaths, MAX_SUGGESTIONS } from '@/hooks/useFilePaths'
import { fuzzySearch } from '@/lib/fuzzySearch'
import {
  MentionMenu,
  SlashCommandMenu,
  ActiveSkillBadge,
  ComposerToolbar
} from './composer-parts'

type ExecRunner = NonNullable<RunnerRunOptions['runner']>

export interface ComposerSendOptions {
  /** Skill content to prepend as context */
  skillContext?: string
  /** Skill name for display */
  skillName?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function findActiveMention(text: string, caret: number): { start: number; query: string } | null {
  const prefix = text.slice(0, caret)
  const at = prefix.lastIndexOf('@')
  if (at === -1) return null
  const slice = prefix.slice(at + 1)
  if (/\s/.test(slice)) return null
  if (at > 0) {
    const prev = prefix[at - 1]
    if (prev && !/\s|\(/.test(prev)) return null
  }
  return { start: at, query: slice }
}

function findActiveSlash(text: string, caret: number): { start: number; query: string } | null {
  const prefix = text.slice(0, caret)
  const slash = prefix.lastIndexOf('/')
  if (slash === -1) return null
  const slice = prefix.slice(slash + 1)
  if (/\s/.test(slice)) return null
  if (slash > 0) {
    const prev = prefix[slash - 1]
    if (prev && !/\s/.test(prev)) return null
  }
  return { start: slash, query: slice }
}

/**
 * Generic keyboard handler for menu navigation
 */
function handleMenuKeyDown<T>(
  e: React.KeyboardEvent,
  menu: ReturnType<typeof useMenuState>,
  suggestions: T[],
  onSelect: (item: T) => void
): boolean {
  if (!menu.isOpen || e.metaKey || e.ctrlKey) return false

  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      menu.navigateDown(suggestions.length - 1)
      return true
    case 'ArrowUp':
      e.preventDefault()
      menu.navigateUp()
      return true
    case 'Enter':
    case 'Tab':
      if (suggestions[menu.activeIndex]) {
        e.preventDefault()
        onSelect(suggestions[menu.activeIndex])
        return true
      }
      return false
    case 'Escape':
      e.preventDefault()
      menu.close()
      return true
    default:
      return false
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function Composer({
  value,
  onChange,
  onSend,
  isRunning,
  onInterrupt,
  runner,
  onRunnerChange,
  runnerConfigured
}: {
  value: string
  onChange: (v: string) => void
  /** Called when user sends. Receives skill context if a skill was selected. */
  onSend: (options?: ComposerSendOptions) => void
  isRunning: boolean
  onInterrupt: () => void
  /** Runner (executor) type */
  runner: ExecRunner
  onRunnerChange: (r: ExecRunner) => void
  /** Whether Runner/Agent is properly configured (for UI indicator) */
  runnerConfigured?: boolean
}) {
  const { t } = useTranslation()

  // ─────────────────────────────────────────────────────────────────────────
  // File paths for @ mention
  // ─────────────────────────────────────────────────────────────────────────
  const filePaths = useFilePaths()

  // ─────────────────────────────────────────────────────────────────────────
  // Refs
  // ─────────────────────────────────────────────────────────────────────────
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const slashMenuRef = useRef<HTMLDivElement | null>(null)

  // ─────────────────────────────────────────────────────────────────────────
  // Menu states (unified via useMenuState)
  // ─────────────────────────────────────────────────────────────────────────
  const mentionMenu = useMenuState()
  const slashMenu = useMenuState()

  const { data: slashCommands = [] } = useSlashCommands()

  const mentionSuggestions = useMemo(() => {
    if (!mentionMenu.isOpen) return []
    const q = mentionMenu.query.trim().toLowerCase()
    const source = q ? filePaths.filter((p) => p.toLowerCase().includes(q)) : filePaths
    return source.slice(0, MAX_SUGGESTIONS)
  }, [mentionMenu.isOpen, mentionMenu.query, filePaths])

  const slashSuggestions = useMemo(() => {
    if (!slashMenu.isOpen) return []
    const q = slashMenu.query.trim()
    const results = fuzzySearch(slashCommands, q, {
      keys: ['name'],
      limit: MAX_SUGGESTIONS,
      threshold: 0.1
    })
    return results.map((r) => r.item)
  }, [slashMenu.isOpen, slashMenu.query, slashCommands])

  // ─────────────────────────────────────────────────────────────────────────
  // Active skill state
  // ─────────────────────────────────────────────────────────────────────────
  const [activeSkill, setActiveSkill] = useState<SlashCommand | null>(null)

  // ─────────────────────────────────────────────────────────────────────────
  // Effects
  // ─────────────────────────────────────────────────────────────────────────

  // Scroll active slash item into view
  useEffect(() => {
    if (!slashMenu.isOpen || !slashMenuRef.current) return
    const activeItem = slashMenuRef.current.children[slashMenu.activeIndex] as HTMLElement
    if (activeItem) {
      activeItem.scrollIntoView({ block: 'nearest' })
    }
  }, [slashMenu.activeIndex, slashMenu.isOpen])

  // Detect @ mention or / slash mode when value changes
  useEffect(() => {
    if (!textareaRef.current) return
    const caret = textareaRef.current.selectionStart ?? value.length

    const activeMention = findActiveMention(value, caret)
    if (activeMention) {
      mentionMenu.open()
      mentionMenu.setQuery(activeMention.query)
      slashMenu.close()
      return
    }

    const activeSlash = findActiveSlash(value, caret)
    if (activeSlash) {
      slashMenu.open()
      slashMenu.setQuery(activeSlash.query)
      mentionMenu.close()
      return
    }

    // Close all
    mentionMenu.reset()
    slashMenu.reset()
  }, [value])

  // ─────────────────────────────────────────────────────────────────────────
  // Handlers
  // ─────────────────────────────────────────────────────────────────────────

  function openSlashMenu() {
    slashMenu.open()
    textareaRef.current?.focus()
  }

  function applyMentionSelection(selected: string) {
    if (!textareaRef.current) return
    const el = textareaRef.current
    const caret = el.selectionStart ?? value.length
    const active = findActiveMention(value, caret)
    if (!active) return

    const before = value.slice(0, active.start)
    const after = value.slice(caret)
    const insert = `@${FS_BASE_KEYS.RANTNOTE}/${selected} `
    const next = `${before}${insert}${after}`
    onChange(next)

    const pos = (before + insert).length
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(pos, pos)
    })

    mentionMenu.close()
  }

  function applySlashSelection(selected: SlashCommand) {
    const el = textareaRef.current
    setActiveSkill(selected)

    // Replace /xxx with /skillName (keep the slash command in input)
    if (el) {
      const caret = el.selectionStart ?? value.length
      const active = findActiveSlash(value, caret)
      if (active) {
        const before = value.slice(0, active.start)
        const after = value.slice(caret)
        const insert = `/${selected.name} `
        const next = `${before}${insert}${after}`.trim()
        onChange(next)

        // Move cursor after the inserted command
        const pos = (before + insert).length
        requestAnimationFrame(() => {
          el.focus()
          el.setSelectionRange(pos, pos)
        })
      }
    }

    slashMenu.close()
  }

  function handleSend() {
    if (activeSkill) {
      onSend({
        skillContext: activeSkill.content,
        skillName: activeSkill.name
      })
      setActiveSkill(null)
    } else {
      onSend()
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // @ mention navigation
    if (handleMenuKeyDown(e, mentionMenu, mentionSuggestions, applyMentionSelection)) {
      return
    }

    // / Slash command navigation
    if (handleMenuKeyDown(e, slashMenu, slashSuggestions, applySlashSelection)) {
      return
    }

    // Send: Cmd+Enter (mac) or Ctrl+Enter (others)
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSend()
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="relative flex flex-col rounded-xl border border-border/60 bg-muted/30 shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20">
      {/* @ Mention Menu */}
      {mentionMenu.isOpen && (
        <MentionMenu
          suggestions={mentionSuggestions}
          activeIndex={mentionMenu.activeIndex}
          onSelect={applyMentionSelection}
        />
      )}

      {/* / Slash Command Menu */}
      {slashMenu.isOpen && (
        <SlashCommandMenu
          ref={slashMenuRef}
          suggestions={slashSuggestions}
          activeIndex={slashMenu.activeIndex}
          onSelect={applySlashSelection}
        />
      )}

      {/* Active Skill Indicator */}
      {activeSkill && (
        <ActiveSkillBadge skill={activeSkill} onClear={() => setActiveSkill(null)} />
      )}

      {/* Input Area */}
      <Textarea
        ref={textareaRef}
        value={value}
        placeholder={
          activeSkill
            ? t('workspace.composer.placeholder_with_skill', { skill: activeSkill.name })
            : t('workspace.composer.placeholder')
        }
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="max-h-60 resize-none border-0 bg-transparent px-3 pt-3 pb-1 text-sm shadow-none focus-visible:ring-0"
        onKeyDown={handleKeyDown}
      />

      {/* Toolbar */}
      <ComposerToolbar
        runner={runner}
        onRunnerChange={onRunnerChange}
        runnerConfigured={runnerConfigured}
        isRunning={isRunning}
        canSend={!!value.trim()}
        onSend={handleSend}
        onInterrupt={onInterrupt}
        onOpenSlashMenu={openSlashMenu}
      />
    </div>
  )
}
