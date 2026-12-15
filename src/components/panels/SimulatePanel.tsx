import { useEffect, useMemo, useState } from 'react'
import { traceDFA, traceNFA, type Pipeline } from '../../engine'
import { Graph } from '../../viz/Graph'
import { dfaToDot, nfaToDot } from '../../viz/dot'
import { setOf } from '../format'
import { DfaTable, DRAW_LIMIT, Note, Split, TooBig } from '../Layout'

type Machine = 'nfa' | 'dfa' | 'min'
const MACHINES: Array<{ id: Machine; label: string }> = [
  { id: 'nfa', label: 'ε-NFA' },
  { id: 'dfa', label: 'DFA' },
  { id: 'min', label: 'Minimal DFA' },
]

export function SimulatePanel({ p }: { p: Pipeline }) {
  const [machine, setMachine] = useState<Machine>('min')
  const [input, setInput] = useState('abaabb')
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  const dfa = machine === 'dfa' ? p.subset.dfa : p.min.dfa
  const nfaTrace = useMemo(() => traceNFA(p.nfa, input), [p.nfa, input])
  const dfaTrace = useMemo(() => traceDFA(dfa, input), [dfa, input])
  const chars = [...input]
  const last = chars.length
  const at = Math.min(step, last)
  const done = at === last
  const accepted = machine === 'nfa' ? nfaTrace.accepted : dfaTrace.accepted

  // Playback stops by itself at the end of the input.
  const running = playing && at < last
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => s + 1), 700)
    return () => clearTimeout(t)
  }, [running, at])

  const reset = (fn: () => void) => {
    fn()
    setStep(0)
    setPlaying(false)
  }

  const nfaStep = nfaTrace.steps[at]
  const dfaStep = dfaTrace.steps[at]
  const size = machine === 'nfa' ? p.nfa.size : dfa.states.length
  const dot =
    machine === 'nfa'
      ? nfaToDot(p.nfa, { active: new Set(nfaStep.active) })
      : dfaToDot(dfa, { active: dfaStep.state >= 0 ? dfaStep.state : null })

  const stuck = machine !== 'nfa' ? dfaStep.state < 0 : nfaStep.active.length === 0

  return (
    <Split
      figure={
        <>
          <div className="sim-bar">
            <div className="seg small" role="group" aria-label="Machine">
              {MACHINES.map((m) => (
                <button key={m.id} type="button" className={machine === m.id ? 'on' : ''} onClick={() => reset(() => setMachine(m.id))}>
                  {m.label}
                </button>
              ))}
            </div>
            <input
              className="sim-input"
              value={input}
              onChange={(e) => reset(() => setInput(e.target.value))}
              placeholder="empty input = ε"
              spellCheck={false}
              aria-label="Input string"
            />
          </div>

          <div className="tape" aria-label="Input tape">
            {chars.length === 0 && <span className="cell eps">ε</span>}
            {chars.map((c, i) => (
              <span key={i} className={`cell${i < at ? ' read' : ''}${i === at && !done ? ' head' : ''}`}>
                {c}
              </span>
            ))}
            <span className={`cell end${done ? ' head' : ''}`}>⊣</span>
          </div>

          <div className="player">
            <button type="button" className="key" onClick={() => reset(() => {})} title="Back to start">
              ⏮
            </button>
            <button type="button" className="key" disabled={at === 0} onClick={() => setStep(at - 1)} title="Step back">
              ◀
            </button>
            <button
              type="button"
              className="key wide"
              onClick={() => {
                if (done) setStep(0)
                setPlaying(!running)
              }}
            >
              {running ? 'Pause' : done ? 'Replay' : 'Play'}
            </button>
            <button type="button" className="key" disabled={done} onClick={() => setStep(at + 1)} title="Step forward">
              ▶
            </button>
            <button type="button" className="key" disabled={done} onClick={() => setStep(last)} title="Jump to end">
              ⏭
            </button>
            <span className="muted">
              read {at} / {last}
            </span>
          </div>

          {size > DRAW_LIMIT ? <TooBig n={size} /> : <Graph dot={dot} name={`simulation-${machine}`} />}
        </>
      }
    >
      <Note title="Now">
        {machine === 'nfa' ? (
          <>
            {at === 0 ? (
              <p>
                Start in ε-closure({p.nfa.start}) = <code>{setOf(nfaStep.active)}</code>
              </p>
            ) : (
              <p>
                Read <code>{nfaStep.symbol}</code>: move = <code>{setOf(nfaStep.moved)}</code>, then ε-closure ={' '}
                <code>{setOf(nfaStep.active)}</code>
              </p>
            )}
            <p className="muted">An NFA can be in many states at once. Every highlighted state is a live guess.</p>
          </>
        ) : (
          <>
            {at === 0 ? (
              <p>
                Start in <b>{dfa.states[dfa.start].label}</b>
              </p>
            ) : dfaStep.state < 0 ? (
              <p>
                <code>{chars[dfaTrace.badSymbolAt ?? 0]}</code> is not in Σ = {setOf(dfa.alphabet)}, so the machine
                halts and rejects.
              </p>
            ) : (
              <p>
                δ({dfa.states[dfaTrace.steps[at - 1].state].label}, <code>{dfaStep.symbol}</code>) ={' '}
                <b>{dfa.states[dfaStep.state].label}</b>
              </p>
            )}
            <p className="muted">A DFA is always in exactly one state.</p>
          </>
        )}
      </Note>

      {(done || stuck) && (
        <div className={`verdict ${done && accepted ? 'yes' : 'no'}`}>
          {done ? (
            accepted ? (
              <>Accepted: “{input || 'ε'}” is in the language.</>
            ) : (
              <>Rejected: “{input || 'ε'}” is not in the language.</>
            )
          ) : (
            <>No way to accept from here. The rest of the input cannot help.</>
          )}
        </div>
      )}

      <Note title="Trace">
        <ol className="trace">
          {(machine === 'nfa' ? nfaTrace.steps : dfaTrace.steps).slice(0, at + 1).map((s, i) => (
            <li key={i} className={i === at ? 'cur' : ''}>
              <span className="trace-sym">{s.symbol ?? 'start'}</span>
              <code>
                {machine === 'nfa'
                  ? setOf(nfaTrace.steps[i].active)
                  : dfaTrace.steps[i].state < 0
                    ? 'halt'
                    : dfa.states[dfaTrace.steps[i].state].label}
              </code>
            </li>
          ))}
        </ol>
      </Note>

      {machine !== 'nfa' && (
        <Note title="Transition table">
          <DfaTable dfa={dfa} active={dfaStep.state} />
        </Note>
      )}
    </Split>
  )
}
