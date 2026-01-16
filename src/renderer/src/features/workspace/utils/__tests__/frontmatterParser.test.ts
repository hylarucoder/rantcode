import { describe, expect, it } from 'vitest'
import {
  escapeYamlString,
  getFrontmatterRaw,
  getFrontmatterString,
  hasFrontmatter,
  parseFrontmatter,
  titleFromFilename,
  updateFrontmatter,
  updateFrontmatterFields
} from '../frontmatterParser'

describe('parseFrontmatter', () => {
  it('解析空内容返回空对象', () => {
    expect(parseFrontmatter('')).toEqual({})
  })

  it('无 frontmatter 返回空对象', () => {
    expect(parseFrontmatter('# Hello World')).toEqual({})
  })

  it('解析基本字符串', () => {
    const content = `---
title: Hello World
status: active
---
# Content`
    expect(parseFrontmatter(content)).toEqual({
      title: 'Hello World',
      status: 'active'
    })
  })

  it('解析双引号字符串', () => {
    const content = `---
title: "Hello: World"
desc: "Line with \"quotes\""
---`
    expect(parseFrontmatter(content)).toEqual({
      title: 'Hello: World',
      desc: 'Line with "quotes"'
    })
  })

  it('解析单引号字符串', () => {
    const content = `---
title: 'Hello World'
---`
    expect(parseFrontmatter(content)).toEqual({
      title: 'Hello World'
    })
  })

  it('解析转义字符', () => {
    const content = `---
multiline: "Line1\\nLine2"
tabbed: "Col1\\tCol2"
---`
    expect(parseFrontmatter(content)).toEqual({
      multiline: 'Line1\nLine2',
      tabbed: 'Col1\tCol2'
    })
  })

  it('解析数字', () => {
    const content = `---
count: 42
price: 19.99
negative: -10
---`
    expect(parseFrontmatter(content)).toEqual({
      count: 42,
      price: 19.99,
      negative: -10
    })
  })

  it('解析布尔值', () => {
    const content = `---
enabled: true
disabled: false
---`
    expect(parseFrontmatter(content)).toEqual({
      enabled: true,
      disabled: false
    })
  })

  it('解析 JSON 数组', () => {
    const content = `---
tags: ["a", "b", "c"]
numbers: [1, 2, 3]
---`
    expect(parseFrontmatter(content)).toEqual({
      tags: ['a', 'b', 'c'],
      numbers: [1, 2, 3]
    })
  })

  it('解析简单数组 (逗号分隔)', () => {
    const content = `---
tags: [a, b, c]
---`
    expect(parseFrontmatter(content)).toEqual({
      tags: ['a', 'b', 'c']
    })
  })

  it('处理空值', () => {
    const content = `---
empty:
title: Test
---`
    expect(parseFrontmatter(content)).toEqual({
      empty: '',
      title: 'Test'
    })
  })

  it('忽略无效行', () => {
    const content = `---
title: Test
this is not valid
: also invalid
---`
    expect(parseFrontmatter(content)).toEqual({
      title: 'Test'
    })
  })

  it('处理包含冒号的值', () => {
    const content = `---
time: "10:30:00"
url: https://example.com
---`
    expect(parseFrontmatter(content)).toEqual({
      time: '10:30:00',
      url: 'https://example.com'
    })
  })
})

describe('getFrontmatterString', () => {
  it('获取字符串值', () => {
    expect(getFrontmatterString({ title: 'Hello' }, 'title')).toBe('Hello')
  })

  it('转换数字为字符串', () => {
    expect(getFrontmatterString({ count: 42 }, 'count')).toBe('42')
  })

  it('转换布尔为字符串', () => {
    expect(getFrontmatterString({ enabled: true }, 'enabled')).toBe('true')
  })

  it('缺失键返回空字符串', () => {
    expect(getFrontmatterString({}, 'missing')).toBe('')
  })

  it('null/undefined 返回空字符串', () => {
    expect(getFrontmatterString({ a: null, b: undefined }, 'a')).toBe('')
    expect(getFrontmatterString({ a: null, b: undefined }, 'b')).toBe('')
  })
})

describe('escapeYamlString', () => {
  it('转义双引号', () => {
    expect(escapeYamlString('say "hello"')).toBe('say \\"hello\\"')
  })

  it('转义换行', () => {
    expect(escapeYamlString('line1\nline2')).toBe('line1\\nline2')
  })

  it('转义制表符', () => {
    expect(escapeYamlString('col1\tcol2')).toBe('col1\\tcol2')
  })

  it('转义反斜杠', () => {
    expect(escapeYamlString('path\\to\\file')).toBe('path\\\\to\\\\file')
  })

  it('组合转义', () => {
    expect(escapeYamlString('He said "Hi"\nBye')).toBe('He said \\"Hi\\"\\nBye')
  })
})

describe('updateFrontmatter', () => {
  it('更新已有字段', () => {
    const content = `---
title: Old
status: draft
---
# Content`
    const result = updateFrontmatter(content, 'title', 'New')
    expect(result).toContain('title: New')
    expect(result).toContain('status: draft')
    expect(result).toContain('# Content')
  })

  it('添加新字段', () => {
    const content = `---
title: Test
---
# Content`
    const result = updateFrontmatter(content, 'status', 'active')
    expect(result).toContain('title: Test')
    expect(result).toContain('status: active')
  })

  it('无 frontmatter 时创建', () => {
    const content = '# Hello'
    const result = updateFrontmatter(content, 'title', 'New Title')
    expect(result).toMatch(/^---\ntitle: New Title\n---\n\n# Hello/)
  })

  it('处理包含特殊字符的值', () => {
    const content = `---
title: Test
---`
    const result = updateFrontmatter(content, 'desc', 'Has: colon')
    expect(result).toContain('desc: "Has: colon"')
  })

  it('处理数组值', () => {
    const content = `---
title: Test
---`
    const result = updateFrontmatter(content, 'tags', ['a', 'b'])
    expect(result).toContain('tags: ["a","b"]')
  })

  it('处理布尔值', () => {
    const content = `---
title: Test
---`
    const result = updateFrontmatter(content, 'enabled', true)
    expect(result).toContain('enabled: true')
  })
})

describe('updateFrontmatterFields', () => {
  it('批量更新多个字段', () => {
    const content = `---
title: Old
---
# Content`
    const result = updateFrontmatterFields(content, {
      title: 'New',
      status: 'active',
      priority: 'P1'
    })
    expect(result).toContain('title: New')
    expect(result).toContain('status: active')
    expect(result).toContain('priority: P1')
  })
})

describe('titleFromFilename', () => {
  it('移除 .md 扩展名', () => {
    expect(titleFromFilename('hello.md')).toBe('Hello')
  })

  it('移除 .mdx 扩展名', () => {
    expect(titleFromFilename('hello.mdx')).toBe('Hello')
  })

  it('将连字符转换为空格', () => {
    expect(titleFromFilename('hello-world.md')).toBe('Hello World')
  })

  it('首字母大写', () => {
    expect(titleFromFilename('my-first-post.md')).toBe('My First Post')
  })

  it('处理多个连字符', () => {
    expect(titleFromFilename('a-b-c-d.md')).toBe('A B C D')
  })
})

describe('hasFrontmatter', () => {
  it('有 frontmatter 返回 true', () => {
    const content = `---
title: Test
---
# Content`
    expect(hasFrontmatter(content)).toBe(true)
  })

  it('无 frontmatter 返回 false', () => {
    expect(hasFrontmatter('# Just content')).toBe(false)
  })

  it('不完整的 frontmatter 返回 false', () => {
    expect(hasFrontmatter('---\ntitle: Test')).toBe(false)
  })

  it('空 frontmatter (无内容) 返回 false', () => {
    // 注意：正则要求 frontmatter 至少有一个换行，所以 `---\n---` 不匹配
    const content = `---
---
# Content`
    expect(hasFrontmatter(content)).toBe(false)
  })

  it('只有空行的 frontmatter 返回 true', () => {
    const content = `---

---
# Content`
    expect(hasFrontmatter(content)).toBe(true)
  })
})

describe('getFrontmatterRaw', () => {
  it('返回 frontmatter 原始内容', () => {
    const content = `---
title: Test
status: active
---
# Content`
    expect(getFrontmatterRaw(content)).toBe('title: Test\nstatus: active')
  })

  it('无 frontmatter 返回 null', () => {
    expect(getFrontmatterRaw('# Just content')).toBeNull()
  })

  it('空 frontmatter 返回空字符串', () => {
    const content = `---

---
# Content`
    expect(getFrontmatterRaw(content)).toBe('')
  })
})
