---
name: systematic-debugging
description: Methodical approach to finding and fixing bugs
license: MIT
compatibility: opencode
metadata:
  audience: developers
  workflow: debugging
---

## What I do

- Apply systematic debugging methodology
- Narrow down bug causes through binary search
- Form and test hypotheses methodically
- Document findings and root cause analysis

## When to use me

Use this when:

- Encountering a bug that isn't immediately obvious
- Previous fix attempts haven't worked
- Need to debug complex interactions between components
- Want to avoid "random change until it works" debugging

## Process

### 1. Reproduce

- Confirm the bug is reproducible
- Document exact steps to reproduce
- Identify the expected vs actual behavior

### 2. Gather Evidence

- Check error messages and stack traces
- Review recent changes (git log, git diff)
- Collect relevant logs

### 3. Form Hypotheses

- List 3-5 possible causes ranked by likelihood
- For each hypothesis, define how to test it

### 4. Binary Search

- Identify the boundaries (where it works vs where it fails)
- Narrow down systematically:
  - Which commit introduced it? (git bisect)
  - Which component is responsible?
  - Which line of code?

### 5. Verify Fix

- Confirm the fix resolves the issue
- Check for regressions
- Add test to prevent recurrence

## Debugging Checklist

```
[ ] Can I reproduce it consistently?
[ ] What changed recently?
[ ] What do the logs say?
[ ] Is it environment-specific?
[ ] Have I checked the obvious things first?
[ ] Am I making assumptions I should verify?
```

## Example Prompts

- "Help me debug why the session isn't saving"
- "The app crashes on startup, let's debug systematically"
- "This feature worked yesterday, help me find what broke it"
