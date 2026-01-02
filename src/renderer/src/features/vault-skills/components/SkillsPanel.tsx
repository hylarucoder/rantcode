/**
 * SkillsPanel Component
 *
 * Panel for viewing Claude Code skills from ~/.claude/skills/
 */

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Sparkles, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import type { SkillInfo } from '@shared/orpc/schemas'

function SkillCard({
  skill,
  isSelected,
  onClick
}: {
  skill: SkillInfo
  isSelected: boolean
  onClick: () => void
}) {
  return (
    <Card
      className={cn(
        'cursor-pointer p-4 transition-all hover:bg-accent/50',
        isSelected && 'border-primary bg-accent'
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Sparkles className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium">{skill.name}</h3>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {skill.description || 'No description'}
          </p>
        </div>
      </div>
    </Card>
  )
}

function SkillPreview({ skill }: { skill: SkillInfo }) {
  // Remove frontmatter for display
  const contentWithoutFrontmatter = skill.content.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '')

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/50 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{skill.name}</h2>
            <p className="text-sm text-muted-foreground">{skill.id}</p>
          </div>
        </div>
        {skill.description && (
          <p className="mt-3 text-sm text-muted-foreground">{skill.description}</p>
        )}
      </div>
      <ScrollArea className="flex-1 p-6">
        <pre className="whitespace-pre-wrap text-sm text-foreground/90">
          {contentWithoutFrontmatter}
        </pre>
      </ScrollArea>
    </div>
  )
}

export function SkillsPanel() {
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null)

  const { data: skills = [], isLoading } = useQuery({
    queryKey: ['skills', 'list'],
    queryFn: () => orpc.skills.list.call({})
  })

  const selectedSkill = skills.find((s) => s.id === selectedSkillId)

  return (
    <div className="flex h-full overflow-hidden bg-gradient-to-br from-background via-background to-muted/20">
      {/* Left: Skills list */}
      <div className="flex w-80 shrink-0 flex-col border-r border-border/50">
        <div className="flex h-14 items-center gap-3 border-b border-border/50 px-6 bg-background/30 backdrop-blur-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="text-sm font-semibold">Claude Skills</h1>
            <p className="text-xs text-muted-foreground">~/.claude/skills/</p>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Sparkles className="h-6 w-6 animate-pulse text-muted-foreground" />
            </div>
          ) : skills.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No skills found
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {skills.map((skill) => (
                <SkillCard
                  key={skill.id}
                  skill={skill}
                  isSelected={selectedSkillId === skill.id}
                  onClick={() => setSelectedSkillId(skill.id)}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Right: Skill preview */}
      <div className="flex-1">
        {selectedSkill ? (
          <SkillPreview skill={selectedSkill} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Sparkles className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">Select a skill to preview</p>
          </div>
        )}
      </div>
    </div>
  )
}
