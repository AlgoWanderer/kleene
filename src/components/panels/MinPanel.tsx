import { useState } from 'react'
import type { Pipeline } from '../../engine'
import { Graph } from '../../viz/Graph'
import { dfaToDot } from '../../viz/dot'
import { DfaTable, DRAW_LIMIT, Note, Split, Toggle, TooBig } from '../Layout'

export function MinPanel({ p }: { p: Pipeline }) {
  const { dfa, rounds } = p.min
  const src = p.subset.dfa
  const [hideDead, setHideDead] = useState(false)
  const hasDead = dfa.states.some((s) => s.dead)
  const saved = src.states.length - dfa.states.length
  const group = (g: number[]) => `{${g.map((q) => src.states[q].label).join(', ')}}`

  return (
    <Split
      figure={
        <>
          <div className="controls">
            {hasDead && (
              <Toggle on={hideDead} onChange={setHideDead}>
                Hide dead state
              </Toggle>
            )}
          </div>
          {dfa.states.length > DRAW_LIMIT ? (
            <TooBig n={dfa.states.length} />
          ) : (
            <Graph dot={dfaToDot(dfa, { hideDead })} name="minimal-dfa" />
          )}
        </>
      }
    >
      <Note title="Result">
        <p>
          {src.states.length} states → <b>{dfa.states.length}</b>
          {saved > 0 ? ` (${saved} merged away)` : ' (the DFA was already minimal)'}.
        </p>
        <p className="muted">
          A state named <code>A,C</code> is states A and C of the DFA merged into one. By the Myhill–Nerode theorem
          this machine is the smallest DFA for the language, unique up to renaming states.
        </p>
      </Note>
      <Note title="Partition refinement">
        <p className="muted">
          Π₀ splits final from non-final states. Two states stay together in Πₖ₊₁ only if, on every symbol, they go
          to the same group of Πₖ. Stop when a round changes nothing.
        </p>
        <ol className="rounds">
          {rounds.map((r, k) => (
            <li key={k}>
              <span className="round-k">Π{sub(k)}</span>
              <span className="groups">
                {r.map((g, i) => (
                  <code key={i} className="group">
                    {group(g)}
                  </code>
                ))}
              </span>
              {k === rounds.length - 1 && k > 0 && <span className="new">= Π{sub(k - 1)}, stop</span>}
            </li>
          ))}
        </ol>
      </Note>
      <Note title="Transition table">
        <DfaTable dfa={dfa} hideDead={hideDead} />
      </Note>
    </Split>
  )
}

const SUB = '₀₁₂₃₄₅₆₇₈₉'
const sub = (n: number) => String(n).replace(/\d/g, (d) => SUB[+d])
