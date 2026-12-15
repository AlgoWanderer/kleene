/**
 * Independent verification. Nothing here trusts the engine's own answers:
 * results are checked against JavaScript's RegExp, against hand-written
 * predicates for textbook languages, and against a second minimisation
 * algorithm (table filling) written only for this test.
 */
import { describe, expect, it } from 'vitest'
import {
  compareLanguages,
  compile,
  dfaAccepts,
  isEmptyLanguage,
  isInfinite,
  parse,
  print,
  RegexSyntaxError,
  sampleStrings,
  thompson,
  traceNFA,
  type DFA,
  type Regex,
} from './index'

// ── helpers ────────────────────────────────────────────────────────────

/** Deterministic PRNG (mulberry32) so failures are reproducible. */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomRegex(rand: () => number, depth: number, alphabet: string[]): Regex {
  const pick = rand()
  if (depth === 0 || pick < 0.25) {
    const r = rand()
    if (r < 0.06) return { kind: 'eps' }
    if (r < 0.09) return { kind: 'empty' }
    return { kind: 'sym', ch: alphabet[Math.floor(rand() * alphabet.length)] }
  }
  const k = rand()
  const sub = () => randomRegex(rand, depth - 1, alphabet)
  if (k < 0.3) return { kind: 'union', left: sub(), right: sub() }
  if (k < 0.65) return { kind: 'concat', left: sub(), right: sub() }
  if (k < 0.82) return { kind: 'star', child: sub() }
  if (k < 0.92) return { kind: 'plus', child: sub() }
  return { kind: 'opt', child: sub() }
}

function toJs(r: Regex): string {
  switch (r.kind) {
    case 'empty':
      return '[^\\s\\S]'
    case 'eps':
      return '(?:)'
    case 'sym':
      return r.ch
    case 'union':
      return `(?:${toJs(r.left)}|${toJs(r.right)})`
    case 'concat':
      return `(?:${toJs(r.left)}${toJs(r.right)})`
    case 'star':
      return `(?:${toJs(r.child)})*`
    case 'plus':
      return `(?:${toJs(r.child)})+`
    case 'opt':
      return `(?:${toJs(r.child)})?`
  }
}

function allStrings(alphabet: string[], maxLen: number): string[] {
  const out = ['']
  let layer = ['']
  for (let n = 1; n <= maxLen; n++) {
    layer = layer.flatMap((s) => alphabet.map((a) => s + a))
    out.push(...layer)
  }
  return out
}

/**
 * Table-filling (Myhill–Nerode) algorithm, independent of minimize.ts.
 * Returns pairs of reachable states that are NOT distinguishable.
 */
function equivalentPairs(dfa: DFA): Array<[number, number]> {
  const n = dfa.states.length
  const marked = Array.from({ length: n }, () => new Array<boolean>(n).fill(false))
  for (let p = 0; p < n; p++)
    for (let q = 0; q < n; q++) if (dfa.states[p].accepting !== dfa.states[q].accepting) marked[p][q] = true
  let changed = true
  while (changed) {
    changed = false
    for (let p = 0; p < n; p++)
      for (let q = 0; q < n; q++) {
        if (marked[p][q]) continue
        if (dfa.trans[p].some((tp, ai) => marked[tp][dfa.trans[q][ai]])) {
          marked[p][q] = true
          changed = true
        }
      }
  }
  const pairs: Array<[number, number]> = []
  for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) if (!marked[p][q]) pairs.push([p, q])
  return pairs
}

function reachableCount(dfa: DFA): number {
  const seen = new Set([dfa.start])
  const stack = [dfa.start]
  while (stack.length) for (const t of dfa.trans[stack.pop()!]) if (!seen.has(t)) (seen.add(t), stack.push(t))
  return seen.size
}

// ── 1. random expressions vs RegExp ────────────────────────────────────

describe('300 random expressions agree with JavaScript RegExp', () => {
  const rand = rng(20261215)
  const alphabet = ['a', 'b', 'c']
  const strings = allStrings([...alphabet, 'd'], 5) // 'd' is outside every alphabet
  for (let i = 0; i < 300; i++) {
    const ast = randomRegex(rand, 1 + Math.floor(rand() * 4), alphabet)
    // Go through the text form, so the parser is tested too.
    const src = print(ast, '|')
    it(`#${i}  ${src}`, () => {
      const res = compile(src, { plus: 'oneOrMore' })
      if (!res.ok) throw res.error
      const { nfa, subset, min } = res.pipeline
      const oracle = new RegExp(`^(?:${toJs(ast)})$`)
      for (const s of strings) {
        const want = oracle.test(s)
        if (traceNFA(nfa, s).accepted !== want) throw new Error(`NFA wrong on "${s}"`)
        if (dfaAccepts(subset.dfa, s) !== want) throw new Error(`DFA wrong on "${s}"`)
        if (dfaAccepts(min.dfa, s) !== want) throw new Error(`min DFA wrong on "${s}"`)
      }
      // Minimal really means minimal: every state reachable, no two equivalent.
      expect(reachableCount(min.dfa)).toBe(min.dfa.states.length)
      expect(equivalentPairs(min.dfa)).toEqual([])
      // Never more states than the DFA it came from.
      expect(min.dfa.states.length).toBeLessThanOrEqual(subset.dfa.states.length)
      // Thompson: at most 2 states per operator/leaf.
      expect(nfa.size).toBeLessThanOrEqual(2 * src.length + 2)
    })
  }
})

describe('textbook notation reads the same as programmer notation', () => {
  const rand = rng(7)
  for (let i = 0; i < 100; i++) {
    const ast = randomRegex(rand, 3, ['a', 'b'])
    it(`#${i}`, () => {
      const a = thompson(parse(print(ast, '|'), { plus: 'oneOrMore' }))
      const b = thompson(parse(print(ast, '+'), { plus: 'union' }))
      expect(compareLanguages(a, b).equivalent).toBe(true)
    })
  }
})

// ── 2. textbook languages vs plain-English rules ───────────────────────

const count = (s: string, ch: string) => [...s].filter((c) => c === ch).length

const TEXTBOOK: Array<{ re: string; says: string; rule: (s: string) => boolean; alphabet: string[]; minStates: number }> = [
  { re: '(a+b)*abb', says: 'ends in abb', rule: (s) => s.endsWith('abb'), alphabet: ['a', 'b'], minStates: 4 },
  { re: '1*(01*01*)*', says: 'even number of 0s', rule: (s) => count(s, '0') % 2 === 0, alphabet: ['0', '1'], minStates: 2 },
  { re: '(0+1)*00(0+1)*', says: 'contains 00', rule: (s) => s.includes('00'), alphabet: ['0', '1'], minStates: 3 },
  { re: '(0+1)*1(0+1)', says: '2nd symbol from the end is 1', rule: (s) => s.length >= 2 && s[s.length - 2] === '1', alphabet: ['0', '1'], minStates: 4 },
  { re: '((a+b)(a+b)(a+b))*', says: 'length divisible by 3', rule: (s) => s.length % 3 === 0, alphabet: ['a', 'b'], minStates: 3 },
  { re: 'a*b*', says: 'all a’s before all b’s', rule: (s) => !s.includes('ba'), alphabet: ['a', 'b'], minStates: 3 },
  {
    re: '(aa+bb+(ab+ba)(aa+bb)*(ab+ba))*',
    says: 'even a’s and even b’s',
    rule: (s) => count(s, 'a') % 2 === 0 && count(s, 'b') % 2 === 0,
    alphabet: ['a', 'b'],
    minStates: 4,
  },
  {
    re: '(0+1(01*0)*1)*',
    says: 'binary number divisible by 3',
    rule: (s) => s === '' || parseInt(s, 2) % 3 === 0,
    alphabet: ['0', '1'],
    minStates: 3,
  },
  { re: '(b+ab)*(a+ε)', says: 'no two a’s in a row', rule: (s) => !s.includes('aa'), alphabet: ['a', 'b'], minStates: 3 },
  { re: 'b*ab*ab*', says: 'exactly two a’s', rule: (s) => count(s, 'a') === 2, alphabet: ['a', 'b'], minStates: 4 },
  { re: '(a+b)(a+b)?(a+b)?', says: 'length 1 to 3', rule: (s) => s.length >= 1 && s.length <= 3, alphabet: ['a', 'b'], minStates: 5 },
  { re: 'a(a+b)*a+b(a+b)*b+a+b', says: 'starts and ends with same symbol', rule: (s) => s.length > 0 && s[0] === s[s.length - 1], alphabet: ['a', 'b'], minStates: 5 },
]

describe('textbook languages match their English description', () => {
  for (const t of TEXTBOOK) {
    it(`${t.re}  (${t.says})`, () => {
      const res = compile(t.re, { plus: 'union' })
      if (!res.ok) throw res.error
      const { nfa, min } = res.pipeline
      for (const s of allStrings(t.alphabet, 10)) {
        const want = t.rule(s)
        if (dfaAccepts(min.dfa, s) !== want) throw new Error(`min DFA wrong on "${s}"`)
        if (traceNFA(nfa, s).accepted !== want) throw new Error(`NFA wrong on "${s}"`)
      }
      expect(min.dfa.states.length).toBe(t.minStates)
    })
  }
})

// ── 3. equivalence checker vs brute force ──────────────────────────────

describe('equivalence checker agrees with brute force on 150 random pairs', () => {
  const rand = rng(99)
  const strings = allStrings(['a', 'b'], 7)
  for (let i = 0; i < 150; i++) {
    const x = randomRegex(rand, 3, ['a', 'b'])
    const y = randomRegex(rand, 3, ['a', 'b'])
    it(`#${i}  ${print(x)}  vs  ${print(y)}`, () => {
      const r = compareLanguages(thompson(x), thompson(y))
      const ox = new RegExp(`^(?:${toJs(x)})$`)
      const oy = new RegExp(`^(?:${toJs(y)})$`)
      const differ = strings.filter((s) => ox.test(s) !== oy.test(s))
      if (r.equivalent) {
        expect(differ).toEqual([])
      } else {
        // The witness really separates them, is accepted by the side it names,
        // and nothing shorter separates them.
        expect(ox.test(r.witness)).not.toBe(oy.test(r.witness))
        expect(r.acceptedBy === 'first' ? ox.test(r.witness) : oy.test(r.witness)).toBe(true)
        if (differ.length) expect(r.witness.length).toBe(differ[0].length)
      }
    })
  }
})

// ── 4. language questions vs brute force ───────────────────────────────

describe('samples, emptiness and finiteness agree with brute force', () => {
  const rand = rng(4242)
  for (let i = 0; i < 100; i++) {
    const ast = randomRegex(rand, 3, ['a', 'b'])
    it(`#${i}  ${print(ast)}`, () => {
      const res = compile(print(ast), { plus: 'oneOrMore' })
      if (!res.ok) throw res.error
      const dfa = res.pipeline.min.dfa
      const oracle = new RegExp(`^(?:${toJs(ast)})$`)
      const sigma = dfa.alphabet.length ? dfa.alphabet : ['a']
      const all = allStrings(dfa.alphabet, 5)
      const s = sampleStrings(dfa, 5, 1000)
      expect(s.accepted).toEqual(all.filter((x) => oracle.test(x)))
      expect(s.rejected).toEqual(all.filter((x) => !oracle.test(x)))
      // n = number of states: a non-empty language has a member shorter than n,
      // and an infinite one has a member with length in [n, 2n).
      const n = dfa.states.length
      const members = allStrings(sigma, 2 * n).filter((x) => oracle.test(x))
      expect(isEmptyLanguage(dfa)).toBe(members.length === 0)
      expect(isInfinite(dfa)).toBe(members.some((x) => x.length >= n))
    })
  }
})

// ── 5. hostile input never crashes ─────────────────────────────────────

describe('parser fuzz: 2000 random strings either parse or give a positioned error', () => {
  const rand = rng(1)
  const chars = ['a', 'b', '(', ')', '*', '+', '|', '?', '.', 'ε', '∅', ' ', '\\']
  it('no unexpected exceptions', () => {
    for (let i = 0; i < 2000; i++) {
      const len = Math.floor(rand() * 10)
      const src = Array.from({ length: len }, () => chars[Math.floor(rand() * chars.length)]).join('')
      for (const plus of ['union', 'oneOrMore'] as const) {
        const res = compile(src, { plus })
        if (!res.ok) {
          expect(res.error).toBeInstanceOf(RegexSyntaxError)
          expect(res.error.pos).toBeGreaterThanOrEqual(0)
          expect(res.error.pos).toBeLessThanOrEqual(src.length)
        }
      }
    }
  })
})

describe('edge cases', () => {
  const minOf = (src: string) => {
    const r = compile(src, { plus: 'union' })
    if (!r.ok) throw r.error
    return r.pipeline.min.dfa
  }

  it('ε accepts only the empty string', () => {
    const d = minOf('ε')
    expect(dfaAccepts(d, '')).toBe(true)
    expect(dfaAccepts(d, 'a')).toBe(false)
  })

  it('∅ accepts nothing, ∅* accepts only ε', () => {
    expect(dfaAccepts(minOf('∅'), '')).toBe(false)
    expect(dfaAccepts(minOf('∅*'), '')).toBe(true)
  })

  it('a(∅) is empty; a+∅ is just a', () => {
    expect(isEmptyLanguage(minOf('a∅'))).toBe(true)
    expect(compareLanguages(thompson(parse('a+∅')), thompson(parse('a'))).equivalent).toBe(true)
  })

  it('nested stars collapse: ((a*)*)* has one state', () => {
    expect(minOf('((a*)*)*').states.length).toBe(1)
  })

  it('escaped operators are plain symbols', () => {
    const d = minOf('\\*\\+')
    expect(dfaAccepts(d, '*+')).toBe(true)
    expect(dfaAccepts(d, '')).toBe(false)
  })

  it('digits and uppercase work as symbols', () => {
    const d = minOf('(0+A)*Z')
    expect(dfaAccepts(d, '0A0Z')).toBe(true)
    expect(dfaAccepts(d, 'a')).toBe(false)
  })

  it('a long expression stays fast', () => {
    const t = performance.now()
    const r = compile('(a+b)*a(a+b)(a+b)(a+b)(a+b)(a+b)(a+b)(a+b)', { plus: 'union' })
    if (!r.ok) throw r.error
    expect(r.pipeline.min.dfa.states.length).toBe(256) // 2^8
    expect(performance.now() - t).toBeLessThan(3000)
  })
})
