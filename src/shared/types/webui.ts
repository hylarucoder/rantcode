/**
 * Shared types for web UI (Notify channel events and Runner types)
 *
 * 使用 Zod-first 模式：Schema 定义在 @shared/schemas/webui.ts
 */

export {
  docsWatcherChangeTypeSchema,
  docsWatcherEventSchema,
  runnerEventSchema,
  runnerRunOptionsSchema,
  type DocsWatcherChangeType,
  type DocsWatcherEvent,
  type RunnerEvent,
  type RunnerRunOptions
} from '../schemas/webui'

import type { Runner } from '../runners'
