export const ritualUsage = '仪式法术 · 需具备对应的仪式施法能力'
export function ritualForClass(caster?: string | null): string {
  if (caster === '吟游诗人') return '仪式法术 · 须为已知的吟游诗人法术，无需准备，额外花费 10 分钟，不消耗法术位'
  if (caster === '牧师' || caster === '德鲁伊') return '仪式法术 · 须已准备，额外花费 10 分钟，不消耗法术位'
  if (caster === '法师') return '仪式法术 · 记入法术书后无需准备，额外花费 10 分钟，不消耗法术位'
  return caster === '术士' || caster === '圣武士'
    ? `仪式法术 · ${caster}职业不授予仪式施法，通常仍需法术位` : ritualUsage
}

// 施法权限由单独的仪式标签说明，移除旧版说明中重复的通用提示。
export function spellDescription(text?: string | null): string {
  return formatRuleCopy(text).replace(/^可以作为仪式法术使用[。，]/, '')
}

export function formatRuleCopy(text?: string | null): string {
  return (text ?? '')
    .replace(/(?:[\[［]仪式[\]］]|仪式)\s*可施/g, ritualUsage)
    .replace(/(^|[\n。])\[仪式\](?=[。。，、])/g, '$1' + ritualUsage)
    .replace(/(^|[^\d])1\s*(附赠动作|动作|反应)/g, (_, prefix, action) =>
      prefix + (action === '反应' ? '1 次反应' : '1 个' + action))
}

export function formatDate(value?: string | null): string {
  if (!value) {
    return ''
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const pad = (input: number) => String(input).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatDateTime(value?: string | null): string {
  if (!value) {
    return ''
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const pad = (input: number) => String(input).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function attributeSourceLines(formula?: string | null): string[] {
  const text = (formula || '').trim().replace(/＋/g, '+')
  // An older numeric formula can still precede named increases after a new level.
  return text.split(/\r?\n|[ \t]+\+[ \t]+/).flatMap((part, index) => {
    const term = part.trim()
    if (!term) return []
    const numeric = /^(?:(初始(?:值)?|基础值|标准数组|掷骰|手动填写)\s+)?(\+?\s*\d+(?:\s*\+\s*\d+)*)$/.exec(term)
    if (numeric) {
      return (numeric[2].match(/\d+/g) || []).map((value, i) => {
        if (index || i || numeric[2].startsWith('+')) return '+' + value
        return numeric[1] ? numeric[1] + ' ' + value : value
      })
    }
    // 旧车卡会把已带加值的简称再拼接一次，例如「精灵 +2 +2」。
    return [term.replace(/^(.+?)\s+(\+\d+)\s+\2$/, '$1 $2')]
  })
}
