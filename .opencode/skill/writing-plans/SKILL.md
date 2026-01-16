---
name: writing-plans
description: Create clear implementation plans before coding
license: MIT
compatibility: opencode
metadata:
  audience: developers
  workflow: planning
---

## What I do

- Break down features into actionable implementation steps
- Identify dependencies and ordering constraints
- Estimate complexity and risk areas
- Create executable task lists

## When to use me

Use this when:

- Starting a medium-to-large feature
- Need to coordinate work across multiple files/modules
- Want to avoid getting stuck mid-implementation
- Preparing work for others to review or continue

## Process

### 1. Understand Scope

- Clarify the goal and success criteria
- Identify what's in scope vs out of scope
- List known constraints

### 2. Analyze Impact

- Which files/modules will be affected?
- What existing code needs to be understood first?
- Are there any breaking changes?

### 3. Decompose Tasks

- Break into small, independently verifiable steps
- Each task should be completable in one session
- Order by dependencies (what must come first?)

### 4. Identify Risks

- What could go wrong?
- Which parts are uncertain?
- Where might we need to pivot?

### 5. Output Plan

- Ordered task list with clear descriptions
- Notes on each task's purpose
- Checkpoints for verification

## Plan Template

```markdown
## Feature: [Name]

### Goal

[One sentence describing the end state]

### Tasks

1. [ ] **Task name** - Brief description
   - Files: `path/to/file.ts`
   - Notes: Any considerations

2. [ ] **Task name** - Brief description
       ...

### Verification

- [ ] How to verify the feature works
- [ ] Edge cases to test

### Risks

- Risk 1: Mitigation strategy
```

## Example Prompts

- "Help me plan the implementation for adding dark mode"
- "Create a plan for refactoring the session management"
- "Break down this feature into tasks I can tackle one by one"
