import { useState } from 'react'
import type { Pipeline } from '../../engine'
import { Graph } from '../../viz/Graph'
import { dfaToDot } from '../../viz/dot'
import { setOf } from '../format'
import { DfaTable, DRAW_LIMIT, Note, Split, Toggle, TooBig } from '../Layout'

export function DfaPanel({ p }: { p: Pipeline }) {
  const { dfa, steps, startClosure } = p.subset
  const [hideDead, setHideDead] = useState(false)
  const [showSets, setShowSets] = useState(true)
  const hasDead = dfa.states.some((s) => s.dead)

  return (
    <Split
      figure={
        <>
          <div className="controls">
            <Toggle on={showSets} onChange={setShowSets}>
              Show NFA sets on states
            </Toggle>
            {hasDead && (
              <Toggle on={hideDead} onChange={setHideDead}>
                Hide dead state
              </Toggle>
            )}
          </div>
          {dfa.states.length > DRAW_LIMIT ? (
            <TooBig n={dfa.states.length} />
          ) : (
            <Graph dot={dfaToDot(dfa, { hideDead, showMembers: showSets, memberPrefix: '' })} name="dfa" />
          )}
        </>
      }
    >
      <Note title="Subset construction">
        <p className="muted">
          A DFA state is a <i>set</i> of NFA states: all the places the NFA could be at once. Start with ε-closure(q0),
          then for each new set T and symbol a, compute ε-closure(move(T, a)). Repeat until no new set appears.
        </p>
        <p>
          Start: ε-closure(q0) = <code>{setOf(startClosure)}</code> = <b>{dfa.states[0].label}</b>
        </p>
      </Note>
      <Note title="Transition table">
        <DfaTable
          dfa={dfa}
          hideDead={hideDead}
          extra={{ head: 'NFA states', cell: (id) => setOf(dfa.states[id].members) }}
        />
      </Note>
      <Note title="Every step">
        <details>
          <summary>
            {steps.length} computations of ε-closure(move(T, a))
          </summary>
          <ol className="calc">
            {steps.map((s, i) => (
              <li key={i}>
                <code>
                  move({dfa.states[s.from].label}, {s.symbol}) = {setOf(s.moved)}
                </code>
                <br />
                <code>
                  ε-closure = {setOf(s.closure)} = <b>{dfa.states[s.to].label}</b>
                </code>
                {steps.findIndex((t) => t.to === s.to) === i && s.to !== 0 && <span className="new">new</span>}
              </li>
            ))}
          </ol>
        </details>
      </Note>
    </Split>
  )
}
