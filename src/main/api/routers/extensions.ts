import { os } from '@orpc/server'

import {
  agentsListSchema,
  commandsListSchema,
  mcpServersListSchema,
  skillsListSchema,
  skillReadFileInputSchema,
  skillReadFileOutputSchema
} from '@shared/orpc/schemas'

import { agentsService } from '../../services/agents'
import { commandsService } from '../../services/commands'
import { mcpService } from '../../services/mcp'
import { skillsService } from '../../services/skills'

export const skillsRouter = os.router({
  list: os.output(skillsListSchema).handler(async () => skillsService.list()),
  readFile: os
    .input(skillReadFileInputSchema)
    .output(skillReadFileOutputSchema)
    .handler(async ({ input }) => skillsService.readFile(input.skillId, input.filePath))
})

export const agentsRouter = os.router({
  list: os.output(agentsListSchema).handler(async () => agentsService.list())
})

export const mcpRouter = os.router({
  list: os.output(mcpServersListSchema).handler(async () => mcpService.list())
})

export const commandsRouter = os.router({
  list: os.output(commandsListSchema).handler(async () => commandsService.list())
})
