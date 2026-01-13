import { os } from '@orpc/server'
import { z } from 'zod'

import { okResponseSchema } from '@shared/orpc/schemas'

import { withInputErrorHandler, withVaultContext } from '../context'

export const sessionTasksRouter = os.router({
  list: os
    .input(
      z.object({
        vaultId: z.string().optional(),
        includeArchived: z.boolean().optional(),
        status: z.string().optional()
      })
    )
    .output(z.array(z.any()))
    .handler(
      withVaultContext('sessionTasks.list', async (input) => {
        const { listSessionTasks } = await import('../../services/sessionTasks')
        return listSessionTasks(input.vaultId, {
          includeArchived: input.includeArchived,
          status: input.status as
            | 'draft'
            | 'queued'
            | 'running'
            | 'waiting_user'
            | 'success'
            | 'error'
            | 'cancelled'
            | undefined
        })
      })
    ),
  get: os
    .input(
      z.object({
        sessionTaskId: z.string(),
        includeRuns: z.boolean().optional(),
        includeTurns: z.boolean().optional()
      })
    )
    .output(z.any().nullable())
    .handler(
      withInputErrorHandler('sessionTasks.get', async (input) => {
        const { getSessionTask } = await import('../../services/sessionTasks')
        return getSessionTask(input.sessionTaskId, {
          includeRuns: input.includeRuns,
          includeTurns: input.includeTurns
        })
      })
    ),
  create: os
    .input(
      z.object({
        title: z.string(),
        source: z.enum(['manual', 'playbook', 'skill', 'command', 'automation']),
        sourceRef: z.string().optional(),
        vaultId: z.string().optional(),
        workingDir: z.string().optional(),
        defaultAgentId: z.string().optional(),
        defaultRunnerId: z.string().optional(),
        queuePolicy: z.enum(['queue', 'direct']).optional()
      })
    )
    .output(z.any())
    .handler(
      withVaultContext('sessionTasks.create', async (input) => {
        const { createTask } = await import('../../services/sessionTasks')
        return createTask({
          title: input.title,
          source: input.source,
          sourceRef: input.sourceRef,
          vaultId: input.vaultId,
          workingDir: input.workingDir,
          defaultAgentId: input.defaultAgentId,
          defaultRunnerId: input.defaultRunnerId,
          queuePolicy: input.queuePolicy
        })
      })
    ),
  submit: os
    .input(
      z.object({
        sessionTaskId: z.string(),
        input: z.object({
          content: z.string(),
          mentions: z.array(z.any()).optional(),
          attachments: z.array(z.any()).optional()
        }),
        runnerSnapshot: z.object({
          runnerId: z.string(),
          provider: z.string(),
          model: z.string(),
          version: z.string().optional(),
          params: z.record(z.string(), z.unknown()).optional()
        })
      })
    )
    .output(z.any())
    .handler(
      withInputErrorHandler('sessionTasks.submit', async (input) => {
        const { submitTask } = await import('../../services/sessionTasks')
        return submitTask({
          sessionTaskId: input.sessionTaskId,
          input: input.input,
          runnerSnapshot: input.runnerSnapshot
        })
      })
    ),
  cancel: os
    .input(z.object({ sessionTaskId: z.string() }))
    .output(okResponseSchema)
    .handler(
      withInputErrorHandler('sessionTasks.cancel', async (input) => {
        const { cancelTask } = await import('../../services/sessionTasks')
        await cancelTask(input.sessionTaskId)
        return { ok: true }
      })
    ),
  archive: os
    .input(z.object({ sessionTaskId: z.string() }))
    .output(okResponseSchema)
    .handler(
      withInputErrorHandler('sessionTasks.archive', async (input) => {
        const { archiveTask } = await import('../../services/sessionTasks')
        await archiveTask(input.sessionTaskId)
        return { ok: true }
      })
    ),
  delete: os
    .input(z.object({ sessionTaskId: z.string() }))
    .output(okResponseSchema)
    .handler(
      withInputErrorHandler('sessionTasks.delete', async (input) => {
        const { deleteSessionTask } = await import('../../services/sessionTasks')
        await deleteSessionTask(input.sessionTaskId)
        return { ok: true }
      })
    ),
  updateTurnOutput: os
    .input(
      z.object({
        sessionTurnId: z.string(),
        output: z.object({
          content: z.string(),
          toolCalls: z.array(z.any()).optional(),
          artifacts: z.array(z.any()).optional()
        })
      })
    )
    .output(okResponseSchema)
    .handler(
      withInputErrorHandler('sessionTasks.updateTurnOutput', async (input) => {
        const { updateSessionTurn } = await import('../../db/repositories/sessionTasksRepo')
        await updateSessionTurn(input.sessionTurnId, { output: input.output })
        return { ok: true }
      })
    )
})
