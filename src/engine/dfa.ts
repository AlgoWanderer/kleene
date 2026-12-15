import { epsilonClosure, move, outEdges, type NFA } from './nfa'

export interface DFAState {
  id: number
  /** Display name: A, B, C ... ; '∅' for the empty-set state. */
  label: string
  /** Which NFA states this DFA state stands for (subset construction), or
   *  which DFA states were merged into it (minimisation). */
  members: number[]
  accepting: boolean
  /** A trap: not accepting, and no accepting state is reachable from it. */
  dead: boolean
}

/** A complete DFA: trans[state][symbolIndex] is always a valid state id. */
export interface DFA {
  alphabet: string[]
  states: DFAState[]
  start: number
  trans: number[][]
}

/** One cell of the subset-construction table. */
export interface SubsetStep {
  from: number
  symbol: string
  moved: number[] // move(T, a)
  closure: number[] // ε-closure(move(T, a))
  to: number
}

export interface SubsetResult {
  dfa: DFA
  /** ε-closure of the NFA start state, the DFA's start state. */
  startClosure: number[]
  steps: SubsetStep[]
}

/** 0 → A, 25 → Z, 26 → AA ... */
export function letterName(i: number): string {
  let s = ''
  let n = i
  do {
    s = String.fromCharCode(65 + (n % 26)) + s
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return s
}

/**
 * Subset construction (powerset construction). Each DFA state is the
 * ε-closure of a set of NFA states; only reachable subsets are built.
 * The empty set, if reached, becomes the trap state '∅' so the DFA is complete.
 *
 * `alphabet` defaults to the NFA's, but can be wider (used when comparing
 * two expressions over a shared alphabet).
 */
export function subsetConstruction(nfa: NFA, alphabet: string[] = nfa.alphabet): SubsetResult {
  const out = outEdges(nfa)
  const key = (set: number[]) => set.join(',')
  const index = new Map<string, number>()
  const sets: number[][] = []
  const trans: number[][] = []
  const steps: SubsetStep[] = []

  const add = (set: number[]): number => {
    const k = key(set)
    const existing = index.get(k)
    if (existing !== undefined) return existing
    const id = sets.length
    index.set(k, id)
    sets.push(set)
    return id
  }

  const startClosure = epsilonClosure(nfa, [nfa.start], out)
  add(startClosure)
  for (let i = 0; i < sets.length; i++) {
    trans[i] = []
    alphabet.forEach((a, ai) => {
      const moved = move(nfa, sets[i], a, out)
      const closure = epsilonClosure(nfa, moved, out)
      const to = add(closure)
      trans[i][ai] = to
      steps.push({ from: i, symbol: a, moved, closure, to })
    })
  }

  let letter = 0
  const states: DFAState[] = sets.map((members, id) => ({
    id,
    label: members.length === 0 ? '∅' : letterName(letter++),
    members,
    accepting: members.includes(nfa.accept),
    dead: false,
  }))
  const dfa = { alphabet: [...alphabet], states, start: 0, trans }
  markDead(dfa)
  return { dfa, startClosure, steps }
}

/** Set `dead` on every state from which no accepting state can be reached. */
export function markDead(dfa: DFA): void {
  const n = dfa.states.length
  const rev: number[][] = Array.from({ length: n }, () => [])
  dfa.trans.forEach((row, q) => row.forEach((to) => rev[to].push(q)))
  const live = new Set<number>()
  const stack = dfa.states.filter((s) => s.accepting).map((s) => s.id)
  stack.forEach((q) => live.add(q))
  while (stack.length) {
    const q = stack.pop()!
    for (const p of rev[q]) {
      if (!live.has(p)) {
        live.add(p)
        stack.push(p)
      }
    }
  }
  dfa.states.forEach((s) => (s.dead = !live.has(s.id)))
}

/** Run the DFA on `input`. Symbols outside the alphabet reject. */
export function dfaAccepts(dfa: DFA, input: string): boolean {
  let q = dfa.start
  for (const ch of input) {
    const ai = dfa.alphabet.indexOf(ch)
    if (ai < 0) return false
    q = dfa.trans[q][ai]
  }
  return dfa.states[q].accepting
}
