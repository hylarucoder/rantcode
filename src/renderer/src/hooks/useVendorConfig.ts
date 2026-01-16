import { useEffect, useMemo, useState } from 'react'
import { useVendorsQuery, useSetVendorsMutation } from '@/features/settings/api/providersHooks'
import {
  useRunnersInfoQuery,
  useVendorTokensQuery,
  useSetVendorTokensMutation
} from '@/features/settings/api/runnersHooks'
import {
  SavedVendorConfig,
  VendorCatalog,
  TokenKey,
  TOKEN_KEYS,
  MODEL_OPTIONS
} from '@/features/settings/lib/vendorConfig'

interface UseSavedVendorConfigOptions {
  id: string
  label: string
  defaultConfig: SavedVendorConfig
}

export function useVendorConfig({ id, label, defaultConfig }: UseSavedVendorConfigOptions) {
  const vendorsQuery = useVendorsQuery()
  const setVendors = useSetVendorsMutation()

  const [config, setConfig] = useState<SavedVendorConfig>(defaultConfig)
  const [saving, setSaving] = useState(false)

  const infoQuery = useRunnersInfoQuery()
  const executablePath = (infoQuery.data as { opencode?: { version?: string } } | undefined)
    ?.opencode?.version as string | undefined

  const tokensQuery = useVendorTokensQuery()
  const setTokens = useSetVendorTokensMutation()
  // 使用空对象作为默认值是安全的，因为 tokens 只用于读取
  const tokens = (tokensQuery.data ?? {}) as Partial<Record<TokenKey, string>>
  const [tokenValue, setTokenValue] = useState<string>('')

  // Sync config from store
  useEffect(() => {
    if (!vendorsQuery.data) return
    const catalog = vendorsQuery.data as VendorCatalog
    const fromStore = catalog[id]
    if (fromStore) setConfig(fromStore)
  }, [vendorsQuery.data, id])

  const updateField = <K extends keyof SavedVendorConfig>(key: K, value: SavedVendorConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }))
  }

  const binForSave = useMemo(
    () => config.binPath || executablePath || '',
    [config.binPath, executablePath]
  )
  const canPersist = useMemo(() => !!binForSave && binForSave.trim().length > 0, [binForSave])

  const tokenKey = TOKEN_KEYS[config.vendorKey]
  const vendorOptions = MODEL_OPTIONS[config.vendorKey] ?? []

  // Sync token value from store
  useEffect(() => {
    setTokenValue((tokens[tokenKey] as string) || '')
  }, [tokens, tokenKey])

  const save = async (values?: { token: string; modelPrimary: string; modelFast?: string }) => {
    if (!vendorsQuery.data) {
      throw new Error('Vendor data not loaded yet')
    }
    const catalog = vendorsQuery.data as VendorCatalog
    try {
      setSaving(true)
      const nextTokenVal = (values?.token ?? tokenValue) || ''
      const nextTokens = { ...tokens, [tokenKey]: nextTokenVal }
      await setTokens.mutateAsync(nextTokens)
      if (canPersist) {
        const nextCfg: SavedVendorConfig = {
          ...config,
          id,
          binPath: binForSave,
          displayName: config.displayName || label,
          modelPrimary: values?.modelPrimary ?? config.modelPrimary,
          modelFast: values?.modelFast ?? config.modelFast
        }
        const next: VendorCatalog = { ...catalog, [id]: nextCfg }
        await setVendors.mutateAsync(next)
      }
    } finally {
      setSaving(false)
    }
  }

  return {
    config,
    setConfig,
    updateField,
    saving,
    save,
    tokenValue,
    setTokenValue,
    tokenKey,
    tokens,
    binForSave,
    canPersist,
    vendorOptions
  }
}
