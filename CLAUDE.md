# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Rantcode is an Electron desktop application for managing AI coding agents (Claude Code, Codex). It enables document-driven development with a workflow centered around the `rantflow/` directory.

## Common Commands

```bash
# Development
pnpm dev              # Start dev server with HMR
pnpm build            # Type check + production build
pnpm start            # Run built electron app
pnpm check            # Type check + lint

# Code Quality
pnpm lint             # Run ESLint
pnpm lint:fix         # ESLint with auto-fix
pnpm format           # Prettier formatting
pnpm typecheck        # TypeScript check (node + web)
pnpm test             # Run Vitest tests
pnpm test:watch       # Watch mode for tests

# Database
pnpm db:generate      # Generate Drizzle migrations
pnpm db:migrate       # Run migrations
pnpm db:studio        # Open Drizzle Studio

# Builds
pnpm build:mac        # Build for macOS
pnpm build:win        # Build for Windows
pnpm build:linux      # Build for Linux
pnpm build:stable     # Build stable channel
pnpm build:nightly    # Build nightly channel
```

## Architecture

### Three-Layer Electron Architecture

```
┌─────────────────────────────────────────────────┐
│  Main Process (src/main/)                       │
│  - Window management, IPC handlers, services    │
│  - Database (SQLite + Drizzle)                  │
│  - Runner executors (codex, claude-code-*)      │
│  - Docs watcher for rantflow/                   │
├─────────────────────────────────────────────────┤
│  Preload (src/preload/)                         │
│  - oRPC client initialization                   │
│  - Bridge modules (agents, docs, projects)      │
│  - Exposes window.api to renderer               │
├─────────────────────────────────────────────────┤
│  Renderer (src/renderer/)                       │
│  - React 19 UI components                       │
│  - Zustand stores for local state               │
│  - React Query hooks for data fetching          │
│  - TanStack Query + oRPC for server sync        │
└─────────────────────────────────────────────────┘
```

### Core Concepts

**Runner vs Agent:**
- **Runner**: Technical layer - CLI executors (codex, claude-code-glm, claude-code-kimi, etc.)
- **Agent**: Business layer - User-configurable assistants with system prompts (analyst, architect, developer, tester, general)

**Session/Message:**
- **Session**: Chat thread with `runnerContexts` map for per-runner context persistence
- **Message**: Single message with `traceId` linking to RunnerEvent stream

### Key Files

| Path | Purpose |
|------|---------|
| `src/main/orpcBridge.ts` | oRPC server implementation |
| `src/preload/orpc.ts` | oRPC client setup |
| `src/shared/orpc/contract.ts` | oRPC API contract (zod schemas) |
| `src/shared/runners.ts` | Runner type definitions |
| `src/shared/agents.ts` | Preset Agent configurations |
| `src/shared/types/webui.ts` | RunnerEvent, RunnerRunOptions |
| `src/main/db/schema.ts` | SQLite schema (Drizzle) |

### oRPC Communication Pattern

1. Define contract in `src/shared/orpc/contract.ts` with zod schemas
2. Implement handler in `src/main/orpcBridge.ts`
3. Consume in renderer via `src/renderer/src/lib/orpcQuery.ts`

```typescript
// Contract definition
export const contract = oc.router({
  fs: { tree: oc.input(...).output(...), read: oc.input(...).output(...) },
  sessions: { list: ..., create: ..., appendMessages: ... },
  // ... more namespaces
})

// Usage in renderer
const query = orpc.sessions.list.useQuery()
const mutation = orpc.sessions.appendMessages.useMutation()
```

## Document-Driven Development

The `rantflow/` directory drives development:

- `rantflow/overview/` - Project concepts and use cases
- `rantflow/design/` - Architecture decisions and RFCs
- `rantflow/spec/` - API contracts and module boundaries
- `rantflow/task/` - Task documents that power the task board view

Changes to `rantflow/task/*.mdx` automatically reflect in the task board UI.

## State Management

- **Local UI State**: Zustand stores in `src/renderer/src/features/workspace/state/`
- **Server State**: React Query hooks using oRPC in `src/renderer/src/features/*/api/hooks.ts`
- **Database**: SQLite with Drizzle ORM, one DB per workspace

## UI Component Patterns

- Built on Radix UI primitives (`@radix-ui/react-*`)
- Styled with Tailwind CSS 4
- Uses `class-variance-authority` for variant props
- Icons: `lucide-react` + `@lobehub/icons`

## Testing

- Vitest for unit tests
- `@testing-library/react` for component tests
- Mock oRPC client in tests via `src/renderer/src/lib/orpcQuery.ts`
