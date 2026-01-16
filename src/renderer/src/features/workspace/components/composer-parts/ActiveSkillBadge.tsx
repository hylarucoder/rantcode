import { Badge } from '@/components/ui/badge'
import { Sparkles, Terminal, X } from 'lucide-react'
import type { SlashCommand } from '@/hooks/useSlashCommands'

interface ActiveSkillBadgeProps {
  skill: SlashCommand
  onClear: () => void
}

export function ActiveSkillBadge({ skill, onClear }: ActiveSkillBadgeProps) {
  const description = skill.description?.trim()
  const sourceId = skill.id.includes(':') ? skill.id.split(':')[1] : skill.id
  const sourcePath =
    skill.type === 'skill' ? `~/.claude/skills/${sourceId}` : `.claude/commands/${sourceId}`
  const argumentHint = skill.type === 'command' ? skill.argumentHint?.trim() : undefined

  return (
    <div className="flex flex-col gap-1 border-b border-border/40 px-3 py-2">
      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="gap-1.5 pr-1">
          {skill.type === 'skill' ? (
            <Sparkles className="h-3 w-3" />
          ) : (
            <Terminal className="h-3 w-3" />
          )}
          <span className="text-xs">{skill.name}</span>
          <button
            type="button"
            onClick={onClear}
            className="ml-1 rounded-full p-0.5 hover:bg-muted"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
        <span className="text-xs text-muted-foreground">
          {skill.type === 'skill' ? 'Skill 已激活' : 'Command 已激活'}
        </span>
      </div>
      {description && <div className="text-xs text-muted-foreground">{description}</div>}
      <div className="text-[10px] text-muted-foreground/70">
        来源: {sourcePath}
        {argumentHint ? ` · 参数: ${argumentHint}` : ''}
      </div>
    </div>
  )
}
