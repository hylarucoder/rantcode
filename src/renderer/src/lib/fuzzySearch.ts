/**
 * Fuzzy Search Module
 *
 * Provides intelligent fuzzy matching with score-based ranking.
 * Supports prefix matching, substring matching, and fuzzy character matching.
 */

export interface FuzzySearchOptions {
  /** Keys to search in objects, uses 'name' and 'description' by default */
  keys?: string[]
  /** Maximum results to return */
  limit?: number
  /** Minimum score threshold (0-1) */
  threshold?: number
}

export interface FuzzyMatch<T> {
  item: T
  score: number
  /** Which key matched */
  matchedKey: string
  /** Character indices that matched */
  matchedIndices: number[]
}

/**
 * Calculate fuzzy match score between query and target string.
 *
 * Scoring:
 * - Exact match: 1.0
 * - Prefix match: 0.9 + length bonus
 * - Word boundary match: 0.7 + position bonus
 * - Contains match: 0.5 + position bonus
 * - Fuzzy match: 0.3 + consecutive bonus
 */
function calculateMatchScore(
  query: string,
  target: string
): { score: number; indices: number[] } | null {
  const q = query.toLowerCase()
  const t = target.toLowerCase()

  // Exact match
  if (q === t) {
    return { score: 1.0, indices: Array.from({ length: t.length }, (_, i) => i) }
  }

  // Prefix match
  if (t.startsWith(q)) {
    const lengthBonus = (q.length / t.length) * 0.1
    return {
      score: 0.9 + lengthBonus,
      indices: Array.from({ length: q.length }, (_, i) => i)
    }
  }

  // Word boundary match (e.g., "cs" matches "code-simplifier" at word starts)
  const words = t.split(/[-_\s]+/)
  let wordMatchIndices: number[] = []
  let wordMatchCount = 0
  let currentOffset = 0
  let qIndex = 0

  for (const word of words) {
    if (qIndex < q.length && word.startsWith(q[qIndex])) {
      wordMatchIndices.push(currentOffset)
      qIndex++
      wordMatchCount++
    }
    currentOffset += word.length + 1 // +1 for separator
  }

  if (qIndex === q.length && wordMatchCount === q.length) {
    const positionBonus = (1 - wordMatchIndices[0] / t.length) * 0.1
    return { score: 0.7 + positionBonus, indices: wordMatchIndices }
  }

  // Contains match
  const containsIndex = t.indexOf(q)
  if (containsIndex !== -1) {
    const positionBonus = (1 - containsIndex / t.length) * 0.1
    return {
      score: 0.5 + positionBonus,
      indices: Array.from({ length: q.length }, (_, i) => containsIndex + i)
    }
  }

  // Fuzzy character match
  const indices: number[] = []
  let tIndex = 0
  let consecutiveBonus = 0
  let lastMatchIndex = -2

  for (const char of q) {
    let found = false
    while (tIndex < t.length) {
      if (t[tIndex] === char) {
        if (lastMatchIndex === tIndex - 1) {
          consecutiveBonus += 0.02
        }
        indices.push(tIndex)
        lastMatchIndex = tIndex
        tIndex++
        found = true
        break
      }
      tIndex++
    }
    if (!found) {
      return null // No match
    }
  }

  // Base fuzzy score + consecutive bonus + coverage bonus
  const coverage = q.length / t.length
  const score = 0.3 + consecutiveBonus + coverage * 0.1

  return { score: Math.min(score, 0.49), indices } // Cap at 0.49 to stay below contains
}

/**
 * Perform fuzzy search on an array of items.
 */
export function fuzzySearch<T>(
  items: T[],
  query: string,
  options: FuzzySearchOptions = {}
): FuzzyMatch<T>[] {
  const { keys = ['name', 'description'], limit = 20, threshold = 0.1 } = options
  const q = query.trim()

  if (!q) {
    return items.slice(0, limit).map((item) => ({
      item,
      score: 0,
      matchedKey: '',
      matchedIndices: []
    }))
  }

  const results: FuzzyMatch<T>[] = []

  for (const item of items) {
    let bestMatch: { score: number; indices: number[]; key: string } | null = null

    for (const key of keys) {
      const value = (item as Record<string, unknown>)[key]
      if (typeof value !== 'string') continue

      const match = calculateMatchScore(q, value)
      if (match && match.score >= threshold) {
        if (!bestMatch || match.score > bestMatch.score) {
          bestMatch = { ...match, key }
        }
      }
    }

    if (bestMatch) {
      results.push({
        item,
        score: bestMatch.score,
        matchedKey: bestMatch.key,
        matchedIndices: bestMatch.indices
      })
    }
  }

  const getItemName = (value: unknown): string => {
    const name = (value as Record<string, unknown>).name
    return typeof name === 'string' ? name : ''
  }

  // Sort by score descending, then by name
  results.sort((a, b) => {
    if (Math.abs(a.score - b.score) > 0.01) {
      return b.score - a.score
    }
    const aName = getItemName(a.item)
    const bName = getItemName(b.item)
    return aName.localeCompare(bName)
  })

  return results.slice(0, limit)
}

/**
 * Simple string fuzzy search (for file paths, etc.)
 */
export function fuzzySearchStrings(
  items: string[],
  query: string,
  limit = 20
): { item: string; score: number; indices: number[] }[] {
  const q = query.trim()

  if (!q) {
    return items.slice(0, limit).map((item) => ({ item, score: 0, indices: [] }))
  }

  const results: { item: string; score: number; indices: number[] }[] = []

  for (const item of items) {
    const match = calculateMatchScore(q, item)
    if (match && match.score >= 0.1) {
      results.push({ item, score: match.score, indices: match.indices })
    }
  }

  results.sort((a, b) => {
    if (Math.abs(a.score - b.score) > 0.01) {
      return b.score - a.score
    }
    return a.item.localeCompare(b.item)
  })

  return results.slice(0, limit)
}
