---
paths: "**/rantflow/**/*"
---

# Rantflow Conventions

Documentation-driven development structure for project knowledge management.

## Directory Structure

```
rantflow/
├── overview/    # Project overview and concepts (000-002)
├── design/      # Architecture and design decisions (001-011)
├── spec/        # API specs and module boundaries (001-011)
└── task/        # Task backlog driving the Kanban board (001-028)
```

## Numbering Convention

| Directory | Format | Sort Order |
|-----------|--------|------------|
| `overview/` | `NNN-name.mdx` | 000-README first, then alphabetical |
| `task/` | `NNN-name.mdx` | Priority → Status (P0 pending first) |
| `design/` | `NNN-name.mdx` | Alphabetical |
| `spec/` | `NNN-name.mdx` | Alphabetical |

## Document Frontmatter

All `.mdx` files must include:

```yaml
---
title: Document Title
status: pending | in-progress | in-review | completed
priority: P0 | P1 | P2 | P3
owner: AI | human
---
```

## Quick Reference

### Key Specs

- **Core Entities**: `spec/003-core-entities.mdx` - Session, Message, Runner, traceId, contextId
- **oRPC Contract**: `spec/008-orpc-contract.mdx` - All API endpoints
- **Architecture**: `design/002-architecture.mdx` - Main/Renderer/Preload layers
- **Data Model**: `design/003-data-model.mdx` - Database schema

### Status Values

- `pending` - Not started
- `in-progress` - Currently working
- `in-review` - Awaiting review
- `completed` - Done

### Priority Values

- `P0` - Critical bug fix
- `P1` - Important feature
- `P2` - Enhancement
- `P3` - Low priority
