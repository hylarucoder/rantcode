import { os } from '@orpc/server'

import { appRouter } from './routers/app'
import { docsRouter } from './routers/docs'
import { agentsRouter, commandsRouter, mcpRouter, skillsRouter } from './routers/extensions'
import { fsRouter } from './routers/fs'
import { gitRouter } from './routers/git'
import { paraRouter } from './routers/para'
import { providersRouter, vendorsRouter } from './routers/providers'
import { runnersRouter } from './routers/runners'
import { sessionTasksRouter } from './routers/sessionTasks'
import { systemRouter } from './routers/system'
import { traceRouter } from './routers/trace'
import { updaterRouter } from './routers/updater'
import { vaultsRouter } from './routers/vaults'
import { youtubeRouter } from './routers/youtube'

/**
 * Main router combining all domain routers.
 */
export const router = os.router({
  system: systemRouter,
  fs: fsRouter,
  vaults: vaultsRouter,
  providers: providersRouter,
  vendors: vendorsRouter,
  runners: runnersRouter,
  app: appRouter,
  docs: docsRouter,
  git: gitRouter,
  para: paraRouter,
  sessionTasks: sessionTasksRouter,
  updater: updaterRouter,
  youtube: youtubeRouter,
  skills: skillsRouter,
  agents: agentsRouter,
  mcp: mcpRouter,
  commands: commandsRouter,
  trace: traceRouter
})

export type AppRouter = typeof router
