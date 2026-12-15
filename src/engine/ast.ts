/**
 * Abstract syntax tree for a regular expression.
 *
 * The six textbook constructors (∅, ε, a, R|S, RS, R*) plus two common
 * shorthands (R+ = RR*, R? = R|ε).
 */
export type Regex =
  | { kind: 'empty' } // ∅  : the empty language
  | { kind: 'eps' } // ε  : the language { "" }
  | { kind: 'sym'; ch: string } // a  : the language { "a" }
  | { kind: 'union'; left: Regex; right: Regex } // R | S
  | { kind: 'concat'; left: Regex; right: Regex } // R S
  | { kind: 'star'; child: Regex } // R*
  | { kind: 'plus'; child: Regex } // R+  (one or more)
  | { kind: 'opt'; child: Regex } // R?  (zero or one)

/** Every input symbol used in the expression, sorted. */
export function alphabetOf(r: Regex): string[] {
  const out = new Set<string>()
  const walk = (n: Regex): void => {
    switch (n.kind) {
      case 'sym':
        out.add(n.ch)
        return
      case 'union':
      case 'concat':
        walk(n.left)
        walk(n.right)
        return
      case 'star':
      case 'plus':
      case 'opt':
        walk(n.child)
        return
      default:
        return
    }
  }
  walk(r)
  return [...out].sort()
}

/** Number of nodes in the tree. */
export function sizeOf(r: Regex): number {
  switch (r.kind) {
    case 'union':
    case 'concat':
      return 1 + sizeOf(r.left) + sizeOf(r.right)
    case 'star':
    case 'plus':
    case 'opt':
      return 1 + sizeOf(r.child)
    default:
      return 1
  }
}

const PREC: Record<Regex['kind'], number> = {
  union: 1,
  concat: 2,
  star: 3,
  plus: 3,
  opt: 3,
  sym: 4,
  eps: 4,
  empty: 4,
}

/**
 * Print the tree back as a regex with only the parentheses that are needed.
 * `unionOp` is '+' for textbook notation or '|' for programmer notation.
 */
export function print(r: Regex, unionOp: '+' | '|' = '|'): string {
  const wrap = (child: Regex, min: number) => {
    const s = print(child, unionOp)
    return PREC[child.kind] < min ? `(${s})` : s
  }
  switch (r.kind) {
    case 'empty':
      return '∅'
    case 'eps':
      return 'ε'
    case 'sym':
      return /[A-Za-z0-9]/.test(r.ch) ? r.ch : `\\${r.ch}`
    case 'union':
      return `${wrap(r.left, 1)}${unionOp}${wrap(r.right, 1)}`
    case 'concat':
      return `${wrap(r.left, 2)}${wrap(r.right, 2)}`
    case 'star':
      return `${wrap(r.child, 4)}*`
    case 'plus':
      // With '+' meaning union, "one or more" is written R R*.
      return unionOp === '+' ? `${wrap(r.child, 4)}${wrap(r.child, 4)}*` : `${wrap(r.child, 4)}+`
    case 'opt':
      return `${wrap(r.child, 4)}?`
  }
}
