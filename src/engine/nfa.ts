import { alphabetOf, type Regex } from './ast'

/** A transition. `label === null` is an ε-move. */
export interface Edge {
  from: number
  to: number
  label: string | null
}

/**
 * ε-NFA in the shape Thompson's construction produces:
 * one start state, one accepting state, states numbered 0..size-1.
 */
export interface NFA {
  size: number
  start: number
  accept: number
  edges: Edge[]
  alphabet: string[]
}

interface Fragment {
  start: number
  accept: number
}

/**
 * Thompson's construction. Each AST node becomes a small fragment with
 * exactly one entry and one exit; fragments are glued with ε-moves.
 *
 *   a     : s --a--> f
 *   ε     : s --ε--> f
 *   ∅     : s        f          (no path at all)
 *   R S   : R.f --ε--> S.s
 *   R | S : s --ε--> R.s, S.s ;  R.f, S.f --ε--> f
 *   R*    : s --ε--> R.s, f ;    R.f --ε--> R.s, f
 *   R+    : like R* without s --ε--> f
 *   R?    : like R* without R.f --ε--> R.s
 */
export function thompson(re: Regex): NFA {
  let size = 0
  const edges: Edge[] = []
  const state = () => size++
  const eps = (from: number, to: number) => edges.push({ from, to, label: null })

  const build = (r: Regex): Fragment => {
    switch (r.kind) {
      case 'empty': {
        const s = state()
        const f = state()
        return { start: s, accept: f }
      }
      case 'eps': {
        const s = state()
        const f = state()
        eps(s, f)
        return { start: s, accept: f }
      }
      case 'sym': {
        const s = state()
        const f = state()
        edges.push({ from: s, to: f, label: r.ch })
        return { start: s, accept: f }
      }
      case 'concat': {
        const a = build(r.left)
        const b = build(r.right)
        eps(a.accept, b.start)
        return { start: a.start, accept: b.accept }
      }
      case 'union': {
        const s = state()
        const a = build(r.left)
        const b = build(r.right)
        const f = state()
        eps(s, a.start)
        eps(s, b.start)
        eps(a.accept, f)
        eps(b.accept, f)
        return { start: s, accept: f }
      }
      case 'star':
      case 'plus':
      case 'opt': {
        const s = state()
        const c = build(r.child)
        const f = state()
        eps(s, c.start)
        if (r.kind !== 'plus') eps(s, f)
        if (r.kind !== 'opt') eps(c.accept, c.start)
        eps(c.accept, f)
        return { start: s, accept: f }
      }
    }
  }

  const frag = build(re)
  return renumber({ size, start: frag.start, accept: frag.accept, edges, alphabet: alphabetOf(re) })
}

/**
 * Renumber states in breadth-first order from the start state so the
 * diagram reads q0, q1, q2 ... left to right. Unreachable states (only
 * possible with ∅) keep their relative order at the end.
 */
function renumber(nfa: NFA): NFA {
  const out = outEdges(nfa)
  const order: number[] = []
  const seen = new Set<number>([nfa.start])
  const queue = [nfa.start]
  while (queue.length) {
    const q = queue.shift()!
    order.push(q)
    for (const e of out[q]) {
      if (!seen.has(e.to)) {
        seen.add(e.to)
        queue.push(e.to)
      }
    }
  }
  for (let q = 0; q < nfa.size; q++) if (!seen.has(q)) order.push(q)
  const map = new Array<number>(nfa.size)
  order.forEach((old, idx) => (map[old] = idx))
  return {
    ...nfa,
    start: map[nfa.start],
    accept: map[nfa.accept],
    edges: nfa.edges.map((e) => ({ from: map[e.from], to: map[e.to], label: e.label })),
  }
}

/** Adjacency list: outgoing edges per state. */
export function outEdges(nfa: NFA): Edge[][] {
  const out: Edge[][] = Array.from({ length: nfa.size }, () => [])
  for (const e of nfa.edges) out[e.from].push(e)
  return out
}

/** ε-closure: every state reachable from `states` using only ε-moves. Sorted. */
export function epsilonClosure(nfa: NFA, states: Iterable<number>, out = outEdges(nfa)): number[] {
  const seen = new Set<number>(states)
  const stack = [...seen]
  while (stack.length) {
    const q = stack.pop()!
    for (const e of out[q]) {
      if (e.label === null && !seen.has(e.to)) {
        seen.add(e.to)
        stack.push(e.to)
      }
    }
  }
  return [...seen].sort((a, b) => a - b)
}

/** move(T, a): states reachable from some state in T by one a-transition. Sorted. */
export function move(nfa: NFA, states: Iterable<number>, symbol: string, out = outEdges(nfa)): number[] {
  const res = new Set<number>()
  for (const q of states) for (const e of out[q]) if (e.label === symbol) res.add(e.to)
  return [...res].sort((a, b) => a - b)
}
