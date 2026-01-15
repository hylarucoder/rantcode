import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useRunVendorPromptMutation } from '@/features/settings/api/providersHooks'
import type { SavedVendorConfig } from '@/features/settings/lib/vendorConfig'
import { getPrompt } from '@shared/prompts'
import { getErrorMessage } from '@shared/utils/errorLike'

interface UseVendorTestOptions {
  config: SavedVendorConfig
  binForSave: string
  canPersist: boolean
  tokenValue: string
  onTestComplete?: (ok: boolean) => void
}

export interface TestResult {
  testing: boolean
  testOutput: string | null
  testError: string | null
  testCommand: string | null
}

export function useVendorTest({
  config,
  binForSave,
  canPersist,
  tokenValue,
  onTestComplete
}: UseVendorTestOptions) {
  const runPromptMutation = useRunVendorPromptMutation()

  const [testing, setTesting] = useState(false)
  const [testOutput, setTestOutput] = useState<string | null>(null)
  const [testError, setTestError] = useState<string | null>(null)
  const [testCommand, setTestCommand] = useState<string | null>(null)

  useEffect(() => {
    if (testCommand) {
      // eslint-disable-next-line no-console -- debug output for test command
      console.log('[Claude SDK] Command:', testCommand)
    }
  }, [testCommand])

  const askWhatModel = async () => {
    if (!canPersist) return
    if (!tokenValue || tokenValue.trim().length === 0) return
    try {
      setTesting(true)
      setTestOutput(null)
      setTestError(null)
      const res = (await runPromptMutation.mutateAsync({
        config: {
          ...config,
          binPath: binForSave
        },
        prompt: getPrompt('test.vendor'),
        token: tokenValue
      })) as { ok: boolean; error?: string; output?: string; command?: string }

      setTestOutput(res.output || '')
      setTestError(res.ok ? null : res.error || null)
      setTestCommand(res.command || null)
      onTestComplete?.(!!res.ok)

      if (!res.ok) {
        toast.error(res.error || '连接测试失败')
      }
    } catch (err) {
      const errorMessage = getErrorMessage(err) || '连接测试失败'
      toast.error(errorMessage)
      setTestError(errorMessage)
    } finally {
      setTesting(false)
    }
  }

  const canTest = canPersist && !!tokenValue && tokenValue.trim().length > 0

  const clearTestResults = () => {
    setTestOutput(null)
    setTestError(null)
    setTestCommand(null)
  }

  return {
    testing,
    testOutput,
    testError,
    testCommand,
    askWhatModel,
    canTest,
    clearTestResults
  }
}
