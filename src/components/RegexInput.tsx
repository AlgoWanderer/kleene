import { useRef } from 'react'
import type { PlusMeaning, RegexSyntaxError } from '../engine'

interface Props {
  value: string
  onChange: (v: string) => void
  plus: PlusMeaning
  onPlusChange: (p: PlusMeaning) => void
  error: RegexSyntaxError | null
}

const EXAMPLES: Record<PlusMeaning, Array<{ re: string; note: string }>> = {
  union: [
    { re: '(a+b)*abb', note: 'ends in abb' },
    { re: '(0+1)*00(0+1)*', note: 'contains 00' },
    { re: '1*(01*01*)*', note: 'even number of 0s' },
    { re: '(a+b)*a(a+b)(a+b)', note: '3rd symbol from the end is a' },
    { re: '(ab+ba)*', note: 'pairs ab / ba' },
    { re: 'a*b*c*', note: 'a’s, then b’s, then c’s' },
  ],
  oneOrMore: [
    { re: '(a|b)*abb', note: 'ends in abb' },
    { re: '(0|1)*00(0|1)*', note: 'contains 00' },
    { re: 'a+b?', note: 'one or more a, optional b' },
    { re: '(a|b)*a(a|b)(a|b)', note: '3rd symbol from the end is a' },
    { re: '(0|1(01*0)*1)*', note: 'binary multiples of 3' },
  ],
}

const KEYS = ['ε', '∅', '(', ')', '*', '|', '+', '?', '.']

export function RegexInput({ value, onChange, plus, onPlusChange, error }: Props) {
  const input = useRef<HTMLInputElement>(null)

  /** Insert text at the cursor, keeping focus in the field. */
  const insert = (text: string) => {
    const el = input.current
    if (!el) return onChange(value + text)
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    onChange(value.slice(0, start) + text + value.slice(end))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + text.length, start + text.length)
    })
  }

  /** Switching notation rewrites the union/plus operator so the meaning is kept. */
  const switchNotation = (next: PlusMeaning) => {
    if (next === plus) return
    onPlusChange(next)
    // Textbook '+' is always union, so it can become '|' safely.
    if (next === 'oneOrMore') onChange(value.replace(/(?<!\\)\+/g, '|'))
    // Programmer '|' can become '+' only if no '+' (one-or-more) is in use.
    else if (!/(?<!\\)\+/.test(value)) onChange(value.replace(/(?<!\\)\|/g, '+'))
  }

  return (
    <section className="input-block">
      <div className="input-head">
        <label htmlFor="re" className="label">
          Regular expression
        </label>
        <div className="seg" role="group" aria-label="What + means">
          <button type="button" className={plus === 'union' ? 'on' : ''} onClick={() => switchNotation('union')}>
            Textbook <code>a+b</code> = union
          </button>
          <button
            type="button"
            className={plus === 'oneOrMore' ? 'on' : ''}
            onClick={() => switchNotation('oneOrMore')}
          >
            Programmer <code>a+</code> = one or more
          </button>
        </div>
      </div>

      <div className={error ? 'field bad' : 'field'}>
        <input
          id="re"
          ref={input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-invalid={!!error}
          aria-describedby="re-help"
        />
      </div>

      {error ? (
        <div className="err" id="re-help" role="alert">
          <pre className="err-src">
            {value || ' '}
            {'\n'}
            {' '.repeat(Math.min(error.pos, value.length))}^
          </pre>
          <span>{error.message}</span>
        </div>
      ) : (
        <p className="help" id="re-help">
          Union <code>{plus === 'union' ? '+' : '|'}</code>
          {plus === 'union' && (
            <>
              {' '}
              or <code>|</code>
            </>
          )}{' '}
          · concatenation by juxtaposition (or <code>.</code>) · Kleene star <code>*</code>
          {plus === 'oneOrMore' && (
            <>
              {' '}
              · one-or-more <code>+</code>
            </>
          )}{' '}
          · optional <code>?</code> · empty string <code>ε</code> · empty set <code>∅</code> · escape with{' '}
          <code>\</code>
        </p>
      )}

      <div className="keys">
        {KEYS.map((k) => (
          <button key={k} type="button" className="key" onClick={() => insert(k)} title={`Insert ${k}`}>
            {k}
          </button>
        ))}
        <span className="keys-sep" />
        <span className="label small">Try</span>
        {EXAMPLES[plus].map((ex) => (
          <button key={ex.re} type="button" className="chip" onClick={() => onChange(ex.re)} title={ex.note}>
            <code>{ex.re}</code>
          </button>
        ))}
      </div>
    </section>
  )
}
