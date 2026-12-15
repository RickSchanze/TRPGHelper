import { z } from 'zod'
import DOMPurify from 'dompurify'

export const uid = () =>
  z.uuid().parse(
    crypto.randomUUID?.() ??
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const n = crypto.getRandomValues(new Uint8Array(1))[0] & 15
        return (c === 'x' ? n : (n & 3) | 8).toString(16)
      }),
  )
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
export const types = ['开始', '叙事', '对话', '调查', '检定', '战斗', '分支', '事件', '结局'] as const
export const categories = ['NPC', '怪物', '线索', '物品', '图片', '音乐', '环境音', '音效', '变量'] as const
export type Kind = (typeof categories)[number]
export const sound = (k: Kind) => ['音乐', '环境音', '音效'].includes(k)
export const actor = (k: Kind) => k === 'NPC' || k === '怪物'
export const clean = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p',
      'br',
      'hr',
      'em',
      'i',
      'u',
      'b',
      'strong',
      's',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ol',
      'ul',
      'li',
      'blockquote',
      'pre',
      'code',
    ],
    ALLOWED_ATTR: [],
  })
export function paragraphs(value: string) {
  const p = document.createElement('p')
  return value
    .split('\n')
    .map((line) => {
      p.textContent = line
      return p.outerHTML
    })
    .join('')
}
const id = z.uuid(),
  str = z.string(),
  num = z.number()
const named = z.object({ id, name: str })
export const mediaSchema = z.object({
  id,
  mime: str.regex(/^(image\/(png|jpeg|gif|webp|avif)|audio\/[a-z0-9.+-]+)$/i),
  size: num.int().positive().max(67108864),
})
export type Media = z.infer<typeof mediaSchema>
const assetSchema = named.extend({
  kind: z.enum(categories),
  description: str,
  secret: str,
  fields: z.record(str, str),
  media: mediaSchema.optional(),
  value: str,
  dataType: z.enum(['开关', '数字', '文本']),
  hp: str,
  san: str,
  initiative: str,
  dice: str,
  volume: num.min(0).max(1),
  loop: z.boolean(),
  favorite: z.boolean(),
  tag: str,
  links: z.array(z.object({ target: id, label: str })),
})
export type Asset = z.infer<typeof assetSchema>
export function asset(kind: Kind, name: string): Asset {
  return {
    id: uid(),
    kind,
    name,
    description: '',
    secret: '',
    fields: {},
    hp: '',
    san: '',
    initiative: '',
    dice: '',
    value: actor(kind) ? '是' : '否',
    dataType: '开关',
    volume: 0.5,
    loop: kind !== '音效',
    favorite: false,
    tag: '',
    links: [],
  }
}
const rule = z.object({
  key: str,
  op: z.enum(['等于', '不等于', '≥', '≤', '>', '<', '设为', '增加']),
  value: str,
})
export type Rule = z.infer<typeof rule>
const route = z.object({ id, to: id, label: str, when: z.array(rule), then: z.array(rule) })
export type Route = z.infer<typeof route>
export const branch = (to: string, label = '继续'): Route => ({ id: uid(), to, label, when: [], then: [] })
const useAsset = z.object({ id, n: num.int().min(1).max(100), round: num.int().min(1), trigger: str })
const sceneSchema = named.extend({
  chapter: str,
  type: z.enum(types),
  text: str,
  secret: str,
  x: num,
  y: num,
  assets: z.array(useAsset),
  routes: z.array(route),
  fade: num,
  dice: str,
})
export type Scene = z.infer<typeof sceneSchema>
export function scene(name: string, chapter = '第一章', x = 0, y = 0): Scene {
  return {
    id: uid(),
    name,
    chapter,
    type: '叙事',
    text: '',
    secret: '',
    x,
    y,
    assets: [],
    routes: [],
    fade: 2,
    dice: '',
  }
}
export function attach(s: Scene, a: Asset, n = 1) {
  if (!s.assets.some((r) => r.id === a.id)) s.assets.push({ id: a.id, n, round: 1, trigger: '' })
}
const bookSchema = named
  .extend({
    system: str,
    summary: str,
    updated: num,
    scenes: z.array(sceneSchema).min(1),
    library: z.array(assetSchema),
  })
  .superRefine((b, ctx) => {
    const ids = new Set(b.scenes.map((s) => s.id)),
      resources = new Set(b.library.map((a) => a.id))
    if (
      ids.size !== b.scenes.length ||
      resources.size !== b.library.length ||
      b.library.some((a) => a.links.some((l) => !resources.has(l.target))) ||
      b.scenes.some((s) => s.routes.some((r) => !ids.has(r.to)) || s.assets.some((a) => !resources.has(a.id)))
    )
      ctx.addIssue({ code: 'custom', message: '有重复编号或失效引用' })
  })
export type Book = z.infer<typeof bookSchema>
export const isCoc = (system: string) => /coc|克苏鲁/i.test(system)
export const isDnd = (system: string) => /dnd|d&d|龙与地下城/i.test(system)
export function book(name: string): Book {
  const start = scene('序幕')
  start.type = '开始'
  return { id: uid(), name, system: '通用', summary: '', updated: Date.now(), scenes: [start], library: [] }
}
export const entry = (b: Book) => b.scenes.find((s) => s.type === '开始') || b.scenes[0]
export function sample() {
  const b = book('雾隐庄园 · 示例')
  b.summary = '一场雨夜调查。试着从大厅分头寻找密道，再进入地下室。'
  const [start] = b.scenes
  start.name = '抵达庄园'
  start.text = paragraphs('雷声滚过屋脊。门廊里，一个提着风灯的身影正朝你们招手。')
  const hall = scene('庄园大厅', '第一章', 0, 156),
    study = scene('调查书房', '第一章', -154, 324),
    talk = scene('询问管家', '第一章', 154, 324),
    fight = scene('密道里的脚步', '第二章', 0, 505),
    end = scene('天色将明', '第二章', 0, 667)
  hall.type = '分支'
  hall.text = paragraphs('挂钟停在了午夜。厚厚的地毯上，有两行新鲜的泥脚印。')
  hall.secret = '脚印分别通往书房和管家的值班室。'
  study.type = '调查'
  study.dice = '1d20+3'
  study.text = paragraphs('抽屉里压着一张泛黄的地图。')
  talk.type = '对话'
  talk.text = paragraphs('管家把风灯搁到窗台上，问你们是否听见了楼下的动静。')
  fight.type = '战斗'
  fight.text = paragraphs('墙壁上的影子突然脱离石面，挡住了去路。')
  end.type = '结局'
  end.text = paragraphs('雨停了。通往山下的路重新出现在晨雾中。')
  const npc = asset('NPC', '管家威廉'),
    clue = asset('线索', '地下室地图'),
    enemy = asset('怪物', '游荡的影子')
  npc.fields = { 身份: '庄园管家', 口癖与语气: '总把声音压得很低', 好感度: '20' }
  npc.secret = '听到挂钟敲响时，他躲进了书房。'
  npc.description = '提着风灯的老人。'
  clue.description = '一条暗道从挂钟后通往地下室。'
  enemy.hp = '12'
  enemy.initiative = '10'
  enemy.dice = '1d6+2'
  b.library = [npc, clue, enemy]
  attach(start, npc)
  attach(study, clue)
  attach(talk, npc)
  attach(fight, enemy, 2)
  start.routes = [branch(hall.id, '跟随管家')]
  hall.routes = [branch(study.id, '检查脚印'), branch(talk.id, '找管家谈谈')]
  study.routes = [
    { ...branch(fight.id, '带走地图，前往密道'), then: [{ key: clue.id, op: '设为', value: '是' }] },
    branch(hall.id, '返回'),
  ]
  talk.routes = [
    { ...branch(fight.id, '请管家带路'), when: [{ key: clue.id, op: '等于', value: '是' }] },
    branch(hall.id, '返回'),
  ]
  fight.routes = [branch(end.id, '离开庄园')]
  b.scenes.push(hall, study, talk, fight, end)
  return b
}
const person = named.extend({ initiative: str, hp: str, san: str, status: str, encounter: id.optional() })
export type Person = z.infer<typeof person>
const runSchema = named
  .extend({
    snapshot: bookSchema,
    current: id,
    trail: z.array(id),
    values: z.record(str, str),
    revealed: z.array(id),
    notes: str,
    round: num,
    turn: str,
    party: z.array(person),
    rolls: z.array(str),
    deployed: z.array(str),
    updated: num,
  })
  .refine((r) => r.snapshot.scenes.some((s) => s.id === r.current))
export type Run = z.infer<typeof runSchema>
export function options(b: Book) {
  return [
    { key: 'time', name: '游戏时间（分钟）', value: '0' },
    { key: 'roll', name: '最近暗骰', value: '0' },
    ...b.library.flatMap((a) => {
      const opt = { key: a.id, name: a.name, value: a.value }
      if (actor(a.kind))
        return [
          { ...opt, name: a.name + ' · 存活' },
          { key: a.id + '-favor', name: a.name + ' · 好感', value: a.fields['好感度'] || '0' },
        ]
      return ['物品', '线索', '变量'].includes(a.kind) ? [opt] : []
    }),
  ]
}
export function run(b: Book, name: string): Run {
  return {
    id: uid(),
    name,
    snapshot: clone(b),
    current: entry(b).id,
    trail: [],
    values: Object.fromEntries(options(b).map((o) => [o.key, o.value])),
    revealed: [],
    notes: '',
    round: 1,
    turn: '',
    party: [],
    rolls: [],
    deployed: [],
    updated: Date.now(),
  }
}
export function meets(r: Run, route: Route) {
  return route.when.every(({ key, op, value }) => {
    const v = r.values[key]
    if (v === undefined) return false
    switch (op) {
      case '等于':
        return v === value
      case '不等于':
        return v !== value
      case '≥':
        return +v >= +value
      case '≤':
        return +v <= +value
      case '>':
        return +v > +value
      case '<':
        return +v < +value
      default:
        return false
    }
  })
}
export function travel(r: Run, route: Route) {
  for (const { key, value, op } of route.then) {
    if (!Object.hasOwn(r.values, key)) continue
    r.values[key] = op === '增加' ? String((Number(r.values[key]) || 0) + (Number(value) || 0)) : value
  }
  r.trail.push(r.current)
  r.current = route.to
}
export const workspace = z.object({
  version: z.literal(1),
  books: z.array(bookSchema),
  runs: z.array(runSchema),
  versions: z.array(named.extend({ snapshot: bookSchema, created: num })).default([]),
})
export type Workspace = z.infer<typeof workspace>
export function empty(): Workspace {
  const b = book('追书人')
  return { version: 1, books: [b, sample()], runs: [], versions: [] }
}
export const allBooks = (w: Workspace) => [
  ...w.books,
  ...w.runs.map((r) => r.snapshot),
  ...w.versions.map((v) => v.snapshot),
]
export function mediaList(w: Workspace) {
  const files = new Map<string, Media>()
  for (const b of allBooks(w)) for (const a of b.library) if (a.media) files.set(a.media.id, a.media)
  return [...files.values()]
}
