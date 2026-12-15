import type { Regex } from './ast'

/**
 * What '+' means. Most TOC textbooks (Hopcroft & Ullman, the VTU syllabus)
 * write union as '+', e.g. (a+b)*. Programmers' regex uses '+' for
 * "one or more". '|' is always union.
 */
export type PlusMeaning = 'union' | 'oneOrMore'

export interface ParseOptions {
  plus: PlusMeaning
}

export class RegexSyntaxError extends Error {
  /** Index into the source string where the problem is. */
  pos: number
  constructor(message: string, pos: number) {
    super(message)
    this.name = 'RegexSyntaxError'
    this.pos = pos
  }
}

type TokType = 'sym' | 'eps' | 'empty' | 'union' | 'dot' | 'star' | 'plus' | 'opt' | 'lparen' | 'rparen'

interface Token {
  type: TokType
  ch: string
  pos: number
}

const EPS_CHARS = new Set(['ε', 'ϵ', 'λ'])
const EMPTY_CHARS = new Set(['∅', 'Ø', 'φ', 'ϕ'])

/** Lexer: turns the source string into tokens. Whitespace is ignored. */
export function tokenize(src: string, opts: ParseOptions): Token[] {
  const out: Token[] = []
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (/\s/.test(c)) continue
    const tok = (type: TokType, ch = c): void => {
      out.push({ type, ch, pos: i })
    }
    if (c === '\\') {
      if (i + 1 >= src.length) throw new RegexSyntaxError('A "\\" must be followed by the symbol it escapes', i)
      out.push({ type: 'sym', ch: src[i + 1], pos: i })
      i++
    } else if (c === '|') tok('union')
    else if (c === '+') tok(opts.plus === 'union' ? 'union' : 'plus')
    else if (c === '.') tok('dot')
    else if (c === '*') tok('star')
    else if (c === '?') tok('opt')
    else if (c === '(') tok('lparen')
    else if (c === ')') tok('rparen')
    else if (EPS_CHARS.has(c)) tok('eps')
    else if (EMPTY_CHARS.has(c)) tok('empty')
    else tok('sym')
  }
  return out
}

/**
 * Recursive-descent parser. Grammar, lowest precedence first:
 *
 *   union   := concat ( ('|' | '+') concat )*
 *   concat  := postfix ( '.'? postfix )*
 *   postfix := atom ( '*' | '+' | '?' )*
 *   atom    := symbol | 'ε' | '∅' | '(' union ')'
 *
 * So  ab*|c  parses as  (a(b*))|c.
 */
export function parse(src: string, opts: ParseOptions = { plus: 'union' }): Regex {
  const toks = tokenize(src, opts)
  let i = 0
  const peek = (): Token | undefined => toks[i]
  const endPos = src.length

  const describe = (t: Token): string =>
    t.type === 'union' ? 'union operator' : t.type === 'rparen' ? '")"' : `"${t.ch}"`

  function parseUnion(): Regex {
    let left = parseConcat()
    while (peek()?.type === 'union') {
      i++
      const right = parseConcat()
      left = { kind: 'union', left, right }
    }
    return left
  }

  function startsAtom(t: Token | undefined): boolean {
    return !!t && (t.type === 'sym' || t.type === 'eps' || t.type === 'empty' || t.type === 'lparen')
  }

  function parseConcat(): Regex {
    const items: Regex[] = []
    for (;;) {
      const t = peek()
      if (t?.type === 'dot') {
        if (items.length === 0) throw new RegexSyntaxError('"." (concatenation) needs an expression on its left', t.pos)
        i++
        if (!startsAtom(peek()))
          throw new RegexSyntaxError('"." (concatenation) needs an expression on its right', peek()?.pos ?? endPos)
        continue
      }
      if (!startsAtom(t)) break
      items.push(parsePostfix())
    }
    if (items.length === 0) {
      const t = peek()
      if (!t) throw new RegexSyntaxError('Expected a symbol here; write ε for the empty string', endPos)
      if (t.type === 'star' || t.type === 'plus' || t.type === 'opt')
        throw new RegexSyntaxError(`"${t.ch}" has nothing before it to apply to`, t.pos)
      throw new RegexSyntaxError(`Expected a symbol before ${describe(t)}; write ε for the empty string`, t.pos)
    }
    return items.reduce((left, right) => ({ kind: 'concat', left, right }))
  }

  function parsePostfix(): Regex {
    let node = parseAtom()
    for (;;) {
      const t = peek()
      if (t?.type === 'star') node = { kind: 'star', child: node }
      else if (t?.type === 'plus') node = { kind: 'plus', child: node }
      else if (t?.type === 'opt') node = { kind: 'opt', child: node }
      else break
      i++
    }
    return node
  }

  function parseAtom(): Regex {
    const t = toks[i++]
    switch (t.type) {
      case 'sym':
        return { kind: 'sym', ch: t.ch }
      case 'eps':
        return { kind: 'eps' }
      case 'empty':
        return { kind: 'empty' }
      case 'lparen': {
        const inner = parseUnion()
        const close = toks[i]
        if (close?.type !== 'rparen') throw new RegexSyntaxError('This "(" is never closed', t.pos)
        i++
        return inner
      }
      default:
        // startsAtom() guards every call, so this is unreachable.
        throw new RegexSyntaxError(`Unexpected ${describe(t)}`, t.pos)
    }
  }

  if (toks.length === 0) throw new RegexSyntaxError('Type a regular expression (use ε for the empty string)', 0)
  const tree = parseUnion()
  const rest = peek()
  if (rest) {
    if (rest.type === 'rparen') throw new RegexSyntaxError('This ")" has no matching "("', rest.pos)
    throw new RegexSyntaxError(`Unexpected ${describe(rest)}`, rest.pos)
  }
  return tree
}
