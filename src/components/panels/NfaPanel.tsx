import { useMemo } from 'react'
import { epsilonClosure, outEdges, type Pipeline } from '../../engine'
import { Graph } from '../../viz/Graph'
import { nfaToDot } from '../../viz/dot'
import { setOf } from '../format'
import { DRAW_LIMIT, Note, Split, TooBig } from '../Layout'

export function NfaPanel({ p }: { p: Pipeline }) {
  const { nfa } = p
  const out = useMemo(() => outEdges(nfa), [nfa])
  const cols = [...nfa.alphabet, null]
  const cell = (q: number, a: string | null) =>
    setOf(
      out[q].filter((e) => e.label === a).map((e) => e.to),
    )

  return (
    <Split
      figure={nfa.size > DRAW_LIMIT ? <TooBig n={nfa.size} /> : <Graph dot={nfaToDot(nfa)} name="epsilon-nfa" />}
    >
      <Note title="Thompson's construction">
        <p className="muted">
          Every node of the parse tree becomes a small machine with one entry and one exit. They are joined with
          ε-moves (dashed), so the NFA has at most two states per tree node.
        </p>
        <ul className="rules">
          <li>
            <b>symbol a</b> → <code>s —a→ f</code>
          </li>
          <li>
            <b>R S</b> → exit of R —ε→ entry of S
          </li>
          <li>
            <b>R | S</b> → new start branches by ε into both; both exits join by ε into a new final
          </li>
          <li>
            <b>R*</b> → new start —ε→ R and —ε→ final (skip); R's exit —ε→ R's entry (repeat) and —ε→ final
          </li>
        </ul>
        <p className="muted">
          {nfa.size} states, {nfa.edges.length} transitions ({nfa.edges.filter((e) => e.label === null).length} are
          ε). Start state {nfa.start}, final state {nfa.accept}.
        </p>
      </Note>
      <Note title="Transition table">
        <div className="table-wrap">
          <table className="tt">
            <thead>
              <tr>
                <th>δ</th>
                {cols.map((a) => (
                  <th key={a ?? 'eps'}>{a === null ? 'ε' : <code>{a}</code>}</th>
                ))}
                <th>ε-closure</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: nfa.size }, (_, q) => (
                <tr key={q}>
                  <th>
                    {q === nfa.start && <span className="mark">→</span>}
                    {q === nfa.accept && <span className="mark">*</span>}
                    {q}
                  </th>
                  {cols.map((a) => (
                    <td key={a ?? 'eps'}>{cell(q, a)}</td>
                  ))}
                  <td className="members">{setOf(epsilonClosure(nfa, [q], out))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Note>
    </Split>
  )
}
