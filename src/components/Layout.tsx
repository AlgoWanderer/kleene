import type { ReactNode } from 'react'
import type { DFA } from '../engine'

/** Two-column stage: big figure on the left, notes and tables on the right. */
export function Split({ figure, children }: { figure: ReactNode; children: ReactNode }) {
  return (
    <div className="split">
      <div className="split-fig">{figure}</div>
      <aside className="split-side">{children}</aside>
    </div>
  )
}

export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="note">
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

/** Over this many states Graphviz output stops being readable. */
export const DRAW_LIMIT = 80

export function TooBig({ n }: { n: number }) {
  return (
    <div className="graph-msg big">
      {n} states is too many to draw legibly. The transition table has the whole machine.
    </div>
  )
}

/** δ table for a DFA. → marks the start state, * marks accepting states. */
export function DfaTable({
  dfa,
  hideDead,
  active,
  extra,
}: {
  dfa: DFA
  hideDead?: boolean
  active?: number | null
  extra?: { head: string; cell: (id: number) => ReactNode }
}) {
  const rows = dfa.states.filter((s) => !(hideDead && s.dead))
  const name = (id: number) => (hideDead && dfa.states[id].dead ? '—' : dfa.states[id].label)
  return (
    <div className="table-wrap">
      <table className="tt">
        <thead>
          <tr>
            <th>δ</th>
            {extra && <th>{extra.head}</th>}
            {dfa.alphabet.map((a) => (
              <th key={a}>
                <code>{a}</code>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className={active === s.id ? 'hl' : s.dead ? 'dim' : ''}>
              <th>
                {s.id === dfa.start && <span className="mark">→</span>}
                {s.accepting && <span className="mark">*</span>}
                {s.label}
              </th>
              {extra && <td className="members">{extra.cell(s.id)}</td>}
              {dfa.trans[s.id].map((to, ai) => (
                <td key={ai}>{name(to)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="legend">
        <span className="mark">→</span> start · <span className="mark">*</span> accepting
        {dfa.states.some((s) => s.dead) && <> · grey = dead (trap) state</>}
      </p>
    </div>
  )
}
