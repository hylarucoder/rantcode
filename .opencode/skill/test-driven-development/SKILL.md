---
name: test-driven-development
description: Write tests first, then implement to pass them
license: MIT
compatibility: opencode
metadata:
  audience: developers
  workflow: development
---

## What I do

- Guide TDD workflow: Red → Green → Refactor
- Help write focused, meaningful tests first
- Ensure implementation satisfies test requirements
- Maintain test quality and coverage

## When to use me

Use this when:

- Implementing new functionality with clear requirements
- Fixing a bug (write failing test first)
- Refactoring code (ensure tests pass before and after)
- Want to ensure code correctness from the start

## Process

### 1. Red (Write Failing Test)

- Understand the requirement
- Write the smallest test that fails
- Run test to confirm it fails for the right reason

### 2. Green (Make It Pass)

- Write minimal code to pass the test
- Don't over-engineer; just make it work
- Run test to confirm it passes

### 3. Refactor (Improve)

- Clean up the implementation
- Remove duplication
- Improve naming and structure
- Run tests to ensure nothing broke

### 4. Repeat

- Move to next requirement
- Build up functionality incrementally

## Test Quality Guidelines

```
Good tests are:
- Fast: Run in milliseconds
- Isolated: No dependencies between tests
- Repeatable: Same result every time
- Self-validating: Clear pass/fail
- Timely: Written before/with the code
```

## Test Structure (AAA Pattern)

```typescript
describe('FeatureName', () => {
  it('should do expected behavior when condition', () => {
    // Arrange - set up test data
    const input = createTestInput()

    // Act - execute the code under test
    const result = featureUnderTest(input)

    // Assert - verify the outcome
    expect(result).toBe(expectedOutput)
  })
})
```

## Example Prompts

- "Let's TDD a new utility function for parsing dates"
- "I need to fix a bug, help me write a failing test first"
- "Guide me through TDD for this new feature"
