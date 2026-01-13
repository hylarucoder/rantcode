import { spawn } from 'node:child_process'
import * as fs from 'node:fs/promises'

import { os } from '@orpc/server'
import { z } from 'zod'

import { PROCESS_KILL_TIMEOUT } from '@shared/config/constants'
import {
  claudeTokensSchema,
  codexRunnerConfigSchema,
  codexRunnerTestResultSchema,
  runnerRunInputSchema,
  runnersCatalogSchema,
  runnersInfoSchema
} from '@shared/orpc/schemas'
import { getErrorMessage } from '@shared/utils/errorLike'

import { cancelCodex, runCodex } from '../../runners/codex'
import { detectAll } from '../../runners/detect'
import { createJsonStore } from '../../settings/jsonStore'
import { readClaudeTokens, writeClaudeTokens } from '../../settings/tokens'
import { getActiveWebContents, withErrorHandler, withInputErrorHandler } from '../context'

// Runners store
type RunnersCatalog = z.infer<typeof runnersCatalogSchema>
const runnersStore = createJsonStore<RunnersCatalog>('runners.json')

async function testCodexRunner(cfg: {
  binPath?: string
  args?: string[]
}): Promise<{ ok: boolean; error?: string; output?: string }> {
  // Validate binary path exists and is executable
  try {
    if (!cfg.binPath) {
      return { ok: false, error: 'No binary path' }
    }
    await fs.access(cfg.binPath, fs.constants.X_OK)
  } catch (err: unknown) {
    const msg = getErrorMessage(err)
    return { ok: false, error: msg || 'Binary not accessible' }
  }

  // Build args with --version if not already present
  const args = Array.isArray(cfg.args) ? cfg.args.slice() : []
  const withVersion = args.includes('--version') ? args : [...args, '--version']

  // Spawn the process
  const child = spawn(cfg.binPath!, withVersion, {
    env: { ...process.env, NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  let out = ''
  let errOut = ''
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  child.stdout.on('data', (d) => {
    out += String(d)
  })
  child.stderr.on('data', (d) => {
    errOut += String(d)
  })

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        // Ignore kill errors
      }
      resolve({ ok: true, output: out || errOut })
    }, PROCESS_KILL_TIMEOUT)

    child.on('close', (code) => {
      clearTimeout(timer)
      const exitCode = code ?? 0
      resolve({
        ok: exitCode === 0,
        output: out || errOut,
        error: exitCode === 0 ? undefined : `exit ${code}`
      })
    })

    child.on('error', (e: unknown) => {
      clearTimeout(timer)
      resolve({
        ok: false,
        error: getErrorMessage(e) || 'spawn error',
        output: out || errOut
      })
    })
  })
}

export const runnersRouter = os.router({
  // Execute runner
  run: os
    .input(runnerRunInputSchema)
    .output(z.object({ traceId: z.string() }))
    .handler(
      withInputErrorHandler('runners.run', async (input) => {
        const wc = getActiveWebContents()
        if (!wc) {
          throw new Error('No active window')
        }
        return runCodex(wc.id, input)
      })
    ),
  cancel: os
    .input(z.object({ traceId: z.string() }))
    .output(z.object({ ok: z.boolean() }))
    .handler(withInputErrorHandler('runners.cancel', async (input) => cancelCodex(input.traceId))),
  // Config management
  get: os
    .output(runnersCatalogSchema)
    .handler(withErrorHandler('runners.get', () => runnersStore.read())),
  set: os
    .input(runnersCatalogSchema)
    .output(runnersCatalogSchema)
    .handler(
      withInputErrorHandler('runners.set', async (input) => {
        await runnersStore.write(input)
        return input
      })
    ),
  testCodex: os
    .input(codexRunnerConfigSchema)
    .output(codexRunnerTestResultSchema)
    .handler(
      withInputErrorHandler('runners.testCodex', async (input) =>
        testCodexRunner(input as { binPath?: string; args?: string[] })
      )
    ),
  info: os.output(runnersInfoSchema).handler(
    withErrorHandler('runners.info', async () => {
      const all = await detectAll()
      return {
        codex: { executablePath: all.codex.executablePath, version: all.codex.version },
        claudeCode: {
          executablePath: undefined,
          version: all.opencode.version
        },
        kimiCli: { executablePath: all.kimiCli.executablePath, version: all.kimiCli.version }
      }
    })
  ),
  getClaudeTokens: os
    .output(claudeTokensSchema)
    .handler(withErrorHandler('runners.getClaudeTokens', () => readClaudeTokens())),
  setClaudeTokens: os
    .input(claudeTokensSchema)
    .output(claudeTokensSchema)
    .handler(
      withInputErrorHandler('runners.setClaudeTokens', async (input) => {
        await writeClaudeTokens(input)
        return input
      })
    )
})
