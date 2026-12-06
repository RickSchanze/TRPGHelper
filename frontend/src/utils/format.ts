export const ritualUsage = '可以作为仪式法术使用'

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
  return (formula ?? '').split(/\r?\n|[ \t]+\+[ \t]+/).map((part, index) => {
    // 旧车卡会把已带加值的简称再拼接一次，例如「精灵 +2 +2」。
    const source = part.trim().replace(/^(.+?)\s+(\+\d+)\s+\2$/, '$1 $2')
    return index > 0 && /^\d+$/.test(source) ? `+${source}` : source
  }).filter(Boolean)
}
