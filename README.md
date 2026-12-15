# Kleene*

Type a regular expression and see it rebuilt as a machine: parse tree → Thompson ε-NFA → subset-construction DFA → minimal DFA, with every step shown. Includes a step-by-step simulator, a string tester and an equivalence checker.

Built for a Theory of Computation assignment.

**Live:** https://algowanderer.github.io/kleene/

## Run

```bash
npm install
npm run dev      # http://localhost:5173/kleene/
npm test         # 706 engine tests (about 3 s)
npm run build    # static site in dist/
```

## Notation

| Write | Meaning |
|---|---|
| `a+b` or `a\|b` | union (textbook mode, the default) |
| `ab` or `a.b` | concatenation |
| `a*` | Kleene star |
| `a+` | one or more (programmer mode only) |
| `a?` | optional |
| `ε` / `∅` | empty string / empty set (on-screen keys provided) |
| `\*` | a literal `*` |

## Docs

- [docs/PLAN.md](docs/PLAN.md): objectives, scope, algorithms, milestones, testing
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): pipeline, data model, design decisions, folder layout
