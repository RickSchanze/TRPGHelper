import { part, type StatSource } from '../utils/statSources'
import catalog from './catalog.json'

export const labels: Record<string, string> = {
  STR: '力量',
  CON: '体质',
  SIZ: '体型',
  DEX: '敏捷',
  APP: '外貌',
  INT: '智力',
  POW: '意志',
  EDU: '教育',
  Luck: '幸运',
}
export const traits = Object.keys(labels).filter((k) => k !== 'Luck')
export const fields = ['形象描述', '思想与信念', '重要之人', '意义非凡之地', '宝贵之物', '特质']
export const specialtyTypes = Object.keys(catalog.specialties)
export const jobs = catalog.jobs
export const myth = '克苏鲁神话'
export const credit = '信用评级'
export const custom = '自定义'
export const defaultCaps = { professionCap: catalog.professionCap, interestCap: catalog.interestCap }
export const die = (sides: number) => Math.floor(Math.random() * sides) + 1
export const rollLuck = () => 5 * (die(6) + die(6) + die(6))
export const half = (n: number) => Math.floor(n / 2)
export const fifth = (n: number) => Math.floor(n / 5)
export type Points = Record<string, number>
export type Job = (typeof jobs)[number]

export function newInvestigator() {
  return {
    modern: false,
    age: 25,
    method: 'roll',
    pointBudget: 460,
    baseScores: {} as Points,
    loss: {} as Points,
    education: [] as number[],
    secondLuck: 0,
    job: '',
    basis: '',
    choices: [] as string[],
    customName: '',
    low: 0,
    high: 99,
    ...defaultCaps,
    profession: {} as Points,
    interest: {} as Points,
    extra: [] as string[],
    motherTongue: '',
    name: '',
    gender: '',
    birth: '',
    home: '',
    story: {} as Record<string, string>,
    key: '',
    assets: '',
    gear: '',
    companions: '',
  }
}
export type Investigator = ReturnType<typeof newInvestigator>
const minimum = (key: string) => (key === 'INT' || key === 'SIZ' ? 40 : 15)
export const minBudget = traits.reduce((total, key) => total + minimum(key), 0)
export const maxBudget = traits.length * 90
export function validBudget(n: number) {
  return Number.isInteger(n) && n >= minBudget && n <= maxBudget
}

// Fill the lowest scores first, without touching Luck or the age rolls.
export function distribute(c: Investigator) {
  if (!validBudget(c.pointBudget)) return
  for (const key of traits) c.baseScores[key] = minimum(key)
  let remaining = c.pointBudget - minBudget
  for (let score = 15; remaining > 0; score++) {
    for (const key of traits) {
      if (remaining && c.baseScores[key] === score) {
        c.baseScores[key]++
        remaining--
      }
    }
  }
}

function purchaseError(c: Investigator, pts: number) {
  if (c.method !== 'buy') return ''
  if (!validBudget(c.pointBudget)) return '购点总额须为 ' + minBudget + '–' + maxBudget + ' 的整数'
  for (const key of traits) {
    const value = c.baseScores[key]
    if (!Number.isInteger(value) || value < minimum(key) || value > 90)
      return labels[key] + '须为 ' + minimum(key) + '–90 的整数'
  }
  const left = c.pointBudget - pts
  return left > 0 ? '还需分配 ' + left + ' 点' : left < 0 ? '已超出 ' + -left + ' 点' : ''
}
export function generate(c: Investigator, method: string) {
  const scores: Points = {}
  for (const k of traits) {
    scores[k] =
      method === 'buy'
        ? k === 'EDU'
          ? 75
          : 55
        : ['SIZ', 'INT', 'EDU'].includes(k)
          ? 5 * (die(6) + die(6) + 6)
          : rollLuck()
  }
  scores.Luck = rollLuck()
  c.baseScores = scores
  c.method = method
  if (method === 'buy' && c.pointBudget !== 460) distribute(c)
  c.loss = {}
  // Keep the same random draws across age edits and draft restores.
  c.education = Array.from({ length: 8 }, (_, i) => die(i % 2 ? 10 : 100))
  c.secondLuck = rollLuck()
}
export function ageRule(age: number) {
  const tier = Math.max(0, Math.min(5, Math.floor(age / 10) - 3))
  const teen = age >= 15 && age < 20
  return {
    teen,
    tier,
    checks: teen ? 0 : Math.min(4, tier + 1),
    cost: teen ? 5 : [0, 5, 10, 20, 40, 80][tier] || 0,
    keys: teen ? ['STR', 'SIZ'] : tier ? ['STR', 'CON', 'DEX'] : [],
  }
}
export function adjust(c: Pick<Investigator, 'age' | 'method' | 'baseScores' | 'loss' | 'education' | 'secondLuck'>) {
  const sources: Record<string, StatSource[]> = {}
  const a = ageRule(c.age),
    v: Points = { ...c.baseScores },
    log: string[] = []
  if (!v.Luck) {
    for (const key of Object.keys(labels)) v[key] = 0
    return { v, log, sources }
  }
  for (const key of Object.keys(v))
    sources[key] = [part(c.method === 'buy' && key !== 'Luck' ? '购点' : '掷骰', v[key], true)]
  for (const k of a.keys) v[k] -= c.loss[k] || 0
  v.APP = Math.max(0, v.APP - a.tier * 5)
  if (a.teen) {
    v.EDU -= 5
    v.Luck = Math.max(v.Luck, c.secondLuck)
  }
  for (const key of Object.keys(sources)) {
    const change = v[key] - c.baseScores[key]
    if (change) sources[key].push(part(key === 'Luck' ? '少年幸运取高' : '年龄调整', change))
  }
  for (let i = 0; i < a.checks; i++) {
    const d = c.education[2 * i],
      before = v.EDU
    if (d > before) v.EDU = Math.min(99, before + c.education[2 * i + 1])
    if (v.EDU > before) sources.EDU.push(part('教育成长 ' + (i + 1), v.EDU - before))
    log.push(
      'D100 掷出 ' +
        d +
        (d > before ? ' ＞ ' : ' ≤ ') +
        before +
        (d > before ? '，教育 +' + (v.EDU - before) : '，不变'),
    )
  }
  return { v, log, sources }
}
export function derived(v: Points, age: number) {
  const sum = v.STR + v.SIZ
  const band = sum < 65 ? 0 : sum < 85 ? 1 : sum < 125 ? 2 : sum < 165 ? 3 : 4
  const move = v.STR < v.SIZ && v.DEX < v.SIZ ? 7 : v.STR > v.SIZ && v.DEX > v.SIZ ? 9 : 8
  return {
    HP: Math.floor((v.CON + v.SIZ) / 10),
    MP: fifth(v.POW),
    SAN: v.POW,
    MOV: move - ageRule(age).tier,
    DB: ['−2', '−1', '0', '+1D4', '+1D6'][band],
    体格: band - 2,
  }
}
export function finances(cr: number, modern: boolean) {
  const i = cr < 1 ? 0 : cr < 10 ? 1 : cr < 50 ? 2 : cr < 90 ? 3 : cr < 99 ? 4 : 5
  const cash = [0.5, cr, cr * 2, cr * 5, cr * 20, 50000][i]
  const assets = [0, 10, 50, 500, 2000, 0][i] * cr
  const format = (n: number) => '$' + String(n * (modern ? 20 : 1)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return {
    生活水平: ['身无分文', '贫穷', '标准', '小康', '富裕', '富豪'][i],
    现金: format(cash),
    其他资产: i === 5 ? format(5000000) + '+' : format(assets),
    消费水平: format([0.5, 2, 10, 50, 250, 5000][i]),
  }
}
export function bases(c: Investigator, v: Points) {
  const result: Points = { ...catalog.skills, 母语: v.EDU, 闪避: half(v.DEX), 信用评级: 0 }
  if (!c.modern) for (const k of catalog.modern) delete result[k]
  const groups: Points = catalog.specialties
  for (const s of c.extra) result[s] = groups[s.split('（')[0]]
  return result
}
export function matches(slot: string, name: string) {
  if (name === myth || name === credit) return false
  if (slot === '自选' || slot === '专业') return true
  const groups: Record<string, string[]> = catalog.groups
  return (groups[slot] || slot.split('/')).some((x) => name === x || name.startsWith(x + '（'))
}
export function slotOptions(slot: string, names: string[]) {
  return names.filter((n) => matches(slot, n))
}
export function setOccupation(c: Investigator, job?: Job) {
  c.job = job?.name || ''
  c.basis = job?.attributes[0] || ''
  c.profession = {}
  c.interest = {}
  c.choices = job?.slots.map((s) => (Object.prototype.hasOwnProperty.call(catalog.skills, s) ? s : '')) || []
}
const sum = (p: Points) => Object.values(p).reduce((s, n) => s + n, 0)
export function sheet(c: Investigator) {
  const { v, log } = adjust(c),
    a = ageRule(c.age)
  const job = jobs.find((j) => j.name === c.job)
  const pts = traits.reduce((s, k) => s + (c.baseScores[k] || 0), 0)
  const base = bases(c, v),
    names = Object.keys(base)
  const work = v.EDU * 2 + (v[c.basis] || 0) * 2,
    hobby = v.INT * 2
  const left = work - sum(c.profession),
    free = hobby - sum(c.interest)
  const range = job?.name === custom ? [c.low, c.high] : [job?.min || 0, job?.max || 0]
  const taken = a.keys.reduce((s, k) => s + (c.loss[k] || 0), 0)
  const skills = names.map((name) => {
    const p = c.profession[name] || 0,
      h = c.interest[name] || 0
    const work = name === credit || c.choices.includes(name)
    const cap = name === credit ? range[1] : name === myth ? 0 : work ? c.professionCap : c.interestCap
    const total = base[name] + p + h
    return {
      name,
      base: base[name],
      p,
      h,
      total,
      work,
      cap,
      // A high natural score (e.g. EDU for 母语) is retained, but cannot be increased.
      excess: Math.max(0, total - Math.max(base[name], cap)),
    }
  })
  const cr = (c.profession[credit] || 0) + (c.interest[credit] || 0)
  const creditError = cr < range[0] || cr > range[1] ? '请将信用评级调整至 ' + range.join('–') : ''
  const over = skills.find((x) => x.excess > 0)
  const invalidCap = [c.professionCap, c.interestCap].some((n) => !Number.isInteger(n) || n < 1 || n > 99)
  const used = fields.filter((k) => c.story[k]?.trim())
  const budgetError = purchaseError(c, pts)
  const errors = [
    !v.Luck
      ? '先生成调查员属性'
      : !Number.isInteger(c.age) || c.age < 15 || c.age > 89
        ? '标准年龄修正表适用 15 至 89 岁'
        : budgetError
          ? budgetError
          : taken !== a.cost
            ? '年龄扣点需要合计 ' + a.cost + ' 点'
            : a.keys.some((k) => v[k] < 1)
              ? '身体属性扣点后至少保留 1 点'
              : '',
    !job
      ? '选择一项职业'
      : job.name === custom && (!c.customName.trim() || c.low > c.high || c.high > 99)
        ? '请补全职业名称和信用范围'
        : c.choices.length !== job.slots.length ||
            job.slots.some((slot, i) => !names.includes(c.choices[i]) || !matches(slot, c.choices[i]))
          ? '请选齐本职技能及专攻'
          : new Set(c.choices).size !== c.choices.length
            ? '本职技能不能重复，请更换其中一项'
            : '',
    invalidCap
      ? '技能上限请填写 1–99 的整数'
      : left < 0 || free < 0
        ? (left < 0 ? '本职点超出 ' + -left : '兴趣点超出 ' + -free) + ' 点'
        : creditError
          ? creditError
          : over
            ? over.name + ' 上限 ' + over.cap + '%，请减少 ' + over.excess + ' 点'
            : '',
    !c.name.trim()
      ? '请填写调查员姓名'
      : used.length < 3
        ? '请至少填写三项背景'
        : !used.includes(c.key)
          ? '请选择一项已填写的关键背景连接'
          : '',
    '',
  ]
  return {
    v,
    log,
    a,
    job,
    pts,
    derived: derived(v, c.age),
    skills,
    names,
    left,
    free,
    work,
    hobby,
    cr,
    creditError,
    range,
    taken,
    errors,
    wealth: finances(cr, c.modern),
  }
}
export function payload(c: Investigator) {
  return {
    systemCode: 'coc7',
    age: c.age,
    name: c.name.trim(),
    occupation: c.job === custom ? c.customName.trim() : c.job,
    summary: [c.modern ? '现代' : '1920 年代', c.home, c.story[c.key]]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 500),
    sheet: {
      investigator: c,
      gender: c.gender,
      appearance: c.story['形象描述'],
      items: c.gear.split('\n').filter(Boolean),
      background: fields
        .filter((k) => c.story[k])
        .map((k) => (k === c.key ? '★ ' : '') + k + ' · ' + c.story[k])
        .join('\n'),
    },
  }
}
