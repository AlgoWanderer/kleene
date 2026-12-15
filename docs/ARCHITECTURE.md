# Kleene* — Architecture

## Overview

A single-page app with no backend. The design rule is that **the automata engine is separate from the UI**. `src/engine` is plain TypeScript: it does not import React and does not touch the DOM. That keeps it testable on its own, and you can explain it without explaining the UI.

```mermaid
flowchart LR
  subgraph UI["UI layer (React)"]
    I[RegexInput] --> A[App state]
    A --> P1[TreePanel]
    A --> P2[NfaPanel]
    A --> P3[DfaPanel]
    A --> P4[MinPanel]
    A --> P5[SimulatePanel]
    A --> P6[TestPanel]
    A --> P7[ComparePanel]
  end
  subgraph Engine["Engine (pure TypeScript)"]
    PA[parser.ts] --> TH[nfa.ts<br/>Thompson]
    TH --> SC[dfa.ts<br/>subset construction]
    SC --> MN[minimize.ts<br/>partition refinement]
    SIM[simulate.ts]
    LG[language.ts<br/>samples · equivalence]
  end
  subgraph Viz["Rendering"]
    DOT[dot.ts<br/>engine → DOT text] --> G[Graph.tsx<br/>Graphviz WASM → SVG]
  end
  A -- "compile(source)" --> PA
  P2 & P3 & P4 & P5 --> DOT
  P5 --> SIM
  P6 & P7 --> LG
```

## The pipeline

`compile(source, options)` in `src/engine/index.ts` runs all four stages and returns one `Pipeline` object:

```
"(a+b)*abb"
   │  parse()               parser.ts     → Regex (AST)
   ▼
 Regex ──thompson()────────  nfa.ts        → NFA  { size, start, accept, edges[] }
   ▼
 NFA ───subsetConstruction() dfa.ts        → DFA  + every ε-closure(move(T,a)) step
   ▼
 DFA ───minimize()────────── minimize.ts   → minimal DFA + partition rounds Π₀ … Πₖ
```

`App.tsx` calls `compile` inside `useMemo`, so the pipeline is rebuilt only when the expression or notation changes. While the expression is invalid, the app keeps showing the last valid pipeline (dimmed) and puts a caret under the bad character.

## Data model

```ts
type Regex =                      // ast.ts
  | { kind: 'empty' } | { kind: 'eps' } | { kind: 'sym'; ch: string }
  | { kind: 'union' | 'concat'; left: Regex; right: Regex }
  | { kind: 'star' | 'plus' | 'opt'; child: Regex }

interface NFA {                   // nfa.ts: Thompson shape, one start, one accept
  size: number; start: number; accept: number
  edges: { from: number; to: number; label: string | null }[]   // null = ε
  alphabet: string[]
}

interface DFA {                   // dfa.ts: always complete
  alphabet: string[]
  states: { id; label; members: number[]; accepting; dead }[]
  start: number
  trans: number[][]              // trans[state][symbolIndex] → state
}
```

Design decisions:

- **The DFA is always complete.** If the empty set of NFA states is reached, it becomes an explicit trap state `∅`. Minimisation needs a complete DFA, and the UI can still hide the dead state.
- **`members` is kept on every DFA state.** For a subset-construction state it is the set of NFA states it stands for. For a minimal-DFA state it is the set of DFA states that were merged. This is what the "NFA sets" and `A,C` labels show.
- **States are renumbered breadth-first** (NFA 0, 1, 2…; DFA A, B, C…), so diagrams read left to right and match how the textbook names them.
- **Every algorithm records its intermediate work** (`SubsetStep[]`, `rounds`), so the UI can show the steps instead of only the result.

## Parser

The parser is recursive descent with one function per precedence level, loosest first:

```
union   := concat ( ('|' | '+') concat )*
concat  := postfix ( '.'? postfix )*
postfix := atom ( '*' | '+' | '?' )*
atom    := symbol | ε | ∅ | '(' union ')'
```

Whether `+` means union or one-or-more is decided in the **lexer**, from the notation toggle, so the grammar itself never changes. Errors are `RegexSyntaxError` objects that carry a `pos`, which the UI uses to draw the caret.

## Rendering

`viz/dot.ts` converts the AST, NFA or DFA into Graphviz DOT text. These are pure string functions, with options to highlight active states, hide dead states or show members. `viz/Graph.tsx` lazy-loads `@viz-js/viz` (Graphviz compiled to WebAssembly, about 490 KB gzipped) on first use, so the first page load stays small. It then renders the DOT text to an inline SVG with a fit / actual-size toggle and an SVG download button, which is useful for putting diagrams into the report.

Graphviz handles the layout. Placing automata by hand is hard to do well, and Graphviz output looks like the textbook figures.

## Folder layout

```
src/
  engine/          pure TS, no React
    ast.ts         Regex type, alphabetOf, print
    parser.ts      tokenize + recursive-descent parse
    nfa.ts         Thompson, ε-closure, move
    dfa.ts         subset construction, dead-state marking, run
    minimize.ts    Moore partition refinement
    simulate.ts    step traces for NFA and DFA
    language.ts    samples, emptiness, finiteness, equivalence
    index.ts       compile() pipeline + re-exports
    engine.test.ts 36 Vitest tests
  viz/
    dot.ts         engine → DOT
    Graph.tsx      DOT → SVG (Graphviz WASM)
  components/
    RegexInput.tsx input, symbol keys, notation toggle, examples, error caret
    Layout.tsx     Split, Note, Toggle, DfaTable
    panels/        one component per tab
  App.tsx          state + tabs
  index.css        visual design
```

## Tech stack

| Concern | Choice | Why |
|---|---|---|
| Build | Vite | fast dev server, simple config |
| UI | React 19 + TypeScript | typed engine/UI boundary |
| Styling | Tailwind v4 + hand-written CSS | the design is custom, Tailwind is available for utilities |
| Graphs | Graphviz via `@viz-js/viz` | standard automata layouts, runs in the browser |
| Tests | Vitest | same TypeScript config as the app |
