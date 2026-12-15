import { print, sizeOf, type Pipeline } from '../../engine'
import { Graph } from '../../viz/Graph'
import { astToDot } from '../../viz/dot'
import { Note, Split } from '../Layout'

export function TreePanel({ p, unionOp }: { p: Pipeline; unionOp: '+' | '|' }) {
  return (
    <Split figure={<Graph dot={astToDot(p.ast, unionOp)} name="parse-tree" />}>
      <Note title="Read back">
        <p>The parser read your expression as:</p>
        <p className="big-code">
          <code>{print(p.ast, unionOp)}</code>
        </p>
        <p className="muted">
          {sizeOf(p.ast)} nodes. Black circles are operators, boxes are symbols. <code>·</code> is concatenation.
        </p>
      </Note>
      <Note title="Precedence">
        <p>From tightest to loosest binding:</p>
        <ol className="steps">
          <li>
            <code>*</code> Kleene star{unionOp === '|' && <>, <code>+</code> and <code>?</code></>}
          </li>
          <li>concatenation</li>
          <li>
            union <code>{unionOp}</code>
          </li>
        </ol>
        <p className="muted">
          So <code>ab*{unionOp}c</code> means <code>(a(b*)){unionOp}c</code>. Operators of the same level group from
          the left.
        </p>
      </Note>
      <Note title="How it is parsed">
        <p className="muted">
          A recursive-descent parser with one function per precedence level:{' '}
          <code>union → concat → postfix → atom</code>. Each function calls the next tighter one, which is what makes
          the tree come out with the right shape.
        </p>
      </Note>
    </Split>
  )
}
