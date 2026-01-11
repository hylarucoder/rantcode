import { useTranslation } from 'react-i18next'

interface TestOutputPanelProps {
  testing: boolean
  testCommand: string | null
  testOutput: string | null
  testError: string | null
}

export function TestOutputPanel({
  testing,
  testCommand,
  testOutput,
  testError
}: TestOutputPanelProps) {
  const { t } = useTranslation()

  const hasContent = testing || testCommand || testOutput || testError
  if (!hasContent) return null

  return (
    <div className="mt-4 pt-4 border-t border-border/50">
      <div className="text-sm font-medium mb-3">{t('settings.vendor.testOutput')}</div>
      {testCommand && (
        <div className="text-xs text-muted-foreground mb-2">
          <span className="font-medium">{t('settings.vendor.command')}:</span>{' '}
          <span className="font-mono">{testCommand}</span>
        </div>
      )}
      {testError && (
        <div className="text-xs text-red-500 mb-2">
          {t('settings.vendor.error')}: {testError}
        </div>
      )}
      {testOutput && (
        <div className="text-xs text-muted-foreground mb-1">{t('settings.vendor.output')}</div>
      )}
      {testOutput && (
        <div className="text-xs font-mono whitespace-pre-wrap rounded-md bg-muted/40 p-3">
          {testOutput}
        </div>
      )}
    </div>
  )
}
