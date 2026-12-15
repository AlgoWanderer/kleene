import { useMemo, useState } from 'react'
import { compile, isEmptyLanguage, isInfinite, type Pipeline, type PlusMeaning } from './engine'
import { RegexInput } from './components/RegexInput'
import { TreePanel } from './components/panels/TreePanel'
import { NfaPanel } from './components/panels/NfaPanel'
import { DfaPanel } from './components/panels/DfaPanel'
import { MinPanel } from './components/panels/MinPanel'
import { SimulatePanel } from './components/panels/SimulatePanel'
import { TestPanel } from './components/panels/TestPanel'
import { ComparePanel } from './components/panels/ComparePanel'
import { setOf } from './components/format'

const TABS = [
  { id: 'tree', n: '1', label: 'Parse tree' },
  { id: 'nfa', n: '2', label: 'ε-NFA' },
  { id: 'dfa', n: '3', label: 'DFA' },
  { id: 'min', n: '4', label: 'Minimal DFA' },
  { id: 'sim', n: '▸', label: 'Simulate' },
  { id: 'test', n: '✓', label: 'Test strings' },
  { id: 'cmp', n: '≡', label: 'Compare' },
] as const
type TabId = (typeof TABS)[number]['id']

export default function App() {
  const [source, setSource] = useState('(a+b)*abb')
  const [plus, setPlus] = useState<PlusMeaning>('union')
  const [tab, setTab] = useState<TabId>('tree')

  const result = useMemo(() => compile(source, { plus }), [source, plus])

  // Keep showing the last expression that parsed while the user is mid-edit.
  const [good, setGood] = useState<Pipeline | null>(null)
  if (result.ok && result.pipeline !== good) setGood(result.pipeline)
  const p = result.ok ? result.pipeline : good
  const stale = !result.ok && good !== null
  const unionOp = plus === 'union' ? '+' : '|'

  return (
    <div className="page">
      <header className="masthead">
        <div className="wordmark">
          Kleene<span className="star">*</span>
        </div>
        <p className="tagline">
          A regular expression, rebuilt as a machine: parse tree, Thompson ε-NFA, subset-construction DFA and the
          minimal DFA, every step shown.
        </p>
      </header>

      <RegexInput
        value={source}
        onChange={setSource}
        plus={plus}
        onPlusChange={setPlus}
        error={result.ok ? null : result.error}
      />

      {p && (
        <section className={stale ? 'summary stale' : 'summary'} aria-label="Summary">
          <Stat k="Alphabet Σ" v={setOf(p.nfa.alphabet)} />
          <Stat k="ε-NFA states" v={p.nfa.size} />
          <Stat k="DFA states" v={p.subset.dfa.states.length} />
          <Stat k="Minimal DFA states" v={p.min.dfa.states.length} />
          <Stat
            k="Language"
            v={isEmptyLanguage(p.min.dfa) ? 'empty (∅)' : isInfinite(p.min.dfa) ? 'infinite' : 'finite'}
          />
        </section>
      )}

      <nav className="tabs" role="tablist">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' on' : ''}${i === 4 ? ' gap' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="tab-n">{t.n}</span>
            {t.label}
          </button>
        ))}
      </nav>

      <main className={stale ? 'stage stale' : 'stage'}>
        {!p && <p className="empty-note">Fix the expression above to see its automata.</p>}
        {p && tab === 'tree' && <TreePanel p={p} unionOp={unionOp} />}
        {p && tab === 'nfa' && <NfaPanel p={p} />}
        {p && tab === 'dfa' && <DfaPanel p={p} />}
        {p && tab === 'min' && <MinPanel p={p} />}
        {p && tab === 'sim' && <SimulatePanel key={p.source + plus} p={p} />}
        {p && tab === 'test' && <TestPanel p={p} />}
        {p && tab === 'cmp' && <ComparePanel p={p} plus={plus} setFirst={setSource} />}
      </main>

      <footer className="foot">
        Built for a Theory of Computation assignment · Graphs drawn with Graphviz (WebAssembly) · Runs entirely in your
        browser
      </footer>
    </div>
  )
}

function Stat({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="stat">
      <div className="stat-k">{k}</div>
      <div className="stat-v">{v}</div>
    </div>
  )
}
