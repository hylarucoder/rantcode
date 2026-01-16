# Runner Refactor Plan (Ideal State)

## Goals
- Single canonical RunnerEvent schema from main to renderer
- No SDK-specific payloads in the renderer
- Deterministic streaming and exit semantics
- Clear ownership of parsing/aggregation in main

## Phase 1: Shared Event Spec
- [ ] Define RunnerEventV2 in `src/shared/schemas/webui.ts` (zod + TS types)
- [ ] Include: `traceId`, `sessionId`, `seq`, `timestamp`, `eventType`, `contentType`, `delta`, `text`, `toolCall`, `metadata`
- [ ] Remove `sdk_message` from public schema and code paths

## Phase 2: Main Process Mapping
- [ ] Create `src/main/runners/opencode-sdk/mapper.ts` to map SDK events -> RunnerEventV2
- [ ] Build a per-session assembler that:
  - [ ] Accepts `message.part.updated`
  - [ ] Emits `text_delta` when `delta` exists
  - [ ] Emits `text_replace` using full `part.text` as snapshot
  - [ ] Emits `tool_call` from tool parts
- [ ] Normalize provider/model names in one place (e.g., lowercase for GLM/Minimax)
- [ ] Emit exactly one `exit` event (prefer `session.idle`)

## Phase 3: Event Stream Discipline
- [ ] Subscribe once per session with explicit `AbortController`
- [ ] Filter by `sessionID` in-process (do not rely on `directory` filter)
- [ ] Drop or ignore server-level events (`server.connected`, `server.heartbeat`)
- [ ] Add timeout + error mapping to `RunnerEventV2.error`

## Phase 4: Renderer Simplification
- [ ] Remove `sdk_message` parsing from `src/renderer/src/hooks/useSessionTaskRunner.ts`
- [ ] Consume only `RunnerEventV2` and apply to store
- [ ] Keep `text_delta` append and `text_replace` overwrite behavior

## Phase 5: Store + Persistence
- [ ] Ensure streaming output always starts with empty state
- [ ] Persist final output only on `exit` or `error`
- [ ] Optionally store `segments` for tool/asset rendering

## Phase 6: Tests
- [ ] Add mapper unit tests with realistic SDK event sequences
- [ ] Add store tests for delta/replace/tool-call ordering
- [ ] Add an integration test that asserts a full streamed response

## Phase 7: Cleanup
- [ ] Delete legacy event handlers (`sdk_message`, `claude_message`) if unused
- [ ] Remove debug-only logging that duplicates event payloads
- [ ] Update docs with the new RunnerEventV2 contract
