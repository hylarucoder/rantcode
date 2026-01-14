import { describe, expect, it } from 'vitest'
import {
  TaskStatusSchema,
  TaskPrioritySchema,
  TaskSchema,
  TaskFrontmatterSchema,
  parseTask,
  safeParseTask,
  safeParseTaskFrontmatter
} from '../task'

describe('TaskStatusSchema', () => {
  it('accepts valid status values', () => {
    const validStatuses = ['backlog', 'todo', 'doing', 'in-review', 'done', 'canceled']
    validStatuses.forEach((status) => {
      expect(TaskStatusSchema.parse(status)).toBe(status)
    })
  })

  it('rejects invalid status values', () => {
    expect(() => TaskStatusSchema.parse('invalid')).toThrowError(/.+/)
    expect(() => TaskStatusSchema.parse('')).toThrowError(/.+/)
    expect(() => TaskStatusSchema.parse(123)).toThrowError(/.+/)
  })
})

describe('TaskPrioritySchema', () => {
  it('accepts valid priority values', () => {
    expect(TaskPrioritySchema.parse('P0')).toBe('P0')
    expect(TaskPrioritySchema.parse('P1')).toBe('P1')
    expect(TaskPrioritySchema.parse('P2')).toBe('P2')
  })

  it('rejects invalid priority values', () => {
    expect(() => TaskPrioritySchema.parse('P3')).toThrowError(/.+/)
    expect(() => TaskPrioritySchema.parse('high')).toThrowError(/.+/)
    expect(() => TaskPrioritySchema.parse(0)).toThrowError(/.+/)
  })
})

describe('TaskSchema', () => {
  const validTask = {
    id: 'task-1',
    title: 'Test Task',
    status: 'todo',
    filePath: '/path/to/task.mdx'
  }

  it('accepts valid task with required fields', () => {
    const result = TaskSchema.parse(validTask)
    expect(result.id).toBe('task-1')
    expect(result.title).toBe('Test Task')
    expect(result.status).toBe('todo')
    expect(result.filePath).toBe('/path/to/task.mdx')
  })

  it('accepts valid task with optional fields', () => {
    const taskWithOptional = {
      ...validTask,
      priority: 'P1',
      owner: 'user-1',
      createdAt: '2024-01-01',
      updatedAt: '2024-01-02'
    }
    const result = TaskSchema.parse(taskWithOptional)
    expect(result.priority).toBe('P1')
    expect(result.owner).toBe('user-1')
  })

  it('rejects task missing required fields', () => {
    expect(() => TaskSchema.parse({ id: 'task-1' })).toThrowError(/.+/)
    expect(() => TaskSchema.parse({ id: 'task-1', title: 'Test' })).toThrowError(/.+/)
    expect(() => TaskSchema.parse({ id: 'task-1', title: 'Test', status: 'todo' })).toThrowError(
      /.+/
    )
  })

  it('rejects task with invalid status', () => {
    expect(() =>
      TaskSchema.parse({
        ...validTask,
        status: 'invalid-status'
      })
    ).toThrowError(/.+/)
  })
})

describe('TaskFrontmatterSchema', () => {
  it('accepts empty object (all fields optional)', () => {
    const result = TaskFrontmatterSchema.parse({})
    expect(result).toEqual({})
  })

  it('accepts partial task data', () => {
    const result = TaskFrontmatterSchema.parse({
      title: 'Test Task',
      status: 'todo'
    })
    expect(result.title).toBe('Test Task')
    expect(result.status).toBe('todo')
    expect(result.id).toBeUndefined()
  })

  it('validates status when provided', () => {
    expect(() =>
      TaskFrontmatterSchema.parse({
        status: 'invalid'
      })
    ).toThrowError(/.+/)
  })
})

describe('safeParseTask', () => {
  it('returns parsed task for valid input', () => {
    const validTask = {
      id: 'task-1',
      title: 'Test',
      status: 'todo',
      filePath: '/path'
    }
    const result = safeParseTask(validTask)
    expect(result).not.toBeNull()
    expect(result?.id).toBe('task-1')
  })

  it('returns null for invalid input', () => {
    expect(safeParseTask({})).toBeNull()
    expect(safeParseTask({ id: 'task-1' })).toBeNull()
    expect(safeParseTask(null)).toBeNull()
    expect(safeParseTask('invalid')).toBeNull()
  })
})

describe('safeParseTaskFrontmatter', () => {
  it('returns parsed frontmatter for valid input', () => {
    const result = safeParseTaskFrontmatter({ title: 'Test', status: 'backlog' })
    expect(result).not.toBeNull()
    expect(result?.title).toBe('Test')
  })

  it('returns null for invalid status', () => {
    const result = safeParseTaskFrontmatter({ status: 'invalid' })
    expect(result).toBeNull()
  })

  it('handles null and undefined input', () => {
    expect(safeParseTaskFrontmatter(null)).toBeNull()
    expect(safeParseTaskFrontmatter(undefined)).toBeNull()
  })
})

describe('parseTask', () => {
  it('throws for invalid input', () => {
    expect(() => parseTask({})).toThrowError(/.+/)
    expect(() => parseTask(null)).toThrowError(/.+/)
  })

  it('returns task for valid input', () => {
    const task = parseTask({
      id: 'task-1',
      title: 'Test',
      status: 'doing',
      filePath: '/path'
    })
    expect(task.id).toBe('task-1')
    expect(task.status).toBe('doing')
  })
})
