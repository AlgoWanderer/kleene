/**
 * Turns engine structures into Graphviz DOT text. Pure functions, no DOM.
 * The <Graph> component hands this text to Graphviz (compiled to WebAssembly).
 */
import type { DFA, NFA, Regex } from '../engine'

export const INK = '#1c1a17'
const MUTED = '#8a8376'
const ACCENT = '#c2410c'
const HILITE = '#fed7aa'
const DEAD = '#b8b1a3'
const FONT = 'IBM Plex Mono'

/** Escape text for a double-quoted DOT string. */
const q = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

const header = (rankdir: 'LR' | 'TB') => `digraph G {
  rankdir=${rankdir}; bgcolor="transparent"; pad=0.25; nodesep=0.35; ranksep=0.45;
  node [fontname=${q(FONT)} fontsize=12 color=${q(INK)} fontcolor=${q(INK)} penwidth=1.3 style=filled fillcolor="#fbfaf6"];
  edge [fontname=${q(FONT)} fontsize=11 color=${q(INK)} fontcolor=${q(INK)} arrowsize=0.7 penwidth=1.1];
`

/** Group parallel edges into one arrow labelled "a, b". */
function mergeEdges<T extends { from: number; to: number; label: string }>(edges: T[]) {
  const map = new Map<string, { from: number; to: number; labels: string[] }>()
  for (const e of edges) {
    const k = `${e.from}>${e.to}`
    const m = map.get(k)
    if (m) {
      if (!m.labels.includes(e.label)) m.labels.push(e.label)
    } else map.set(k, { from: e.from, to: e.to, labels: [e.label] })
  }
  return [...map.values()]
}

/** Parse tree, root at the top. */
export function astToDot(re: Regex, unionOp: '+' | '|'): string {
  let id = 0
  const lines: string[] = []
  const walk = (r: Regex): string => {
    const me = `n${id++}`
    const leaf = (label: string) =>
      lines.push(`  ${me} [label=${q(label)} shape=box style="rounded,filled" fillcolor="#fbfaf6"];`)
    const op = (label: string, children: Regex[]) => {
      lines.push(`  ${me} [label=${q(label)} shape=circle width=0.42 fixedsize=true fillcolor=${q(INK)} fontcolor="#fbfaf6"];`)
      for (const c of children) lines.push(`  ${me} -> ${walk(c)} [arrowhead=none];`)
    }
    switch (r.kind) {
      case 'sym':
        leaf(r.ch)
        break
      case 'eps':
        leaf('ε')
        break
      case 'empty':
        leaf('∅')
        break
      case 'union':
        op(unionOp, [r.left, r.right])
        break
      case 'concat':
        op('·', [r.left, r.right])
        break
      case 'star':
        op('*', [r.child])
        break
      case 'plus':
        op('⁺', [r.child])
        break
      case 'opt':
        op('?', [r.child])
        break
    }
    return me
  }
  walk(re)
  return `${header('TB')}  ranksep=0.3;\n${lines.join('\n')}\n}`
}

export interface NfaDotOptions {
  active?: Set<number>
}

export function nfaToDot(nfa: NFA, opts: NfaDotOptions = {}): string {
  const lines: string[] = []
  lines.push(`  __start [shape=none label="" width=0 height=0 style=""];`)
  lines.push(`  __start -> q${nfa.start} [penwidth=1.3];`)
  for (let s = 0; s < nfa.size; s++) {
    const on = opts.active?.has(s)
    const shape = s === nfa.accept ? 'doublecircle' : 'circle'
    const fill = on ? HILITE : '#fbfaf6'
    const color = on ? ACCENT : INK
    lines.push(
      `  q${s} [label=${q(String(s))} shape=${shape} width=0.5 fixedsize=true fillcolor=${q(fill)} color=${q(color)}${on ? ' penwidth=2.2' : ''}];`,
    )
  }
  const edges = mergeEdges(nfa.edges.map((e) => ({ ...e, label: e.label ?? 'ε' })))
  for (const e of edges) {
    const isEps = e.labels.length === 1 && e.labels[0] === 'ε'
    const style = isEps ? ` color=${q(MUTED)} fontcolor=${q(MUTED)} style=dashed` : ''
    lines.push(`  q${e.from} -> q${e.to} [label=${q(e.labels.join(', '))}${style}];`)
  }
  return `${header('LR')}${lines.join('\n')}\n}`
}

export interface DfaDotOptions {
  active?: number | null
  hideDead?: boolean
  /** Show the NFA set (or merged states) under each state name. */
  showMembers?: boolean
  /** Name for the members line, e.g. "q" to print {q0,q1}. */
  memberPrefix?: string
}

const shorten = (label: string) => {
  const parts = label.split(',')
  return parts.length > 4 ? `${parts.slice(0, 3).join(',')},…` : label
}

export function dfaToDot(dfa: DFA, opts: DfaDotOptions = {}): string {
  const visible = (id: number) => !(opts.hideDead && dfa.states[id].dead)
  const lines: string[] = []
  lines.push(`  __start [shape=none label="" width=0 height=0 style=""];`)
  lines.push(`  __start -> s${dfa.start} [penwidth=1.3];`)
  for (const s of dfa.states) {
    if (!visible(s.id)) continue
    const on = opts.active === s.id
    const shape = s.accepting ? 'doublecircle' : 'circle'
    const fill = on ? HILITE : '#fbfaf6'
    const color = on ? ACCENT : s.dead ? DEAD : INK
    const name = shorten(s.label)
    let label = q(name)
    if (opts.showMembers && s.members.length) {
      const set = `{${s.members.map((m) => `${opts.memberPrefix ?? ''}${m}`).join(',')}}`
      label = `<${esc(name)}<BR/><FONT POINT-SIZE="8" COLOR="${MUTED}">${esc(set)}</FONT>>`
    }
    const style = s.dead ? ` style="filled,dashed" fontcolor=${q(DEAD)}` : ''
    lines.push(
      `  s${s.id} [label=${label} shape=${shape} fillcolor=${q(fill)} color=${q(color)} margin=${opts.showMembers ? 0.14 : 0.04}${on ? ' penwidth=2.2' : ''}${style}];`,
    )
  }
  const raw: Array<{ from: number; to: number; label: string }> = []
  dfa.trans.forEach((row, from) =>
    row.forEach((to, ai) => {
      if (visible(from) && visible(to)) raw.push({ from, to, label: dfa.alphabet[ai] })
    }),
  )
  for (const e of mergeEdges(raw)) {
    const dead = dfa.states[e.to].dead
    const style = dead ? ` color=${q(DEAD)} fontcolor=${q(DEAD)}` : ''
    lines.push(`  s${e.from} -> s${e.to} [label=${q(e.labels.join(', '))}${style}];`)
  }
  return `${header('LR')}${lines.join('\n')}\n}`
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
