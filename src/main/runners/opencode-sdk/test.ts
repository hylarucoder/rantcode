/**
 * OpenCode SDK Test Runner
 *
 * 用于测试 API 密钥和模型配置是否有效
 */
import { randomUUID } from 'node:crypto'

import type { ClaudeVendorRunInput, ClaudeVendorTestResult } from '@shared/orpc/schemas'

import { loggerService } from '../../services/loggerService'
import { getActiveVault, resolveVaultRoot } from '../../services/vaults'

import { ensureOpenCodeServer } from './server'
import {
  getProviderConfig,
  configureAuthWithToken,
  resolveErrorMessage,
  extractTextFromParts
} from './utils'
import type { OpenCodeClient, SessionMessage } from './types'

const log = loggerService.child('opencode-test')

// ============================================================================
// Helpers
// ============================================================================

function getLatestAssistantMessage(messages?: Array<SessionMessage>): SessionMessage | null {
  if (!messages?.length) return null

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (message?.info?.role === 'assistant') {
      return message
    }
  }

  return null
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function pollForOutput(
  client: OpenCodeClient,
  sessionId: string,
  query?: { directory?: string }
): Promise<{ output: string; error?: string }> {
  const deadline = Date.now() + 15000
  let output = ''

  while (Date.now() < deadline) {
    await sleep(500)

    const messagesResult = await client.session.messages({
      path: { id: sessionId },
      query
    })

    if (messagesResult.error) {
      return { output, error: resolveErrorMessage(messagesResult.error) }
    }

    const latest = getLatestAssistantMessage(messagesResult.data)
    if (!latest) {
      continue
    }

    if (latest.info?.error) {
      return { output, error: resolveErrorMessage(latest.info.error) }
    }

    output = extractTextFromParts(latest.parts)

    if (latest.info?.time?.completed || output.length > 0) {
      break
    }
  }

  return { output }
}

// ============================================================================
// Main Test Function
// ============================================================================

export async function runOpenCodeSDKTest(
  input: ClaudeVendorRunInput
): Promise<ClaudeVendorTestResult> {
  const prompt = input.prompt?.trim()
  if (!prompt) {
    return { ok: false, error: 'Prompt is required' }
  }

  const token = input.token?.trim()
  if (!token) {
    return { ok: false, error: 'API key is required' }
  }

  const client = await ensureOpenCodeServer()
  const { providerId, modelId } = getProviderConfig(
    input.config.vendorKey,
    input.config.modelPrimary
  )
  const command = `opencode-sdk ${providerId}/${modelId}`

  let repoRoot: string | undefined
  try {
    const activeVaultId = getActiveVault()
    if (activeVaultId) {
      repoRoot = await resolveVaultRoot(activeVaultId)
    }
  } catch (error) {
    log.warn('Failed to resolve active vault for OpenCode test', error as Record<string, unknown>)
  }

  const query = repoRoot ? { directory: repoRoot } : undefined

  let sessionId: string | null = null

  try {
    await configureAuthWithToken(client, providerId, token)

    const sessionResult = await client.session.create({
      body: { title: `RantNote-Test-${Date.now()}` },
      query
    })

    if (sessionResult.error) {
      return {
        ok: false,
        error: `Failed to create session: ${resolveErrorMessage(sessionResult.error)}`,
        command
      }
    }

    sessionId = sessionResult.data?.id ?? randomUUID()

    const promptResult = await client.session.prompt({
      path: { id: sessionId },
      query,
      body: {
        model: { providerID: providerId, modelID: modelId },
        parts: [{ type: 'text', text: prompt }]
      }
    })

    if (promptResult.error) {
      return {
        ok: false,
        error: `Failed to run prompt: ${resolveErrorMessage(promptResult.error)}`,
        command
      }
    }

    if (promptResult.data?.info?.error) {
      return {
        ok: false,
        error: `Prompt error: ${resolveErrorMessage(promptResult.data.info.error)}`,
        command
      }
    }

    let output = extractTextFromParts(promptResult.data?.parts)

    if (!output) {
      const polled = await pollForOutput(client, sessionId, query)
      if (polled.error) {
        return {
          ok: false,
          error: polled.error,
          output: polled.output || undefined,
          command
        }
      }
      output = polled.output
    }

    if (!output) {
      output = 'Prompt sent successfully, but no output was returned before timeout.'
    }

    return { ok: true, output, command }
  } catch (error) {
    return { ok: false, error: resolveErrorMessage(error), command }
  } finally {
    if (sessionId) {
      try {
        await client.session.delete({
          path: { id: sessionId },
          query
        })
      } catch (error) {
        log.warn('Failed to delete OpenCode test session', error as Record<string, unknown>)
      }
    }
  }
}
