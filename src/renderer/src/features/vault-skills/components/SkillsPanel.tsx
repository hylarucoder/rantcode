/**
 * SkillsPanel Component
 *
 * Panel for viewing Claude Code skills from ~/.claude/skills/
 */

import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Sparkles, ChevronRight, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { renderMarkdownToHtml, stripFrontmatter } from '@/lib/markdown'
import { MarkdownContent } from '@/components/MarkdownContent'
import { useThemeMode } from '@/shared/hooks/use-theme-mode'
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
        'cursor-pointer p-3 transition-all hover:bg-accent/50 overflow-hidden',
        isSelected && 'border-primary bg-accent'
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-2 overflow-hidden">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <h3 className="truncate text-sm font-medium">{skill.name}</h3>
          <p className="mt-0.5 line-clamp-3 text-xs text-muted-foreground break-words">
            {skill.description || 'No description'}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground" />
      </div>
    </Card>
  )
}

function SkillPreview({ skill }: { skill: SkillInfo }) {
  const themeMode = useThemeMode()
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    // Remove frontmatter and render markdown
    const contentWithoutFrontmatter = stripFrontmatter(skill.content)
    renderMarkdownToHtml(contentWithoutFrontmatter, themeMode)
      .then((html) => {
        setRenderedHtml(html)
      })
      .catch(() => {
        setRenderedHtml(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [skill.content, themeMode])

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
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : renderedHtml ? (
          <MarkdownContent
            html={renderedHtml}
            className="prose prose-sm dark:prose-invert max-w-none [&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80"
          />
        ) : (
          <pre className="whitespace-pre-wrap text-sm text-foreground/90">
            {stripFrontmatter(skill.content)}
          </pre>
        )}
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
      <div className="flex shrink-0 flex-col border-r border-border/50 w-[240px] md:w-[280px] 2xl:w-[320px]">
        <div className="flex h-14 items-center gap-3 border-b border-border/50 px-4 bg-background/30 backdrop-blur-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="text-sm font-semibold">Claude Skills</h1>
            <p className="text-xs text-muted-foreground">~/.claude/skills/</p>
          </div>
        </div>

        <ScrollArea className="flex-1 p-3">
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
