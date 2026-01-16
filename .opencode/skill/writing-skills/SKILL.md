---
name: writing-skills
description: Use when creating new skills, editing existing skills, or reviewing skill quality
---

# Writing Skills

## Overview

**Writing skills IS Test-Driven Development applied to process documentation.**

Core principle: If you didn't watch an agent fail without the skill, you don't know if the skill teaches the right thing.

## What is a Skill?

A **skill** is a reference guide for proven techniques, patterns, or tools. Skills help future AI instances find and apply effective approaches.

**Skills are:** Reusable techniques, patterns, tools, reference guides

**Skills are NOT:** Narratives about how you solved a problem once

## When to Create a Skill

**Create when:**

- Technique wasn't intuitively obvious
- You'd reference this again across projects
- Pattern applies broadly (not project-specific)
- Others would benefit

**Don't create for:**

- One-off solutions
- Standard practices well-documented elsewhere
- Project-specific conventions (put in AGENTS.md)

## Skill Types

| Type          | Description                    | Examples                     |
| ------------- | ------------------------------ | ---------------------------- |
| **Technique** | Concrete method with steps     | systematic-debugging, TDD    |
| **Pattern**   | Way of thinking about problems | brainstorming, writing-plans |
| **Reference** | API docs, syntax guides        | tool documentation           |

## Directory Structure

```
.opencode/skill/
  skill-name/
    SKILL.md              # Main reference (required)
    supporting-file.*     # Only if needed
```

## SKILL.md Structure

**Frontmatter (YAML):**

- Only two fields: `name` and `description`
- Max 1024 characters total
- `name`: Use letters, numbers, and hyphens only
- `description`: Start with "Use when..." - describes triggering conditions only

```yaml
# ❌ BAD: Summarizes workflow
description: Execute TDD by writing test first, then code, then refactor

# ✅ GOOD: Just triggering conditions
description: Use when implementing features or fixing bugs, before writing code
```

**Body Template:**

```markdown
---
name: skill-name
description: Use when [specific triggering conditions]
---

# Skill Name

## Overview

Core principle in 1-2 sentences.

## When to Use

- Bullet list with SYMPTOMS and use cases
- When NOT to use

## Process

Step-by-step guide or decision flowchart

## Quick Reference

Table or bullets for scanning

## Common Mistakes

What goes wrong + fixes

## Example Prompts

- "Help me with X"
- "Guide me through Y"
```

## Naming Conventions

**Use active voice, verb-first:**

- ✅ `writing-skills` not `skill-writing`
- ✅ `systematic-debugging` not `debug-helper`

**Gerunds (-ing) work well for processes:**

- `brainstorming`, `writing-plans`, `test-driven-development`

## Token Efficiency

Skills may load into conversations. Keep them concise:

- Frequently-loaded skills: <200 words
- Other skills: <500 words

**Techniques:**

- Use cross-references instead of repeating content
- Move heavy reference to separate files
- One excellent example beats many mediocre ones

## Code Examples

**One excellent example beats many mediocre ones**

Good example:

- Complete and runnable
- Well-commented explaining WHY
- From real scenario
- Ready to adapt

## Quality Checklist

- [ ] Name uses only letters, numbers, hyphens
- [ ] YAML frontmatter with name and description
- [ ] Description starts with "Use when..."
- [ ] Clear overview with core principle
- [ ] Keywords for search (errors, symptoms, tools)
- [ ] One excellent example (not multi-language)
- [ ] Quick reference table
- [ ] Common mistakes section
- [ ] No narrative storytelling
- [ ] Supporting files only for heavy reference

## Anti-Patterns

| Pattern                 | Problem                                             |
| ----------------------- | --------------------------------------------------- |
| Narrative example       | "In session 2025-10-03, we found..." - Too specific |
| Multi-language          | example-js.js, example-py.py - Dilutes quality      |
| Generic labels          | step1, helper2 - No semantic meaning                |
| Workflow in description | Claude may skip reading full skill                  |

## The Bottom Line

Creating skills IS TDD for process documentation:

- RED: See agent fail without skill
- GREEN: Write minimal skill addressing failures
- REFACTOR: Close loopholes, improve clarity
