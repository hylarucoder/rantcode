import { describe, expect, it } from 'vitest'
import { fuzzySearch, fuzzySearchStrings } from '../fuzzySearch'

describe('fuzzySearchStrings', () => {
  const items = ['apple', 'banana', 'apricot', 'blueberry', 'blackberry', 'avocado']

  it('returns all items (up to limit) for empty query', () => {
    const results = fuzzySearchStrings(items, '')

    expect(results).toHaveLength(6)
    expect(results[0].score).toBe(0)
  })

  it('finds exact matches with highest score', () => {
    const results = fuzzySearchStrings(items, 'apple')

    expect(results[0].item).toBe('apple')
    expect(results[0].score).toBe(1.0)
  })

  it('finds prefix matches', () => {
    const results = fuzzySearchStrings(items, 'app')

    expect(results[0].item).toBe('apple')
    expect(results[0].score).toBeGreaterThan(0.9)
  })

  it('finds contains matches', () => {
    const results = fuzzySearchStrings(items, 'berry')

    expect(results.map((r) => r.item)).toContain('blueberry')
    expect(results.map((r) => r.item)).toContain('blackberry')
    expect(results[0].score).toBeGreaterThan(0.5)
  })

  it('finds fuzzy matches', () => {
    const results = fuzzySearchStrings(items, 'bry')

    expect(results.map((r) => r.item)).toContain('blueberry')
    expect(results[0].score).toBeLessThan(0.5) // Fuzzy score cap
  })

  it('respects limit parameter', () => {
    const results = fuzzySearchStrings(items, '', 3)

    expect(results).toHaveLength(3)
  })

  it('returns matched character indices', () => {
    const results = fuzzySearchStrings(['apple'], 'apl')

    expect(results[0].indices).toEqual([0, 1, 3]) // a, p, l positions
  })

  it('filters out non-matching items', () => {
    const results = fuzzySearchStrings(items, 'xyz')

    expect(results).toHaveLength(0)
  })

  it('sorts by score descending', () => {
    const results = fuzzySearchStrings(items, 'a')

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score)
    }
  })

  it('trims query whitespace', () => {
    const results = fuzzySearchStrings(items, '  apple  ')

    expect(results[0].item).toBe('apple')
  })
})

describe('fuzzySearch (objects)', () => {
  interface Item {
    name: string
    description: string
    id: number
  }

  const items: Item[] = [
    { name: 'code-review', description: 'Review code changes', id: 1 },
    { name: 'code-simplifier', description: 'Simplify complex code', id: 2 },
    { name: 'git-release', description: 'Create releases', id: 3 },
    { name: 'feature-dev', description: 'Develop new features', id: 4 },
    { name: 'test-driven', description: 'Write tests first', id: 5 }
  ]

  it('searches in default keys (name and description)', () => {
    const results = fuzzySearch(items, 'code')

    expect(results.map((r) => r.item.name)).toContain('code-review')
    expect(results.map((r) => r.item.name)).toContain('code-simplifier')
  })

  it('matches in description', () => {
    const results = fuzzySearch(items, 'releases')

    expect(results[0].item.name).toBe('git-release')
    expect(results[0].matchedKey).toBe('description')
  })

  it('uses custom keys', () => {
    const results = fuzzySearch(items, 'code', { keys: ['name'] })

    // Should only find items with 'code' in name, not description
    expect(results.every((r) => r.matchedKey === 'name')).toBe(true)
  })

  it('respects threshold option', () => {
    const lowThreshold = fuzzySearch(items, 'x', { threshold: 0 })
    const highThreshold = fuzzySearch(items, 'x', { threshold: 0.5 })

    expect(lowThreshold.length).toBeGreaterThanOrEqual(highThreshold.length)
  })

  it('respects limit option', () => {
    const results = fuzzySearch(items, '', { limit: 2 })

    expect(results).toHaveLength(2)
  })

  it('returns best match across keys', () => {
    const testItems = [
      { name: 'foo', description: 'bar' },
      { name: 'bar', description: 'foo' }
    ]

    const results = fuzzySearch(testItems, 'foo')

    // Both should match, but one matches on name (same position)
    expect(results).toHaveLength(2)
  })

  it('handles word boundary matching (acronym-style)', () => {
    const results = fuzzySearch(items, 'cr')

    // 'cr' should match 'code-review' at word boundaries (c-ode, r-eview)
    const codeReview = results.find((r) => r.item.name === 'code-review')
    expect(codeReview).toBeDefined()
    expect(codeReview!.score).toBeGreaterThan(0.6)
  })

  it('skips non-string property values', () => {
    const results = fuzzySearch(items, '1', { keys: ['id', 'name'] })

    // id is number, should be skipped
    expect(results.every((r) => r.matchedKey === 'name')).toBe(true)
  })

  it('returns matchedIndices for highlighting', () => {
    const results = fuzzySearch(items, 'code')

    expect(results[0].matchedIndices).toBeDefined()
    expect(results[0].matchedIndices.length).toBeGreaterThan(0)
  })

  it('sorts by score then by name', () => {
    const testItems = [
      { name: 'zebra', description: 'test' },
      { name: 'alpha', description: 'test' }
    ]

    const results = fuzzySearch(testItems, 'test')

    // Same score from description match, should sort by name
    expect(results[0].item.name).toBe('alpha')
    expect(results[1].item.name).toBe('zebra')
  })
})

describe('scoring behavior', () => {
  it('ranks exact match > prefix > contains > fuzzy', () => {
    const items = ['test', 'testing', 'contest', 'tset']

    const results = fuzzySearchStrings(items, 'test')

    expect(results[0].item).toBe('test') // exact
    expect(results[1].item).toBe('testing') // prefix
    expect(results[2].item).toBe('contest') // contains
  })

  it('gives position bonus for earlier matches', () => {
    const items = ['atest', 'testb']

    const results = fuzzySearchStrings(items, 'test')

    // 'testb' has earlier position, should score higher
    expect(results[0].item).toBe('testb')
  })

  it('gives consecutive bonus for fuzzy matches', () => {
    const items = ['abcdef', 'aXbXcXdXeXf']

    const results = fuzzySearchStrings(items, 'abcdef')

    // Both match all characters, but first has consecutive matches
    expect(results[0].item).toBe('abcdef')
  })
})
