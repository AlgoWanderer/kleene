import type { Regex } from './ast'
import { subsetConstruction, type SubsetResult } from './dfa'
import { minimize, type MinimizeResult } from './minimize'
import { thompson, type NFA } from './nfa'
import { parse, RegexSyntaxError, type ParseOptions } from './parser'

export * from './ast'
export * from './dfa'
export * from './language'
export * from './minimize'
export * from './nfa'
export * from './parser'
export * from './simulate'

/** Everything built from one regular expression, stage by stage. */
export interface Pipeline {
  source: string
  ast: Regex
  nfa: NFA
  subset: SubsetResult
  min: MinimizeResult
}

export type CompileResult = { ok: true; pipeline: Pipeline } | { ok: false; error: RegexSyntaxError }

/** regex text → AST → ε-NFA → DFA → minimal DFA */
export function compile(source: string, opts: ParseOptions): CompileResult {
  try {
    const ast = parse(source, opts)
    const nfa = thompson(ast)
    const subset = subsetConstruction(nfa)
    const min = minimize(subset.dfa)
    return { ok: true, pipeline: { source, ast, nfa, subset, min } }
  } catch (e) {
    if (e instanceof RegexSyntaxError) return { ok: false, error: e }
    throw e
  }
}
