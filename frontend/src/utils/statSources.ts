export type StatSource = { label: string; value: number; base: boolean }

export function part(label: string, value: number, base = false): StatSource {
  return { label, value, base }
}

export function total(parts: StatSource[]) {
  return parts.reduce((sum, p) => sum + p.value, 0)
}

export function signed(value: number) {
  return value >= 0 ? '+' + value : String(value)
}

// Always reconcile against the saved number. Older cards may lack the underlying choices.
export function explain(parts: StatSource[], saved = total(parts), remainder = '未记录调整') {
  if (!parts.length) return ['角色卡记录 ' + saved]
  const lines = parts.map(p => p.label + ' ' + (p.base ? p.value : signed(p.value)))
  const difference = saved - total(parts)
  if (difference) lines.push(remainder + ' ' + signed(difference))
  return lines
}
