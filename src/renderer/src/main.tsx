// import { scan } from 'react-scan'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { QueryClient, QueryClientProvider, MutationCache, QueryCache } from '@tanstack/react-query'
import { toast } from 'sonner'
import App from './App'
import './index.css'
import './lib/i18n' // 初始化 i18n
import { ensureMarkdownPipelinePreloaded } from './lib/markdown'
import { loggerService } from './services/logger'

const log = loggerService.child('query')

function bootstrapTheme() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  // Prefer settings provided by preload from main process
  const initial = (
    window as unknown as {
      api?: { initialGeneral?: { theme?: 'light' | 'dark'; language?: string } }
    }
  ).api?.initialGeneral
  const ls = window.localStorage.getItem('theme')
  const theme = initial?.theme || (ls === 'light' ? 'light' : 'dark')
  root.classList.toggle('dark', theme === 'dark')
  // Mirror to localStorage for next cold start
  window.localStorage.setItem('theme', theme)
  if (initial?.language) window.localStorage.setItem('language', initial.language)
}

bootstrapTheme()
void ensureMarkdownPipelinePreloaded()
// Instrument oRPC global and log boot milestones
loggerService.instrumentGlobalOrpc()
loggerService.child('app.lifecycle').info('renderer-bootstrap')

// 仅在开发环境启用 React Scan，帮助分析组件渲染性能
// if (import.meta.env.DEV) {
//   scan({
//     enabled: true,
//     showToolbar: true,
//     animationSpeed: 'fast',
//     // 如需更重型分析可以打开这一项，但会有额外开销
//     trackUnnecessaryRenders: false
//   })
// }

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      const queryKey = JSON.stringify(query.queryKey)
      log.error('query-error', { queryKey, message: error.message })
      // 只对有数据的查询显示 toast（避免初始加载时大量报错）
      if (query.state.data !== undefined) {
        toast.error(`查询失败: ${error.message}`)
      }
    }
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      const mutationKey = mutation.options.mutationKey
        ? JSON.stringify(mutation.options.mutationKey)
        : 'unknown'
      log.error('mutation-error', { mutationKey, message: error.message })
      toast.error(`操作失败: ${error.message}`)
    }
  }),
  defaultOptions: {
    queries: {
      // 数据在 30 秒内被认为是新鲜的，不会重新请求
      staleTime: 30 * 1000,
      // 组件卸载后缓存保留 5 分钟
      gcTime: 5 * 60 * 1000,
      // 窗口聚焦时不自动重新请求
      refetchOnWindowFocus: false,
      // 失败后重试 1 次
      retry: 1
    }
  }
})

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <App />
      </HashRouter>
    </QueryClientProvider>
  </React.StrictMode>
)

// Remove loading indicator after React mounts
requestAnimationFrame(() => {
  const loader = document.getElementById('app-loader')
  if (loader) {
    loader.remove()
  }
})
