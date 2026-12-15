import { useMemo, useState } from 'react'
import { compareLanguages, parse, RegexSyntaxError, thompson, type Pipeline, type PlusMeaning } from '../../engine'
import { setOf, showStr } from '../format'
import { Note } from '../Layout'

const PAIRS: Record<PlusMeaning, Array<[string, string]>> = {
  union: [
    ['(a+b)*', '(a*b*)*'],
    ['(ab)*a', 'a(ba)*'],
    ['a*b*', '(a+b)*'],
    ['(a+b)*abb', '(a*b)*abb'],
  ],
  oneOrMore: [
    ['(a|b)*', '(a*b*)*'],
    ['(ab)*a', 'a(ba)*'],
    ['a+', 'aa*'],
    ['a*b*', '(a|b)*'],
  ],
}

interface Props {
  p: Pipeline
  plus: PlusMeaning
  /** Replace the main expression at the top of the page. */
  setFirst: (re: string) => void
}

export function ComparePanel({ p, plus, setFirst }: Props) {
  const [other, setOther] = useState('(a*b)*abb')
  const result = useMemo(() => {
    try {
      const nfa = thompson(parse(other, { plus }))
      return { ok: true as const, cmp: compareLanguages(p.nfa, nfa) }
    } catch (e) {
      if (e instanceof RegexSyntaxError) return { ok: false as const, error: e }
      throw e
    }
  }, [other, plus, p.nfa])

  return (
    <div className="cols">
      <Note title="Are two expressions the same language?">
        <p className="muted">
          Build a DFA for each, then walk both at once (the product automaton). If some string drives one machine to
          a final state and the other not, the languages differ, and breadth-first search finds the shortest such
          string.
        </p>
        <div className="compare">
          <div>
            <span className="label small">First (from the top)</span>
            <code className="big-code">{p.source}</code>
          </div>
          <div>
            <label className="label small" htmlFor="other">
              Second
            </label>
            <div className={result.ok ? 'field' : 'field bad'}>
              <input id="other" value={other} onChange={(e) => setOther(e.target.value)} spellCheck={false} />
            </div>
            {!result.ok && (
              <p className="err-inline">
                {result.error.message} (at position {result.error.pos + 1})
              </p>
            )}
          </div>
        </div>
        <div className="keys">
          <span className="label small">Classic pairs</span>
          {PAIRS[plus].map(([a, b]) => (
            <button
              key={a + b}
              type="button"
              className="chip"
              onClick={() => {
                setFirst(a)
                setOther(b)
              }}
            >
              <code>{a}</code> vs <code>{b}</code>
            </button>
          ))}
        </div>
      </Note>

      <Note title="Verdict">
        {result.ok &&
          (result.cmp.equivalent ? (
            <div className="verdict yes">Equivalent: both describe the same language over Σ = {setOf(result.cmp.alphabet)}.</div>
          ) : (
            <>
              <div className="verdict no">Different languages.</div>
              <p>
                Shortest counterexample: <code className="big-code">{showStr(result.cmp.witness)}</code>
              </p>
              <p>
                It is accepted by the <b>{result.cmp.acceptedBy}</b> expression and rejected by the{' '}
                <b>{result.cmp.acceptedBy === 'first' ? 'second' : 'first'}</b>.
              </p>
            </>
          ))}
      </Note>
    </div>
  )
}
