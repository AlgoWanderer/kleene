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
  traceDFA,
  traceNFA,
  type Regex,
} from './index'

const TEXTBOOK = { plus: 'union' } as const
const PROGRAMMER = { plus: 'oneOrMore' } as const

/** Translate our AST to a JavaScript RegExp source (the oracle). */
function toJs(r: Regex): string {
  switch (r.kind) {
    case 'empty':
      return '[^\\s\\S]'
    case 'eps':
      return '(?:)'
    case 'sym':
      return r.ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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

const CASES: Array<[string, typeof TEXTBOOK | typeof PROGRAMMER]> = [
  ['(a+b)*abb', TEXTBOOK],
  ['(a|b)*a(a|b)(a|b)', PROGRAMMER],
  ['a*b*', TEXTBOOK],
  ['(ab+ba)*', TEXTBOOK],
  ['(0+1)*00(0+1)*', TEXTBOOK],
  ['1*(01*01*)*', TEXTBOOK], // even number of 0s
  ['(a|b)+c?', PROGRAMMER],
  ['ε', TEXTBOOK],
  ['∅', TEXTBOOK],
  ['a∅*', TEXTBOOK],
  ['(a+ε)(b+ε)', TEXTBOOK],
  ['a.b.c+c.b.a', TEXTBOOK],
  ['((a*)*)*', TEXTBOOK],
  ['(aa)*+(aaa)*', TEXTBOOK],
]

describe('every stage agrees with JavaScript RegExp', () => {
  for (const [src, opts] of CASES) {
    it(src, () => {
      const res = compile(src, opts)
      if (!res.ok) throw res.error
      const { ast, nfa, subset, min } = res.pipeline
      const oracle = new RegExp(`^(?:${toJs(ast)})$`)
      const alphabet = [...nfa.alphabet, 'z'] // include a foreign symbol
      for (const s of allStrings(alphabet, 6)) {
        const want = oracle.test(s)
        expect(traceNFA(nfa, s).accepted, `NFA on "${s}"`).toBe(want)
        expect(dfaAccepts(subset.dfa, s), `DFA on "${s}"`).toBe(want)
        expect(dfaAccepts(min.dfa, s), `min DFA on "${s}"`).toBe(want)
        expect(traceDFA(min.dfa, s).accepted, `traceDFA on "${s}"`).toBe(want)
      }
    })
  }
})

describe('parser', () => {
  it('respects precedence: star > concat > union', () => {
    expect(print(parse('ab*|c', PROGRAMMER))).toBe('ab*|c')
    expect(parse('ab*', PROGRAMMER)).toEqual({
      kind: 'concat',
      left: { kind: 'sym', ch: 'a' },
      right: { kind: 'star', child: { kind: 'sym', ch: 'b' } },
    })
  })

  it('reads + as union or one-or-more depending on mode', () => {
    expect(parse('a+b', TEXTBOOK).kind).toBe('union')
    expect(parse('a+b', PROGRAMMER).kind).toBe('concat')
  })

  it('ignores whitespace and supports escapes', () => {
    expect(print(parse(' a  b ', TEXTBOOK))).toBe('ab')
    expect(parse('\\*', TEXTBOOK)).toEqual({ kind: 'sym', ch: '*' })
  })

  const bad: Array<[string, number]> = [
    ['', 0],
    ['(ab', 0],
    ['ab)', 2],
    ['*a', 0],
    ['a|', 2],
    ['a||b', 2],
    ['()', 1],
    ['.a', 0],
    ['a.', 2],
    ['a\\', 1],
  ]
  for (const [src, pos] of bad) {
    it(`rejects "${src}" at position ${pos}`, () => {
      try {
        parse(src, PROGRAMMER)
        expect.unreachable()
      } catch (e) {
        expect(e).toBeInstanceOf(RegexSyntaxError)
        expect((e as RegexSyntaxError).pos).toBe(pos)
      }
    })
  }
})

describe('constructions', () => {
  it('Thompson NFA for a single symbol has 2 states and 1 edge', () => {
    const n = thompson(parse('a'))
    expect(n.size).toBe(2)
    expect(n.edges).toEqual([{ from: 0, to: 1, label: 'a' }])
    expect(n.start).toBe(0)
  })

  it('Thompson NFA size is linear: at most 2 states per AST node', () => {
    const n = thompson(parse('(a+b)*abb'))
    expect(n.size).toBe(14)
  })

  it('(a+b)*abb minimises to the classic 4-state DFA', () => {
    const res = compile('(a+b)*abb', TEXTBOOK)
    if (!res.ok) throw res.error
    expect(res.pipeline.subset.dfa.states.length).toBe(5) // Dragon Book: A..E
    expect(res.pipeline.min.dfa.states.length).toBe(4)
  })

  it('n-th symbol from the end: DFA grows to 2^n states', () => {
    const res = compile('(a|b)*a(a|b)(a|b)', PROGRAMMER)
    if (!res.ok) throw res.error
    expect(res.pipeline.min.dfa.states.length).toBe(8)
  })

  it('subset DFA is complete and adds a ∅ trap only when needed', () => {
    const r1 = compile('ab', TEXTBOOK)
    const r2 = compile('(a+b)*', TEXTBOOK)
    if (!r1.ok || !r2.ok) throw new Error()
    expect(r1.pipeline.subset.dfa.states.some((s) => s.label === '∅')).toBe(true)
    expect(r2.pipeline.subset.dfa.states.some((s) => s.label === '∅')).toBe(false)
    for (const row of r1.pipeline.subset.dfa.trans) expect(row.length).toBe(2)
  })

  it('minimisation rounds end with a repeated partition', () => {
    const res = compile('(a+b)*abb', TEXTBOOK)
    if (!res.ok) throw res.error
    const r = res.pipeline.min.rounds
    expect(r[0].length).toBe(2)
    expect(r[r.length - 1].length).toBe(r[r.length - 2].length)
  })
})

describe('language questions', () => {
  const min = (src: string) => {
    const r = compile(src, TEXTBOOK)
    if (!r.ok) throw r.error
    return r.pipeline.min.dfa
  }

  it('samples in shortlex order', () => {
    const s = sampleStrings(min('a*b'), 4, 5)
    expect(s.accepted).toEqual(['b', 'ab', 'aab', 'aaab'])
    expect(s.rejected.slice(0, 4)).toEqual(['', 'a', 'aa', 'ba'])
  })

  it('emptiness and finiteness', () => {
    expect(isEmptyLanguage(min('∅'))).toBe(true)
    expect(isEmptyLanguage(min('a∅'))).toBe(true)
    expect(isEmptyLanguage(min('ε'))).toBe(false)
    expect(isInfinite(min('ab+ba'))).toBe(false)
    expect(isInfinite(min('ab*'))).toBe(true)
    expect(isInfinite(min('a∅*'))).toBe(false)
  })

  it('equivalence finds a shortest counterexample', () => {
    const eq = (x: string, y: string) => compareLanguages(thompson(parse(x)), thompson(parse(y)))
    expect(eq('(a+b)*', '(a*b*)*').equivalent).toBe(true)
    expect(eq('(ab)*a', 'a(ba)*').equivalent).toBe(true)
    const r = eq('a*', 'a*b*')
    expect(r.equivalent).toBe(false)
    if (!r.equivalent) {
      expect(r.witness).toBe('b')
      expect(r.acceptedBy).toBe('second')
    }
  })
})
