import { markDead, type DFA, type DFAState } from './dfa'

export interface MinimizeResult {
  dfa: DFA
  /**
   * The partition after each round of refinement (Moore's algorithm, the
   * "k-equivalence" table from class). rounds[0] is {final, non-final};
   * the last round equals the one before it.
   * Each group is a list of state ids of the input DFA.
   */
  rounds: number[][][]
  /** groupOf[q] = state id in the minimal DFA for input state q. */
  groupOf: number[]
}

/**
 * Minimise a complete DFA by partition refinement.
 *
 * Start with two groups, accepting and non-accepting (0-equivalence).
 * Two states stay together in round k+1 only if, for every symbol, their
 * successors were in the same group in round k. Stop when nothing splits.
 */
export function minimize(input: DFA): MinimizeResult {
  const reachable = reachableStates(input)
  const ids = input.states.map((s) => s.id).filter((q) => reachable.has(q))

  let groups = [ids.filter((q) => input.states[q].accepting), ids.filter((q) => !input.states[q].accepting)].filter(
    (g) => g.length > 0,
  )
  const rounds: number[][][] = [groups]

  for (;;) {
    const groupIdx = new Map<number, number>()
    groups.forEach((g, gi) => g.forEach((q) => groupIdx.set(q, gi)))
    const next: number[][] = []
    for (const g of groups) {
      // Split g by "which group does each symbol lead to".
      const bySig = new Map<string, number[]>()
      for (const q of g) {
        const sig = input.trans[q].map((to) => groupIdx.get(to)).join(',')
        const bucket = bySig.get(sig)
        if (bucket) bucket.push(q)
        else bySig.set(sig, [q])
      }
      next.push(...bySig.values())
    }
    rounds.push(next)
    if (next.length === groups.length) break
    groups = next
  }

  // Number the final groups in breadth-first order from the start group.
  const finalGroups = rounds[rounds.length - 1]
  const groupIdx = new Map<number, number>()
  finalGroups.forEach((g, gi) => g.forEach((q) => groupIdx.set(q, gi)))
  const order: number[] = []
  const seen = new Set<number>()
  const queue = [groupIdx.get(input.start)!]
  seen.add(queue[0])
  while (queue.length) {
    const g = queue.shift()!
    order.push(g)
    const rep = finalGroups[g][0]
    for (const to of input.trans[rep]) {
      const tg = groupIdx.get(to)!
      if (!seen.has(tg)) {
        seen.add(tg)
        queue.push(tg)
      }
    }
  }
  const newId = new Map<number, number>()
  order.forEach((g, i) => newId.set(g, i))

  const states: DFAState[] = order.map((g, i) => {
    const members = [...finalGroups[g]].sort((a, b) => a - b)
    return {
      id: i,
      label: members.map((q) => input.states[q].label).join(','),
      members,
      accepting: input.states[members[0]].accepting,
      dead: false,
    }
  })
  const trans = order.map((g) => input.trans[finalGroups[g][0]].map((to) => newId.get(groupIdx.get(to)!)!))
  const groupOf = input.states.map((s) => (groupIdx.has(s.id) ? newId.get(groupIdx.get(s.id)!)! : -1))

  const dfa: DFA = { alphabet: [...input.alphabet], states, start: 0, trans }
  markDead(dfa)
  return { dfa, rounds, groupOf }
}

function reachableStates(dfa: DFA): Set<number> {
  const seen = new Set<number>([dfa.start])
  const stack = [dfa.start]
  while (stack.length) {
    const q = stack.pop()!
    for (const to of dfa.trans[q]) {
      if (!seen.has(to)) {
        seen.add(to)
        stack.push(to)
      }
    }
  }
  return seen
}
