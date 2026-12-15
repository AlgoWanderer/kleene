/** "{a, b}" ; "∅" for an empty list. */
export const setOf = (xs: Array<string | number>, prefix = ''): string =>
  xs.length === 0 ? '∅' : `{${xs.map((x) => `${prefix}${x}`).join(', ')}}`

/** Show the empty string as ε. */
export const showStr = (s: string): string => (s === '' ? 'ε' : s)
