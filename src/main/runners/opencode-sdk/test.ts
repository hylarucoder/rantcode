import { randomUUID } from 'node:crypto'

import { CLAUDE_VENDOR_CONFIGS, type VendorKey } from '@shared/config/claudeVendors'
import type { ClaudeVendorRunInput, ClaudeVendorTestResult } from '@shared/orpc/schemas'

import { loggerService } from '../../services/loggerService'
import { getActiveVault, resolveVaultRoot } from '../../services/vaults'

import { ensureOpenCodeServer } from './server'

interface OpenCodeClient {
  auth: {
    set: (options: { path: { id: string }; body: { type: string; key: string } }) => Promise<unknown>
  }
  session: {
    create: (options: {
      body: { title: string }
      query?: { directory?: string }
    }) => Promise<{ data?: { id?: string }; error?: unknown }>
    prompt: (options: {
      path: { id: string }
      query?: { directory?: string }
      body: {
        model: { providerID: string; modelID: string }
        parts: Array<{ type: string; text: string }>
      }
    }) => Promise<{
      data?: {
        info?: { error?: unknown; role?: string; time?: { completed?: number } }
        parts?: Array<OpenCodePart>
      }
      error?: unknown
    }>
    messages: (options: {
      path: { id: string }
      query?: { directory?: string }
    }) => Promise<{ data?: Array<SessionMessage>; error?: unknown }>
    delete: (options: { path: { id: string }; query?: { directory?: string } }) => Promise<unknown>
  }
}

interface OpenCodePart {
  type?: string
  text?: string
}

interface SessionMessage {
  info?: { id?: string; role?: string; time?: { completed?: number }; error?: unknown }
  parts?: Array<OpenCodePart>
}

const log = loggerService.child('opencode-test')

const DEFAULT_MODEL = 'claude-3-5-sonnet-latest'

function getProviderConfig(config: ClaudeVendorRunInput['config']): {
  providerId: string
  modelId: string
} {
  const vendorKey = config.vendorKey as VendorKey
  let providerId = 'anthropic'

  switch (vendorKey) {
    case 'glm':
      providerId = 'zhipuai'
      break
    case 'kimi':
      providerId = 'moonshotai'
      break
    case 'minimax':
      providerId = 'minimax'
      break
    default:
      providerId = 'anthropic'
  }

  const modelId = (
    config.modelPrimary?.trim() ||
    (vendorKey in CLAUDE_VENDOR_CONFIGS
      ? CLAUDE_VENDOR_CONFIGS[vendorKey as keyof typeof CLAUDE_VENDOR_CONFIGS].models.primary
      : DEFAULT_MODEL)
  ).trim()

  const normalizedModelId = vendorKey === 'glm' || vendorKey === 'minimax' ? modelId.toLowerCase() : modelId

  return { providerId, modelId: normalizedModelId }
}

function resolveErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (!error || typeof error !== 'object') return 'Unknown error'

  const errorRecord = error as { data?: { message?: string }; message?: string; name?: string }

  if (errorRecord.data?.message) return errorRecord.data.message
  if (errorRecord.message) return errorRecord.message
  if (errorRecord.name) return errorRecord.name

  return 'Unknown error'
}

function extractTextFromParts(parts?: Array<OpenCodePart>): string {
  if (!parts?.length) return ''
  return parts
    .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text ?? '')
    .join('')
}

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

  const client = (await ensureOpenCodeServer()) as OpenCodeClient
  const { providerId, modelId } = getProviderConfig(input.config)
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
    await client.auth.set({
      path: { id: providerId },
      body: { type: 'api', key: token }
    })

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
