/**
 * Hook for fetching slash commands (skills + commands)
 *
 * Aggregates skills from ~/.claude/skills/ and commands from .claude/commands/
 * for use in the Composer slash command menu.
 */

import { useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'

export interface SlashCommand {
  id: string
  name: string
  description?: string
  type: 'skill' | 'command'
  content: string
  /** For commands that accept arguments */
  argumentHint?: string
}

export function useSlashCommands() {
  return useQuery({
    queryKey: ['slashCommands'],
    queryFn: async (): Promise<SlashCommand[]> => {
      const [skills, commands] = await Promise.all([
        orpc.skills.list.call({}),
        orpc.commands.list.call({})
      ])

      const skillCommands: SlashCommand[] = skills.map((s) => ({
        id: `skill:${s.id}`,
        name: s.name,
        description: s.description,
        type: 'skill' as const,
        content: s.content
      }))

      const cmdCommands: SlashCommand[] = commands.map((c) => ({
        id: `command:${c.id}`,
        name: c.name,
        description: c.description,
        type: 'command' as const,
        content: c.content,
        argumentHint: c.argumentHint
      }))

      return [...skillCommands, ...cmdCommands]
    },
    staleTime: 60_000
  })
}
