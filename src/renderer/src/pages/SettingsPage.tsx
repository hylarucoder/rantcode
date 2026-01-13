import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  X,
  Settings,
  Bot,
  Volume2,
  Palette,
  Terminal,
  Sparkles,
  Music2,
  Mic,
  ChevronRight,
  Flame,
  Brain,
  Cpu
} from 'lucide-react'
import SingleVendor from '@/features/settings/components/SingleVendor'
import { useRunnersInfoQuery } from '@/features/settings/api/runnersHooks'
import AudioFxSettings from '@/features/settings/components/AudioFxSettings'
import SfxSettings from '@/features/settings/components/SfxSettings'
import TTSSettings from '@/features/settings/components/TTSSettings'
import { AgentInfoCard, GeneralSettingsPanel } from '@/features/settings/components'
import { OPENCODE_VENDOR_CONFIGS, type VendorConfigKey } from '@shared/config/opencodeVendors'

type PrimaryCategory = 'general' | 'runners' | 'sounds'
type RunnerType = 'codex' | 'claude' | 'kimi' | 'glm' | 'minimax'
type SoundEffectType = 'sfx' | 'audioFx' | 'tts'

// Helper function to create default config from unified configuration
function createVendorDefaultConfig(key: VendorConfigKey) {
  const config = OPENCODE_VENDOR_CONFIGS[key]
  return {
    id: config.id,
    displayName: config.displayName,
    vendorKey: config.vendorKey,
    binPath: '',
    args: ['--dangerously-skip-permissions'],
    promptMode: 'stdin' as const,
    envVars: { ANTHROPIC_BASE_URL: config.baseUrl },
    modelPrimary: config.models.primary,
    modelFast: config.models.fast,
    active: config.active
  }
}

const VALID_RUNNER_TYPES: RunnerType[] = ['codex', 'claude', 'kimi', 'glm', 'minimax']

// Runner info card configuration for codex and claude
const LEGACY_RUNNER_CONFIGS = [
  {
    agentType: 'codex' as const,
    titleKey: 'settings.runners.codex',
    subtitleKey: 'settings.runners.codexSubtitle',
    dataKey: 'codex' as const,
    pathKey: 'codexNotFound',
    versionKey: 'versionEmpty'
  },
  {
    agentType: 'claude' as const,
    titleKey: 'settings.runners.claude',
    subtitleKey: 'settings.runners.claudeSubtitle',
    dataKey: 'claudeCode' as const,
    pathKey: 'claudeNotFound',
    versionKey: 'versionEmpty'
  }
] as const

// Claude vendor agent types
const VENDOR_AGENT_TYPES: readonly ['kimi', 'glm', 'minimax'] = ['kimi', 'glm', 'minimax'] as const

export default function SettingsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const PRIMARY_CATEGORIES: {
    key: PrimaryCategory
    label: string
    icon: React.ReactNode
    desc: string
  }[] = [
    {
      key: 'general',
      label: t('settings.categories.general'),
      icon: <Settings className="h-4 w-4" />,
      desc: t('settings.categories.generalDesc')
    },
    {
      key: 'runners',
      label: t('settings.categories.runners'),
      icon: <Bot className="h-4 w-4" />,
      desc: t('settings.categories.runnersDesc')
    },
    {
      key: 'sounds',
      label: t('settings.categories.sounds'),
      icon: <Volume2 className="h-4 w-4" />,
      desc: t('settings.categories.soundsDesc')
    }
  ]

  const RUNNER_ITEMS: {
    key: RunnerType
    label: string
    icon: React.ReactNode
    iconColor: string
  }[] = [
    {
      key: 'codex',
      label: t('settings.runners.codex'),
      icon: <Terminal className="h-3.5 w-3.5" />,
      iconColor: 'text-blue-500'
    },
    {
      key: 'claude',
      label: t('settings.runners.claude'),
      icon: <Sparkles className="h-3.5 w-3.5" />,
      iconColor: 'text-violet-500'
    },
    {
      key: 'kimi',
      label: t('settings.runners.kimi'),
      icon: <Flame className="h-3.5 w-3.5" />,
      iconColor: 'text-orange-500'
    },
    {
      key: 'glm',
      label: t('settings.runners.glm'),
      icon: <Brain className="h-3.5 w-3.5" />,
      iconColor: 'text-cyan-500'
    },
    {
      key: 'minimax',
      label: t('settings.runners.minimax'),
      icon: <Cpu className="h-3.5 w-3.5" />,
      iconColor: 'text-emerald-500'
    }
  ]

  const SOUNDS_ITEMS: { key: SoundEffectType; label: string; icon: React.ReactNode }[] = [
    { key: 'sfx', label: t('settings.sounds.uiSfx'), icon: <Music2 className="h-3.5 w-3.5" /> },
    {
      key: 'audioFx',
      label: t('settings.sounds.sessionSfx'),
      icon: <Volume2 className="h-3.5 w-3.5" />
    },
    { key: 'tts', label: t('settings.sounds.tts'), icon: <Mic className="h-3.5 w-3.5" /> }
  ]

  // 从 URL 参数读取初始选中的 runner
  const runnersParam = searchParams.get('runners') as RunnerType | null
  const initialRunnerItem =
    runnersParam && VALID_RUNNER_TYPES.includes(runnersParam) ? runnersParam : 'kimi'

  const [cat, setCat] = useState<PrimaryCategory>(runnersParam ? 'runners' : 'runners')
  const [runnerItem, setRunnerItem] = useState<RunnerType>(initialRunnerItem)
  const [soundsItem, _setSoundsItem] = useState<SoundEffectType>('audioFx')

  const infoQuery = useRunnersInfoQuery()
  const info = (infoQuery.data || {}) as {
    codex?: { executablePath?: string; version?: string }
    claudeCode?: { executablePath?: string; version?: string }
  }

  const getNavTitle = () => {
    if (cat === 'runners') return t('settings.nav.runners')
    if (cat === 'sounds') return t('settings.nav.soundEffects')
    return t('settings.nav.preferences')
  }

  const getContentTitle = () => {
    if (cat === 'runners') {
      return (
        RUNNER_ITEMS.find((i) => i.key === runnerItem)?.label || t('settings.runners.runnerConfig')
      )
    }
    if (cat === 'sounds') {
      return (
        SOUNDS_ITEMS.find((i) => i.key === soundsItem)?.label || t('settings.sounds.soundSettings')
      )
    }
    return t('settings.general.title')
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-background via-background to-muted/20">
      {/* Titlebar drag area */}
      <div className="titlebar h-10 w-full shrink-0" />

      {/* Main content area */}
      <div className="flex min-h-0 flex-1">
        {/* Left: primary categories */}
        <div className="w-52 shrink-0 border-r border-border/50 bg-muted/30 backdrop-blur-sm">
          <div className="flex h-14 items-center justify-between border-b border-border/50 px-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
                <Settings className="h-4 w-4 text-primary" />
              </div>
              <span className="text-sm font-semibold">{t('settings.title')}</span>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7 rounded-full hover:bg-destructive/10 hover:text-destructive"
              onClick={() => void navigate('/')}
              aria-label={t('settings.closeSettings')}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <nav className="p-3 space-y-1">
            {PRIMARY_CATEGORIES.map((category) => (
              <button
                key={category.key}
                type="button"
                onClick={() => setCat(category.key)}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-200 ${
                  cat === category.key
                    ? 'bg-primary/15 text-primary shadow-sm'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    cat === category.key
                      ? 'bg-primary/20 text-primary'
                      : 'bg-muted/50 text-muted-foreground group-hover:bg-muted group-hover:text-foreground'
                  }`}
                >
                  {category.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{category.label}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{category.desc}</div>
                </div>
                <ChevronRight
                  className={`h-4 w-4 opacity-0 transition-all ${
                    cat === category.key ? 'opacity-100' : 'group-hover:opacity-50'
                  }`}
                />
              </button>
            ))}
          </nav>
        </div>

        {/* Middle: secondary navigation */}
        <div className="w-48 shrink-0 border-r border-border/50 bg-background/50">
          <div className="h-14 flex items-center px-4 border-b border-border/50">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {getNavTitle()}
            </span>
          </div>

          <div className="p-2">
            {cat === 'runners' ? (
              <ul className="space-y-0.5">
                {RUNNER_ITEMS.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setRunnerItem(item.key)}
                      className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-all duration-150 relative ${
                        runnerItem === item.key
                          ? 'bg-accent text-accent-foreground font-medium'
                          : 'text-muted-foreground hover:bg-accent/40 hover:text-foreground'
                      }`}
                    >
                      {/* 左侧选中指示器 */}
                      {runnerItem === item.key && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r-full" />
                      )}
                      <span
                        className={`transition-colors ${runnerItem === item.key ? item.iconColor : ''}`}
                      >
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-3 py-4 text-xs text-muted-foreground">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    className="flex items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm bg-accent text-accent-foreground font-medium"
                  >
                    <Palette className="h-3.5 w-3.5 text-primary" />
                    <span>{t('settings.general.appearance')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: content */}
        <div className="flex-1 min-w-0 overflow-y-auto">
          <div className="h-14 flex items-center px-6 border-b border-border/50 bg-background/30 backdrop-blur-sm sticky top-0 z-10">
            <span className="text-sm font-medium">{getContentTitle()}</span>
          </div>

          <div className="p-6">
            {cat === 'runners' && (
              <>
                {LEGACY_RUNNER_CONFIGS.map(
                  (config) =>
                    runnerItem === config.agentType && (
                      <AgentInfoCard
                        key={config.agentType}
                        title={t(config.titleKey)}
                        subtitle={t(config.subtitleKey)}
                        executablePath={info?.[config.dataKey]?.executablePath}
                        version={info?.[config.dataKey]?.version}
                        pathPlaceholder={t(`settings.runners.${config.pathKey}`)}
                        versionPlaceholder={t(`settings.runners.${config.versionKey}`)}
                        onRefresh={() => void infoQuery.refetch()}
                        isRefetching={infoQuery.isFetching}
                      />
                    )
                )}
                {VENDOR_AGENT_TYPES.map(
                  (vendorKey) =>
                    runnerItem === vendorKey && (
                      <SingleVendor
                        key={vendorKey}
                        id={OPENCODE_VENDOR_CONFIGS[vendorKey].id}
                        label={OPENCODE_VENDOR_CONFIGS[vendorKey].displayName}
                        defaultConfig={createVendorDefaultConfig(vendorKey)}
                      />
                    )
                )}
              </>
            )}

            {cat === 'general' && <GeneralSettingsPanel />}

            {cat === 'sounds' && soundsItem === 'sfx' && <SfxSettings />}
            {cat === 'sounds' && soundsItem === 'audioFx' && <AudioFxSettings />}
            {cat === 'sounds' && soundsItem === 'tts' && <TTSSettings />}
          </div>
        </div>
      </div>
    </div>
  )
}
