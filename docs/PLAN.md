# Kleene* — Project Plan

**Course:** Theory of Computation · **Topic:** Regular expressions and finite automata
**Deliverable:** An interactive web app that turns a regular expression into the equivalent finite automata and shows every step of each construction.

## 1. Problem statement

Students learn that regular expressions, ε-NFAs and DFAs all describe the same class of languages (Kleene's theorem). In class this is done by hand: draw Thompson's NFA, fill in the subset-construction table, then minimise. That work is slow and easy to get wrong, and a static textbook figure cannot show how a machine runs on a string.

Kleene* automates the whole chain and keeps each step visible, so it can be used to check homework and to understand the algorithms.

## 2. Objectives

1. Accept a regular expression in textbook notation (`+` is union) or programmer notation (`|` is union and `+` is one-or-more).
2. Show the **parse tree**, so operator precedence is visible.
3. Build the **ε-NFA** by Thompson's construction, as a diagram and a transition table with ε-closures.
4. Convert it to a **DFA** by subset construction, showing each `ε-closure(move(T, a))` computation.
5. **Minimise** the DFA by partition refinement, showing each round Π₀, Π₁, … (the k-equivalence method).
6. **Simulate** any machine on an input string step by step, highlighting the active states.
7. **Test** many strings at once, and list sample strings that are and are not in the language.
8. Decide whether **two expressions are equivalent**, and give the shortest counterexample when they are not.

## 3. Scope

| In scope | Out of scope |
|---|---|
| Operators: union, concatenation, `*`, `+`, `?`, ε, ∅, parentheses, escapes | Character classes `[a-z]`, `{m,n}` repetition, back-references |
| Single-character symbols | Multi-character tokens |
| Everything runs client-side | Server, accounts, saving to a database |
| DFA → regex (state elimination) | Planned as a stretch goal, not built |

## 4. Algorithms used

| Step | Algorithm | Complexity |
|---|---|---|
| Parse | Recursive descent, one function per precedence level | O(n) |
| Regex → ε-NFA | Thompson's construction | O(n) states and edges |
| ε-NFA → DFA | Subset (powerset) construction over reachable subsets | O(2ⁿ) worst case |
| DFA → minimal DFA | Moore's partition refinement | O(k·n²) |
| Simulation | Set-of-states (NFA), single state (DFA) | O(len · n) |
| Equivalence | BFS over the product automaton | O(n₁·n₂·k) |
| Samples | Shortlex BFS over the DFA | bounded by a work limit |

## 5. Milestones

| # | Milestone | Status |
|---|---|---|
| 1 | Project setup (Vite, React, TypeScript, Tailwind, Vitest) | ✅ |
| 2 | Engine: parser, Thompson, subset construction, minimisation | ✅ |
| 3 | Engine tests, including checking against JavaScript's `RegExp` on every string up to length 6 | ✅ 36 tests |
| 4 | Graph rendering with Graphviz (WebAssembly) | ✅ |
| 5 | UI: input, parse tree, NFA, DFA and minimal DFA panels | ✅ |
| 6 | Step-by-step simulator, string tester, equivalence checker | ✅ |
| 7 | Documentation (this plan, architecture, README) | ✅ |
| 8 | Stretch: DFA → regex, export to PNG, deploy | ☐ |

## 6. Testing strategy

- **Oracle testing.** For 14 expressions, every string up to length 6 (plus a symbol outside the alphabet) is run through the NFA, DFA and minimal DFA. Each result must match JavaScript's built-in `RegExp`.
- **Known answers.** `(a+b)*abb` must give the textbook 5-state DFA (A–E) and a 4-state minimal DFA. `(a|b)*a(a|b)(a|b)` must need 2³ = 8 states.
- **Parser errors.** 10 malformed inputs must each fail at the right character position.
- **Language questions.** Emptiness, finiteness, shortlex samples, and equivalence with a shortest counterexample.
