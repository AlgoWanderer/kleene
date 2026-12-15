import { subsetConstruction, type DFA } from './dfa'
import type { NFA } from './nfa'

export interface Samples {
  accepted: string[]
  rejected: string[]
  /** True if the search stopped early because it hit the work limit. */
  truncated: boolean
}

/**
 * List strings up to `maxLen` in shortlex order (shorter first, then
 * alphabetical) and sort them into accepted / rejected, keeping at most
 * `limit` of each. Walks the DFA breadth-first so each string costs O(1).
 */
export function sampleStrings(dfa: DFA, maxLen = 6, limit = 24, budget = 60000): Samples {
  const accepted: string[] = []
  const rejected: string[] = []
  let frontier: Array<[string, number]> = [['', dfa.start]]
  let work = 0
  let truncated = false
  for (let len = 0; len <= maxLen && frontier.length; len++) {
    const next: Array<[string, number]> = []
    for (const [s, q] of frontier) {
      if (dfa.states[q].accepting) {
        if (accepted.length < limit) accepted.push(s)
      } else if (rejected.length < limit) rejected.push(s)
      if (len === maxLen) continue
      dfa.alphabet.forEach((a, ai) => next.push([s + a, dfa.trans[q][ai]]))
      work += dfa.alphabet.length
    }
    if (accepted.length >= limit && rejected.length >= limit) break
    if (work > budget) {
      truncated = true
      break
    }
    frontier = next
  }
  return { accepted, rejected, truncated }
}

/** Does the DFA accept no strings at all? */
export function isEmptyLanguage(dfa: DFA): boolean {
  return dfa.states[dfa.start].dead
}

/** Does it accept infinitely many strings? True iff a live state sits on a cycle. */
export function isInfinite(dfa: DFA): boolean {
  const n = dfa.states.length
  const live = (q: number) => !dfa.states[q].dead
  // DFS cycle detection restricted to live states reachable from start.
  const color = new Array<number>(n).fill(0) // 0 white, 1 on stack, 2 done
  const visit = (q: number): boolean => {
    color[q] = 1
    for (const to of dfa.trans[q]) {
      if (!live(to)) continue
      if (color[to] === 1) return true
      if (color[to] === 0 && visit(to)) return true
    }
    color[q] = 2
    return false
  }
  return live(dfa.start) && visit(dfa.start)
}

export type CompareResult =
  | { equivalent: true; alphabet: string[] }
  | { equivalent: false; alphabet: string[]; witness: string; acceptedBy: 'first' | 'second' }

/**
 * Decide L(A) = L(B). Build both DFAs over the union of the two alphabets,
 * then search the product automaton breadth-first for a pair of states where
 * exactly one accepts. BFS makes the witness a shortest one.
 */
export function compareLanguages(a: NFA, b: NFA): CompareResult {
  const alphabet = [...new Set([...a.alphabet, ...b.alphabet])].sort()
  const da = subsetConstruction(a, alphabet).dfa
  const db = subsetConstruction(b, alphabet).dfa
  const key = (p: number, q: number) => p * db.states.length + q
  const parent = new Map<number, { prev: number; sym: string } | null>()
  const queue: Array<[number, number]> = [[da.start, db.start]]
  parent.set(key(da.start, db.start), null)
  while (queue.length) {
    const [p, q] = queue.shift()!
    const accA = da.states[p].accepting
    const accB = db.states[q].accepting
    if (accA !== accB) {
      let witness = ''
      let k: number = key(p, q)
      for (let link = parent.get(k); link; link = parent.get(k)) {
        witness = link.sym + witness
        k = link.prev
      }
      return { equivalent: false, alphabet, witness, acceptedBy: accA ? 'first' : 'second' }
    }
    alphabet.forEach((sym, ai) => {
      const np = da.trans[p][ai]
      const nq = db.trans[q][ai]
      const nk = key(np, nq)
      if (!parent.has(nk)) {
        parent.set(nk, { prev: key(p, q), sym })
        queue.push([np, nq])
      }
    })
  }
  return { equivalent: true, alphabet }
}
