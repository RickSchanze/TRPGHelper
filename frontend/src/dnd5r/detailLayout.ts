type Block =
  | { type: 'facts'; rows: { label: string; value: string }[] }
  | { type: 'table'; rows: string[][] }
  | { type: 'heading' | 'paragraph' | 'bullet' | 'note'; text: string }

// The guide uses full-width spaces for fields and a full-width bar between table cells.
export function detailLayout(content: string, key: string) {
  const blocks: Block[] = []
  const credits = new Set<string>()
  const kind = key.split('/')[1]
  function fact(label: string, value: string) {
    const last = blocks[blocks.length - 1]
    if (last?.type === 'facts') last.rows.push({ label, value })
    else blocks.push({ type: 'facts', rows: [{ label, value }] })
  }
  function heading(text: string) {
    blocks.push({ type: 'heading', text })
  }
  const lines = content.split('\n').map((line) => line.trim()).filter(Boolean)
  for (const [index, line] of lines.entries()) {
    if (line.startsWith('译者　')) {
      credits.add(line.slice(3))
      continue
    }
    if (line.includes(' ｜ ')) {
      const cells = line.split(' ｜ ')
      const last = blocks[blocks.length - 1]
      if (last?.type === 'table' && last.rows[0].length === cells.length) last.rows.push(cells)
      else blocks.push({ type: 'table', rows: [cells] })
      continue
    }
    const section = line.match(/^(?:•\s*)?【([^】]+)】(.*)$/)
    if (section) {
      heading(section[1].replace(/[：:]$/, ''))
      if (section[2]) blocks.push({ type: 'paragraph', text: section[2] })
      continue
    }
    if (/^(一级特性|\d+ 级特性|子职法术)$/.test(line) ||
        (line.length <= 16 && !line.includes('　') && lines[index + 1]?.includes(' ｜ '))) {
      heading(line)
      continue
    }
    const source = line.match(/^(.+) · (\d+ 级)$/)
    if (source) {
      fact(kind === '子职' ? '所属职业' : '来源', source[1])
      fact('获得等级', source[2])
      continue
    }
    const fields = line.split('　')
    if (fields.length > 1 && fields.length % 2 === 0 && fields.every((v, i) => i % 2 || v.length <= 6)) {
      for (let i = 0; i < fields.length; i += 2) fact(fields[i], fields[i + 1])
      continue
    }
    if (line.startsWith('• ')) blocks.push({ type: 'bullet', text: line.slice(2) })
    else if (/^\d+ 级起$/.test(line)) fact('等级要求', line)
    else if (/^(战斗风格|起源专长|随背景选择|标准语言|稀有语言)$/.test(line)) fact('类型', line)
    else if (line === '需要同调') fact('同调', '需要')
    else if (kind === '选择' && /^魔契师 \d+ 级/.test(line)) fact('先决条件', line)
    else if (kind === '新增方案' && index === 0) fact('学习条件', line)
    else if (kind === '属性来源') fact(index === 0 ? '来源' : '计算', line)
    else if (kind === '技能' && index === 1) fact('关联属性', line)
    else if (kind === '血系' && index === 1) fact('血系能力', line)
    else if (kind === '武器' && index === 0) {
      const [damage, mastery] = line.split(' · ')
      fact('伤害', damage)
      if (mastery) fact('精通属性', mastery)
    } else if (kind === '武器' && line.endsWith(' 尺')) fact('射程', line)
    else if (kind === '武器' && /^(简易|军用)武器$/.test(line)) fact('类别', line)
    else blocks.push({ type: 'paragraph', text: line })
  }
  if (credits.size) blocks.push({ type: 'note', text: '译者　' + [...credits].join('、') })
  return blocks
}
