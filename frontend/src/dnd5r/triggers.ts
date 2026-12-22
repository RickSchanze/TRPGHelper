import type { CharacterDetail } from '../api/types'
import { conditionsFor, featModifier } from './conditions'
import { featNames } from './featRules'
import { modifier, changeHp, type Pool, type State } from './combat'

export function events(
  card: CharacterDetail,
  rows: Pool[],
  amount: number,
  roll = (s: number) => 1 + Math.floor(Math.random() * s)
) {
  const left = (key: string) => rows.find((r) => r.key === key)?.current || 0
  const hp = left('hp'),
    max = rows.find((x) => x.key === 'hp')!.max
  const owned = featNames(card.sheet)
  const pb = card.sheet.combat.proficiencyBonus
  const notes: string[] = []
  const checks: Record<string, string> = {
    侦测: '调查、洞悉',
    探寻: '察觉、生存',
    畜牧: '自然、驯兽',
    医疗: '医药、草药工具',
    招待: '游说、酿酒或厨师工具',
    创造: '奥秘、工匠工具',
    通行: '运动、体操',
    抄录: '历史、书法工具',
    哨戒: '洞悉、察觉',
    阴影: '隐匿、表演',
    暴风: '体操、领航工具',
    守御: '调查、盗贼工具',
  }
  for (const [name, skills] of Object.entries(checks))
    if (owned.includes(name + '龙纹'))
      notes.push(name + '龙纹 · ' + skills + '检定可额外掷 1d' + (owned.includes('高等' + name + '龙纹') ? 6 : 4))
  const markHints: Record<string, string> = {
    侦测: '免费施放识破隐形可与附近生物共享。',
    探寻: '免费猎人印记射程翻倍，可阻止目标从隐形中获益。',
    医疗: '免费疗伤术次数提高到熟练加值。',
    创造: '免费魔化武器升至三环。',
    通行: '免费迷踪步可携同伴传送。',
    抄录: '通晓语言可覆盖 30 尺内至多三名自愿生物。',
    哨戒: '警戒哨卫的同一反应可追加武器或徒手攻击。',
    阴影: '免费隐形术升至三环。',
    暴风: '免费造风术持续期间获得 60 尺飞行速度。',
  }
  for (const [name, hint] of Object.entries(markHints))
    if (owned.includes('高等' + name + '龙纹')) notes.push('高等' + name + '龙纹 · ' + hint)
  const actions: { label: string; hint: string; disabled: boolean; run: () => { changes: State; text: string } }[] = []
  function event(label: string, hint: string, cost: string[], effect: () => [string, State?], blocked = false) {
    if (!rows.some((r) => r.key === cost[0])) return
    const spent: State = {}
    for (const k of cost) spent[k] = (spent[k] ?? left(k)) - 1
    const missing = rows.filter((r) => spent[r.key] < 0).map((r) => r.label)
    actions.push({
      label,
      hint: hint + (missing.length ? ' · 不足 ' + missing.join('、') : ''),
      disabled: !!missing.length || blocked || !hp,
      run() {
        const [message, extra] = effect()
        return { changes: { ...spent, ...extra }, text: label + ' · ' + message }
      },
    })
  }
  for (const c of conditionsFor(card.sheet)) {
    const cost = [c.key]
    if (c.cost === 'speed') cost.push('stepTurn', ...Array(15).fill('speed'))
    else if (c.cost) cost.push(c.cost)
    const hint = { bonus: '附赠动作', action: '动作', reaction: '反应', speed: '' }[c.cost || 'speed']
    event(
      c.title,
      c.feat + ' · ' + c.when + (hint ? ' · ' + hint : ''),
      cost,
      () => {
        if (c.result === '获得英雄激励') return [c.result, { inspiration: 1 }]
        if (c.title === '生命虹吸') return [c.result, changeHp(rows, 50)]
        if (c.result === '豁免 +1d4') return ['豁免 +' + roll(4)]
        return [c.result]
      },
      c.result === '获得英雄激励' && !!left('inspiration')
    )
  }
  if (owned.includes('预言专家') && !left('trigger:先见干预'))
    actions.push({
      label: '恢复先见干预',
      hint: '确认已消耗法术位施放预言法术',
      disabled: false,
      run: () => ({ changes: { 'trigger:先见干预': 1 }, text: '先见干预已恢复' }),
    })
  const familiar = left('pet:魔宠:hp') || left('pet:战斗魔宠:hp')
  if (hp && hp * 2 <= max) {
    if (owned.includes('紫龙指挥官')) notes.push('背水一战 · 浴血期间攻击检定具有优势。')
    if (owned.includes('绝境逢生之恩惠')) notes.push('心体防护 · 浴血期间抵抗力场以外的伤害。')
  }
  if (owned.includes('死亡之触') && !hp) notes.push('死亡之触 · 死亡豁免具有劣势。')
  if (owned.includes('咒火专家')) notes.push('焦灼咒火 · 光耀伤害无视光耀抗性。')
  if (familiar && owned.includes('慰疗魔宠'))
    notes.push('治愈信标 · 魔宠在 120 尺内时，光环内盟友的治疗骰可将 1、2 视为 3。')
  event('异种坚韧', '体质豁免失败时使用反应', ['fortitude', 'reaction'], () => [
    '豁免 +' + roll(owned.includes('高等异种龙纹') ? 6 : 4),
  ])
  event('法术抗性', '对抗法术或魔法效应豁免将失败时', ['resist'], () => ['豁免 +' + roll(6)])
  event('我心如铁', '避免或结束魅惑、恐慌的豁免失败时', ['iron', 'reaction'], () => ['豁免 +' + pb])
  event('咒火之焰', '用附赠动作施放圣火术', ['spark', 'bonus'], () => ['已扣附赠动作和次数'])
  event('鼓励盟友', '30 尺内可见盟友，使用附赠动作', ['encourage', 'bonus'], () => {
    return ['盟友获得 ' + (roll(6) + roll(6) + featModifier(card.sheet, '紫龙指挥官')) + ' 临时生命']
  })
  event('寒冷命中', '攻击命中且造成寒冷伤害，每回合一次', ['chill'], () => ['目标下次豁免 −1d4，至你下回合结束'])
  event('魔宠协助', '魔宠在 5 尺内，使用熟练技能进行属性检定', ['friend'], () => ['本次检定具有优势'], !familiar)
  if (owned.includes('尚武魔宠'))
    event('拦截攻击', '魔宠 5 尺内的生物被命中，消耗魔宠反应', ['petReaction'], () => ['此次攻击 AC +' + pb], !familiar)
  if (owned.includes('元素魔宠'))
    event(
      '能量脉冲',
      '魔宠在 120 尺内，消耗附赠动作和魔宠反应',
      ['petReaction', 'bonus'],
      () => ['5 尺内敏捷豁免失败受到 ' + (roll(4) + roll(4)) + ' 点元素伤害，中型及以下倒地'],
      !familiar
    )
  for (const die of rows.filter((x) => x.key === 'dice' || x.key.startsWith('dice:'))) {
    const sides = Number(die.label.split('d')[1])
    const healDie = () =>
      owned.includes('生机勃发之恩惠') ? sides : Math.max(owned.includes('嗜血') ? 3 : 1, roll(sides))
    event(
      '日之疗愈 d' + sides,
      '处于日光下，使用附赠动作',
      ['sunHeal', 'bonus', die.key],
      () => {
        const n = healDie()
        return ['恢复 ' + Math.min(n, max - hp) + ' 点生命', changeHp(rows, n)]
      },
      hp >= max
    )
    event('恒久共生 d' + sides, '豁免失败后使用反应', ['symbiote', 'reaction', die.key], () => ['豁免 +' + roll(sides)])
    for (const count of [1, 2])
      event(
        '灵感龙纹 ' + count + 'd' + sides,
        '施放戏法，选择 30 尺内另一生物',
        ['markHit', ...Array(count).fill(die.key)],
        () => {
          const n = roll(sides) + (count === 2 ? roll(sides) : 0)
          return ['目标受到 ' + n + ' 力场伤害', { temp: Math.max(left('temp'), n + modifier(card, 'CON')) }]
        }
      )
    if (owned.includes('异种龙纹'))
      event('异种浪涌 d' + sides, '已施放龙纹一环法术，另耗一枚生命骰', [die.key], () => {
        const n = roll(sides)
        return n % 2
          ? ['30 尺内其他生物受到 ' + n + ' 力场伤害，若无目标请对自己结算']
          : ['获得 ' + n + ' 临时生命', { temp: Math.max(left('temp'), n) }]
      })
    event(
      '血腥饕宴 d' + sides,
      '命中浴血目标，构装和亡灵除外',
      ['feast', 'feastTurn', die.key],
      () => {
        const heal = Math.max(0, healDie() + modifier(card, 'CON'))
        return ['恢复 ' + Math.min(heal, max - hp) + ' 点生命', changeHp(rows, heal)]
      },
      hp >= max
    )
    for (const count of [1, 2])
      event(
        '咒火燎原 ' + count + 'd' + sides,
        '自己的法术造成光耀伤害，每回合一次',
        ['fuel', ...Array(count).fill(die.key)],
        () => ['本次伤害 +' + (roll(sides) + (count === 2 ? roll(sides) : 0))]
      )
  }
  for (const [key, title, condition] of [
    ['absorb', '魔法吸收', '非失能，受到法术或魔法效应伤害'],
    ['ward', '活力守御', '受到暗蚀伤害，使用反应'],
  ]) {
    event(
      title,
      condition + '。先在上方输入伤害，再点此处结算',
      key === 'ward' ? [key, 'reaction'] : [key],
      () => {
        const reduce = key === 'ward' ? Array.from({ length: pb }, () => roll(6)).reduce((n, v) => n + v, 0) : roll(4)
        const n = Math.max(0, amount - reduce),
          changes = changeHp(rows, -n)
        if (!changes.hp) changes.focus = 0
        return [
          '减免 ' +
            Math.min(amount, reduce) +
            '，实际伤害 ' +
            n +
            (n && changes.hp && left('focus') ? '，专注豁免 DC ' + Math.min(30, Math.max(10, Math.floor(n / 2))) : ''),
          changes,
        ]
      },
      !Number.isInteger(amount) || amount <= 0
    )
  }
  return { notes, actions }
}
