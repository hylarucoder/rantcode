---
name: code-review
description: Use when reviewing code changes, PRs, or before committing significant changes
---

# Code Review

## Overview

Systematic code review to catch issues early and improve code quality. Focus on correctness first, then clarity, then style.

## When to Use

- Reviewing pull requests
- Before committing significant changes
- After completing a feature implementation
- When asked to review specific files or changes

## Review Priority

```
1. Correctness  → Does it work? Edge cases? Error handling?
2. Security     → Vulnerabilities? Data exposure? Input validation?
3. Design       → Right abstraction? Single responsibility? Dependencies?
4. Clarity      → Readable? Self-documenting? Comments where needed?
5. Performance  → Obvious inefficiencies? N+1 queries? Memory leaks?
6. Style        → Consistent with codebase? Naming conventions?
```

## Review Process

### 1. Understand Context

- What problem does this solve?
- What's the scope of the change?
- Are there related changes elsewhere?

### 2. High-Level Scan

- Does the approach make sense?
- Are there architectural concerns?
- Missing tests?

### 3. Line-by-Line Review

- Logic errors
- Edge cases
- Error handling
- Type safety

### 4. Integration Check

- Side effects on other components?
- Breaking changes?
- Migration needed?

## Quick Reference

| Issue Type      | What to Check                                         |
| --------------- | ----------------------------------------------------- |
| **Logic**       | Off-by-one, null checks, async/await, race conditions |
| **Types**       | `any` usage, type assertions, missing types           |
| **Error**       | Unhandled promises, missing try/catch, error messages |
| **Security**    | SQL injection, XSS, secrets in code, path traversal   |
| **Performance** | Loops in loops, unnecessary re-renders, memory leaks  |

## Feedback Format

```markdown
## Summary

[One sentence: what this change does]

## Correctness

- ✅ Logic looks correct
- ⚠️ Edge case: what if X is null?

## Suggestions

- [ ] Consider extracting X to a separate function
- [ ] Add error handling for Y

## Nitpicks (optional)

- Line 42: prefer `const` over `let`
```

## Common Mistakes

| Mistake                   | Better Approach                         |
| ------------------------- | --------------------------------------- |
| Only checking style       | Focus on correctness first              |
| Reviewing without context | Understand the problem before reviewing |
| Too many nitpicks         | Prioritize, don't overwhelm             |
| Missing the big picture   | Step back, check architecture           |
| Not testing locally       | Run the code when unsure                |

## Red Flags to Watch

- `any` type without justification
- `// TODO` or `// FIXME` without ticket
- Commented-out code
- Magic numbers without constants
- Deep nesting (>3 levels)
- Functions over 50 lines
- Files over 300 lines

## Example Prompts

- "Review this PR for me"
- "Check if this change has any issues"
- "Review the recent changes in src/features/"
