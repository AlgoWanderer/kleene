import { useMemo, useState } from 'react'
import { dfaAccepts, sampleStrings, type Pipeline } from '../../engine'
import { showStr } from '../format'
import { Note } from '../Layout'

/** One string per line. A line with just ε (or an empty line) is the empty string. */
const parseLines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .map((l) => (l === 'ε' ? '' : l))

export function TestPanel({ p }: { p: Pipeline }) {
  const [text, setText] = useState('abb\naabb\nbabb\nab\nε\nabba')
  const [maxLen, setMaxLen] = useState(5)
  const dfa = p.min.dfa
  const lines = parseLines(text)
  const results = lines.map((s) => ({ s, ok: dfaAccepts(dfa, s) }))
  const passCount = results.filter((r) => r.ok).length
  const samples = useMemo(() => sampleStrings(dfa, maxLen, 40), [dfa, maxLen])

  return (
    <div className="cols">
      <Note title="Your strings">
        <p className="muted">One per line. Write ε (or leave the line empty) for the empty string.</p>
        <div className="tester">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            rows={Math.max(8, lines.length + 1)}
            aria-label="Strings to test, one per line"
          />
          <ul className="results" aria-live="polite">
            {results.map((r, i) => (
              <li key={i} className={r.ok ? 'yes' : 'no'}>
                {r.ok ? '✓ accept' : '✗ reject'}
              </li>
            ))}
          </ul>
        </div>
        <p className="muted">
          {passCount} of {results.length} accepted.
        </p>
      </Note>

      <Note title="What the language looks like">
        <div className="controls">
          <label className="range">
            Strings up to length <b>{maxLen}</b>
            <input type="range" min={0} max={10} value={maxLen} onChange={(e) => setMaxLen(+e.target.value)} />
          </label>
        </div>
        <div className="samples">
          <div>
            <h4 className="yes">In the language</h4>
            {samples.accepted.length === 0 ? (
              <p className="muted">None of this length or shorter.</p>
            ) : (
              <div className="pills">
                {samples.accepted.map((s) => (
                  <code key={s} className="pill yes">
                    {showStr(s)}
                  </code>
                ))}
              </div>
            )}
          </div>
          <div>
            <h4 className="no">Not in the language</h4>
            {samples.rejected.length === 0 ? (
              <p className="muted">Every string of this length or shorter is accepted.</p>
            ) : (
              <div className="pills">
                {samples.rejected.map((s) => (
                  <code key={s} className="pill no">
                    {showStr(s)}
                  </code>
                ))}
              </div>
            )}
          </div>
        </div>
        <p className="muted">
          Shortest first, then alphabetical (shortlex), at most 40 of each
          {samples.truncated && '; stopped early because there are too many strings to list'}.
        </p>
      </Note>
    </div>
  )
}
