import { describe, expect, it } from 'vitest'
import {
  parseProject,
  parseProjectFrontmatter,
  PROJECT_META_FILE,
  ProjectPrioritySchema,
  ProjectStatusSchema,
  safeParseProject,
  safeParseProjectFrontmatter
} from '../project'

describe('ProjectStatusSchema', () => {
  it.each(['active', 'paused', 'completed', 'archived'])('解析有效状态: %s', (status) => {
    expect(ProjectStatusSchema.parse(status)).toBe(status)
  })

  it('无效状态抛出错误', () => {
    expect(() => ProjectStatusSchema.parse('invalid')).toThrow()
    expect(() => ProjectStatusSchema.parse('done')).toThrow()
    expect(() => ProjectStatusSchema.parse('')).toThrow()
  })
})

describe('ProjectPrioritySchema', () => {
  it.each(['P0', 'P1', 'P2'])('解析有效优先级: %s', (priority) => {
    expect(ProjectPrioritySchema.parse(priority)).toBe(priority)
  })

  it('无效优先级抛出错误', () => {
    expect(() => ProjectPrioritySchema.parse('P3')).toThrow()
    expect(() => ProjectPrioritySchema.parse('high')).toThrow()
    expect(() => ProjectPrioritySchema.parse(0)).toThrow()
  })
})

describe('parseProjectFrontmatter', () => {
  it('解析完整的 frontmatter', () => {
    const result = parseProjectFrontmatter({
      name: 'Test Project',
      status: 'active',
      priority: 'P1',
      owner: 'test-user',
      startDate: '2025-01-01',
      dueDate: '2025-02-01',
      tags: ['test', 'demo']
    })

    expect(result).toEqual({
      name: 'Test Project',
      status: 'active',
      priority: 'P1',
      owner: 'test-user',
      startDate: '2025-01-01',
      dueDate: '2025-02-01',
      tags: ['test', 'demo']
    })
  })

  it('解析部分 frontmatter', () => {
    const result = parseProjectFrontmatter({
      name: 'Minimal Project',
      status: 'paused'
    })

    expect(result).toEqual({
      name: 'Minimal Project',
      status: 'paused'
    })
  })

  it('解析空对象', () => {
    const result = parseProjectFrontmatter({})
    expect(result).toEqual({})
  })

  it('忽略未定义的字段', () => {
    const result = parseProjectFrontmatter({
      name: 'Test',
      unknownField: 'value',
      anotherField: 123
    })

    expect(result).toEqual({ name: 'Test' })
    expect((result as Record<string, unknown>).unknownField).toBeUndefined()
  })

  it('无效状态抛出错误', () => {
    expect(() =>
      parseProjectFrontmatter({
        status: 'invalid'
      })
    ).toThrow()
  })

  it('无效优先级抛出错误', () => {
    expect(() =>
      parseProjectFrontmatter({
        priority: 'P3'
      })
    ).toThrow()
  })

  it('无效 tags 类型抛出错误', () => {
    expect(() =>
      parseProjectFrontmatter({
        tags: 'not-an-array'
      })
    ).toThrow()
  })
})

describe('safeParseProjectFrontmatter', () => {
  it('有效数据返回解析结果', () => {
    const result = safeParseProjectFrontmatter({
      name: 'Test',
      status: 'active'
    })

    expect(result).toEqual({
      name: 'Test',
      status: 'active'
    })
  })

  it('无效数据返回 null', () => {
    expect(safeParseProjectFrontmatter({ status: 'invalid' })).toBeNull()
    expect(safeParseProjectFrontmatter({ priority: 'P99' })).toBeNull()
    expect(safeParseProjectFrontmatter(null)).toBeNull()
    expect(safeParseProjectFrontmatter('string')).toBeNull()
  })
})

describe('parseProject', () => {
  it('解析完整的 Project', () => {
    const result = parseProject({
      id: '001-Project/P101-Test',
      dirName: 'P101-Test',
      name: 'Test Project',
      filePath: '/vault/001-Project/P101-Test/project.md',
      status: 'active',
      priority: 'P0',
      owner: 'test-user',
      startDate: '2025-01-01',
      dueDate: '2025-02-01',
      tags: ['test']
    })

    expect(result.id).toBe('001-Project/P101-Test')
    expect(result.dirName).toBe('P101-Test')
    expect(result.name).toBe('Test Project')
    expect(result.status).toBe('active')
    expect(result.priority).toBe('P0')
  })

  it('解析最小必填字段', () => {
    const result = parseProject({
      id: 'project-id',
      dirName: 'project-dir',
      name: 'Project Name',
      filePath: '/path/to/project.md'
    })

    expect(result.id).toBe('project-id')
    expect(result.status).toBeUndefined()
    expect(result.priority).toBeUndefined()
  })

  it('缺少必填字段抛出错误', () => {
    expect(() =>
      parseProject({
        dirName: 'dir',
        name: 'name',
        filePath: '/path'
        // 缺少 id
      })
    ).toThrow()

    expect(() =>
      parseProject({
        id: 'id',
        name: 'name',
        filePath: '/path'
        // 缺少 dirName
      })
    ).toThrow()
  })
})

describe('safeParseProject', () => {
  it('有效数据返回解析结果', () => {
    const result = safeParseProject({
      id: 'test-id',
      dirName: 'test-dir',
      name: 'Test',
      filePath: '/path/project.md'
    })

    expect(result).not.toBeNull()
    expect(result?.id).toBe('test-id')
  })

  it('无效数据返回 null', () => {
    expect(safeParseProject({})).toBeNull()
    expect(safeParseProject({ id: 'only-id' })).toBeNull()
    expect(
      safeParseProject({
        id: 'id',
        dirName: 'dir',
        name: 'name',
        filePath: '/path',
        status: 'invalid'
      })
    ).toBeNull()
  })
})

describe('PROJECT_META_FILE', () => {
  it('值为 project.md', () => {
    expect(PROJECT_META_FILE).toBe('project.md')
  })
})
