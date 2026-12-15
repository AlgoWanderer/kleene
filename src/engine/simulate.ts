import type { DFA } from './dfa'
import { epsilonClosure, move, outEdges, type NFA } from './nfa'

/** Snapshot after reading `consumed` symbols. Step 0 is before any input. */
export interface NFAStep {
  consumed: number
  symbol: string | null
  /** move(previous, symbol), before taking ε-moves. */
  moved: number[]
  /** Current set of states: ε-closure of `moved`. */
  active: number[]
}

export interface NFATrace {
  steps: NFAStep[]
  accepted: boolean
}

/** Simulate the ε-NFA by tracking the set of states it could be in. */
export function traceNFA(nfa: NFA, input: string): NFATrace {
  const out = outEdges(nfa)
  const start = epsilonClosure(nfa, [nfa.start], out)
  const steps: NFAStep[] = [{ consumed: 0, symbol: null, moved: [nfa.start], active: start }]
  let cur = start
  const chars = [...input]
  chars.forEach((ch, i) => {
    const moved = move(nfa, cur, ch, out)
    cur = epsilonClosure(nfa, moved, out)
    steps.push({ consumed: i + 1, symbol: ch, moved, active: cur })
  })
  return { steps, accepted: cur.includes(nfa.accept) }
}

export interface DFAStep {
  consumed: number
  symbol: string | null
  /** Current state, or -1 once a symbol outside the alphabet was read. */
  state: number
}

export interface DFATrace {
  steps: DFAStep[]
  accepted: boolean
  /** Index of the first symbol not in the alphabet, if any. */
  badSymbolAt: number | null
}

/** Run the DFA one symbol at a time. */
export function traceDFA(dfa: DFA, input: string): DFATrace {
  const steps: DFAStep[] = [{ consumed: 0, symbol: null, state: dfa.start }]
  let q = dfa.start
  let badSymbolAt: number | null = null
  const chars = [...input]
  chars.forEach((ch, i) => {
    if (q >= 0) {
      const ai = dfa.alphabet.indexOf(ch)
      if (ai < 0) {
        q = -1
        badSymbolAt = i
      } else q = dfa.trans[q][ai]
    }
    steps.push({ consumed: i + 1, symbol: ch, state: q })
  })
  return { steps, accepted: q >= 0 && dfa.states[q].accepting, badSymbolAt }
}
