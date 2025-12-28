import { Routes, Route } from 'react-router'
import AppShell from '@/layout/AppShell'
import { Toaster } from '@/components/ui/sonner'
import { ProjectsProvider } from '@/app/providers'
import { useRunnerLogSubscription } from '@/features/agent-trace'
import { useLanguageSync } from '@/shared/hooks/useLanguageSync'
import { SettingsPage } from '@/features/settings'
import { ProjectsPage } from '@/features/projects'
import { ProjectPage } from '@/features/workspace'
import { PromptsPage } from '@/features/prompts'
import NotFound from '@/components/NotFound'

export default function App() {
  // Subscribe once at the app root so Codex logs are collected
  // globally in memory for the current Electron session.
  useRunnerLogSubscription()
  // 监听语言设置变化，自动同步 i18n
  useLanguageSync()

  return (
    <ProjectsProvider>
      <Routes>
        {/* 全局设置 */}
        <Route path="/settings/*" element={<SettingsPage />} />
        {/* 提示词管理 */}
        <Route path="/prompts" element={<PromptsPage />} />

        {/* 主应用 */}
        <Route element={<AppShell />}>
          <Route index element={<ProjectsPage />} />
          <Route path="project/:projectId" element={<ProjectPage />} />
          {/* 全局 404 */}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Toaster richColors />
    </ProjectsProvider>
  )
}
