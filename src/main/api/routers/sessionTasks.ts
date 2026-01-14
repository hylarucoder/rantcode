import { os } from '@orpc/server'
import { z } from 'zod'

import { okResponseSchema } from '@shared/orpc/schemas'

import { withInputErrorHandler } from '../context'
import { vaultContextManager } from '../../services/vaultContext'
import {
  listSessionTasks,
  getSessionTask,
  createTask,
  submitTask,
  cancelTask,
  archiveTask,
  deleteSessionTask
} from '../../services/sessionTasks'
import { updateSessionTurn } from '../../db/repositories/sessionTasksRepo'

export const sessionTasksRouter = os.router({
  list: os
    .input(
      z.object({
        includeArchived: z.boolean().optional(),
        status: z.string().optional()
      })
    )
    .output(z.array(z.any()))
    .handler(
      withInputErrorHandler('sessionTasks.list', async (input) => {
        const vaultId = vaultContextManager.getActiveVaultOrThrow()
        return listSessionTasks(vaultId, {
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
        workingDir: z.string().optional(),
        defaultAgentId: z.string().optional(),
        defaultRunnerId: z.string().optional(),
        queuePolicy: z.enum(['queue', 'direct']).optional()
      })
    )
    .output(z.any())
    .handler(
      withInputErrorHandler('sessionTasks.create', async (input) => {
        const vaultId = vaultContextManager.getActiveVaultOrThrow()
        return createTask({
          title: input.title,
          source: input.source,
          sourceRef: input.sourceRef,
          vaultId,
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
        await cancelTask(input.sessionTaskId)
        return { ok: true }
      })
    ),
  archive: os
    .input(z.object({ sessionTaskId: z.string() }))
    .output(okResponseSchema)
    .handler(
      withInputErrorHandler('sessionTasks.archive', async (input) => {
        await archiveTask(input.sessionTaskId)
        return { ok: true }
      })
    ),
  delete: os
    .input(z.object({ sessionTaskId: z.string() }))
    .output(okResponseSchema)
    .handler(
      withInputErrorHandler('sessionTasks.delete', async (input) => {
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
        await updateSessionTurn(input.sessionTurnId, { output: input.output })
        return { ok: true }
      })
    )
})
