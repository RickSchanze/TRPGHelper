import type { CharacterDetail } from '../api/types'
import { classLevel, hasPath } from './multiclass'
import { featNames } from './featRules'
import type { Pool, State } from './combat'
import { isRitual } from './books'

// Alternate forms keep the spell's cost and duration but have their own AC and HP.
interface Form {
  name: string
  hp: number
  ac: number
}
interface Companion {
  name: string
  forms: Form[]
  base: number
  step: number
  cost: string
  hint: string
  timed?: boolean
  focus?: boolean
  action?: boolean
  command?: boolean
  revive?: boolean
  permanent?: boolean
}
export function companions(card: CharacterDetail) {
  const list: Companion[] = []
  const level = (name: string) => classLevel(card, name)
  const mod = (key: string) => Math.floor(((card.sheet.attributes.find((a) => a.key === key)?.value || 10) - 10) / 2)
  const art = level('奇械师'),
    ranger = level('游侠')
  function pet(name: string, hp: number, ac: number, hint: string, config: Partial<Companion> = {}) {
    list.push({ name, forms: [{ name, hp, ac }], base: 0, step: 0, cost: '', hint, command: true, ...config })
  }
  const revive = '死亡未超过 1 小时可用魔法动作消耗法术位，1 分钟后满血复活。长休后可重新召唤。'
  if (hasPath(card, '战地匠师'))
    pet('钢铁守卫', 5 + 5 * art, 12 + mod('INT'), revive + ' 5 尺内可见生物攻击其他目标时可招架，使攻击具有劣势。', {
      revive: true,
      permanent: true,
    })
  if (hasPath(card, '驯兽师')) {
    const form = Object.entries(card.sheet.featureChoices).find(([k]) => k.startsWith('原初伴侣 · '))?.[1] || '大地野兽'
    pet(form, (form === '天空野兽' ? 4 : 5) * (ranger + 1), 13 + mod('WIS'), revive + ' 也可用一次攻击换取野兽攻击。', {
      revive: true,
      permanent: true,
    })
  }
  if (hasPath(card, '契灵宗主'))
    pet(
      '契灵伙伴',
      4 + 4 * level('魔契师'),
      13 + mod('CHA'),
      '降至 0 点后可用 1 分钟仪式重新显化。也可用一次攻击换取契灵打击。',
      { permanent: true }
    )
  if (hasPath(card, '魔炮师'))
    for (let i = 1; i <= (art >= 15 ? 2 : 1); i++)
      pet(
        '魔能炮台 ' + i,
        5 * art,
        18,
        '持续 1 小时。60 尺内以附赠动作激活。修复术恢复 2d6。' + (art >= 15 ? '两门炮可同时激活。' : ''),
        { base: 1, cost: 'sub-魔能炮台 · 免费', timed: true, action: true }
      )
  if (hasPath(card, '苏生师'))
    pet('苏生伴兵', 5 + 5 * art, 10 + mod('INT'), '使用工匠工具创造，长休结束或主人死亡时消失。', {
      base: 1,
      cost: 'createReborn',
      action: true,
    })
  if (hasPath(card, '龙兽守卫'))
    pet('龙兽伙伴', 5 + 5 * ranger, 14 + card.sheet.combat.proficiencyBonus, '使用动作召唤，长休后恢复免费次数。', {
      base: 1,
      cost: 'sub-龙兽伙伴 · 免费',
      action: true,
    })
  if (hasPath(card, '野火结社'))
    pet('野火精魂', 5 + 5 * level('德鲁伊'), 13, '消耗一次荒野形态，持续 1 小时。', {
      cost: 'wild',
      timed: true,
      action: true,
    })
  if (hasPath(card, '创造学院') && level('吟游诗人') >= 6)
    pet('舞空物品', 10 + 5 * level('吟游诗人'), 16, '持续 1 小时。可随诗人激励一同指挥。', {
      base: 3,
      cost: 'danceItem',
      timed: true,
      action: true,
    })
  const known = (name: string) =>
    card.sheet.resourceValues?.['pet:' + (name === '寻获魔宠' ? '魔宠' : name)] ||
    card.sheet.spells?.some((s) => s.name === name && (isRitual(name) || !s.note?.endsWith('法术书')))
  const chain = card.sheet.spells?.some((s) => s.name === '寻获魔宠' && s.note?.endsWith('链之魔契'))
  const familiar = featNames(card.sheet).includes('魔宠密友') ? card.level * 2 : 0
  const animals: [string, number, number][] = [
    ['猫', 2, 12],
    ['猫头鹰', 1, 11],
    ['蝙蝠', 1, 12],
    ['青蛙', 1, 11],
    ['隼', 1, 13],
    ['蜥蜴', 2, 10],
    ['章鱼', 3, 12],
    ['老鼠', 1, 10],
    ['渡鸦', 2, 12],
    ['蜘蛛', 1, 12],
    ['鼬', 1, 13],
  ]
  if (chain)
    animals.push(
      ['小魔鬼', 21, 13],
      ['伪龙', 10, 14],
      ['小恶魔', 25, 13],
      ['骷髅', 13, 14],
      ['史拉蟾蝌蚪', 7, 12],
      ['求索斯芬克斯', 24, 13],
      ['小仙灵', 10, 15],
      ['毒蛇', 5, 12]
    )
  if (known('寻获魔宠'))
    pet(
      '魔宠',
      2 + familiar,
      12,
      (chain ? '链之魔契可消耗魔法动作直接召唤。' : '按所选形态结算，召唤需 1 小时，可用仪式施法。') +
        (familiar ? '含魔宠密友生命加值 +' + familiar + '。' : ''),
      { permanent: true, command: false, forms: animals.map(([name, hp, ac]) => ({ name, hp: hp + familiar, ac })) }
    )
  function spell(
    name: string,
    base: number,
    hp: number,
    step: number,
    ac: number,
    others: Form[] = [],
    focus = true,
    first = name.replace('召唤术', '灵魄')
  ) {
    if (!known(name)) return
    const timed = focus || name === '战斗魔宠'
    list.push({
      name,
      base,
      step,
      forms: [{ name: first, hp, ac }, ...others],
      focus,
      timed,
      action: name !== '人工生命仆从',
      cost: name === '寻获坐骑' ? 'steed' : '',
      hint: focus
        ? '需专注，结束专注时消失。'
        : timed
          ? '持续 1 小时，期间替代原有魔宠。'
          : name === '人工生命仆从'
            ? '施法需 1 小时。以仪式施展多花 10 分钟，不消耗法术位。'
            : '坐骑降至 0 点时消失。',
    })
  }
  spell('人工生命仆从', 2, 15, 5, 13, [], false)
  spell('寻获坐骑', 2, 25, 10, 10, [], false, '异界坐骑')
  spell(
    '战斗魔宠',
    2,
    30,
    5,
    13,
    [
      { name: '掠空', hp: 20, ac: 11 },
      { name: '潜猎', hp: 20, ac: 11 },
    ],
    false,
    '蛮勇'
  )
  spell('异怪召唤术', 4, 40, 10, 11)
  spell('野兽召唤术', 2, 30, 5, 11, [{ name: '天空', hp: 20, ac: 11 }], true, '大地或海洋')
  spell('天界召唤术', 5, 40, 10, 11, [{ name: '守护圣灵', hp: 40, ac: 13 }], true, '复仇圣灵')
  spell('构装召唤术', 4, 40, 15, 13)
  spell('龙类召唤术', 5, 50, 10, 14)
  spell('元素召唤术', 4, 50, 10, 11)
  spell('妖精召唤术', 3, 30, 10, 12)
  spell(
    '邪魔召唤术',
    6,
    50,
    15,
    12,
    [
      { name: '魔鬼', hp: 40, ac: 12 },
      { name: '尤格罗斯魔', hp: 60, ac: 12 },
    ],
    true,
    '恶魔'
  )
  spell('巨虫术', 4, 30, 10, 11)
  spell('亡灵召唤术', 3, 30, 10, 11, [{ name: '骸骨', hp: 20, ac: 11 }], true, '幽体或腐尸')
  spell('暗影衍体召唤术', 3, 35, 15, 11)
  spell('恐龙召唤术', 6, 60, 10, 11, [{ name: '甲龙', hp: 60, ac: 13 }], true, '其他恐龙')
  spell('植物召唤术', 5, 50, 10, 11, [{ name: '巨树', hp: 50, ac: 13 }], true, '其他植物')
  return list
}
export function companionForSpell(card: CharacterDetail, name: string) {
  if (card.systemCode !== 'dnd5r') return
  return companions(card).find(p => p.name === (name === '寻获魔宠' ? '魔宠' : name) && (p.step || p.name === '魔宠'))
}
export function summonState(p: Companion, index: number, rank: number): State {
  const key = 'pet:' + p.name
  const form = p.forms[index] || p.forms[0]
  return {
    [key]: (p.name === '魔宠' ? 0 : rank * 10) + p.forms.indexOf(form) + 1,
    [key + ':hp']: form.hp + Math.max(0, rank - p.base) * p.step,
  }
}
export function companionPools(card: CharacterDetail): Pool[] {
  const rows: Pool[] = []
  for (const p of companions(card)) {
    const key = 'pet:' + p.name
    const state = card.sheet.resourceValues || {}
    const initial = p.permanent && p.name !== '魔宠' ? 1 : 0
    const code = state[key] ?? initial
    const form = p.forms[(p.name === '魔宠' ? code : code % 10) - 1] || p.forms[0]
    const rank = Math.floor(code / 10)
    const max = form.hp + Math.max(0, rank - p.base) * p.step
    const label = form.name + ' · AC ' + (form.ac + (p.step && p.name !== '人工生命仆从' ? rank : 0))
    rows.push(
      { key, label: p.name, max: 99, current: code, recovery: '手动', group: '伙伴状态' },
      {
        key: key + ':hp',
        label,
        max,
        current: Math.min(max, state[key + ':hp'] ?? (initial ? max : 0)),
        recovery: '手动',
        group: '伙伴状态',
      }
    )
  }
  return rows
}
export function companionActions(card: CharacterDetail, rows: Pool[], p: Companion, formIndex: number) {
  const key = 'pet:' + p.name
  const left = (k: string) => rows.find((x) => x.key === k)?.current || 0
  const result: { label: string; changes: State }[] = []
  const alive = left(key) && left(key + ':hp')
  if (alive) {
    if (p.command && left('bonus') && left('hp'))
      result.push({ label: '附赠动作指挥', changes: { bonus: left('bonus') - 1 } })
    if (p.name === '钢铁守卫' && left('guardReaction'))
      result.push({ label: '招架攻击 · 守卫反应', changes: { guardReaction: 0 } })
    if (!p.permanent || p.name === '魔宠')
      result.push({ label: '结束召唤', changes: { [key]: 0, [key + ':hp']: 0, ...(p.focus ? { focus: 0 } : {}) } })
    return result
  }
  if (!left('hp') || ((p.action || p.revive) && !left('action'))) return result
  function summon(label: string, cost = '', rank = 0) {
    const changes = summonState(p, formIndex, rank)
    if (p.step && p.action && /^(slot[1-9]|extra[1-9]|pact)$/.test(cost)) {
      if (card.sheet.resourceValues?.['cast:slot']) return
      changes['cast:slot'] = 1
    }
    if (cost) changes[cost] = left(cost) - 1
    if (p.action || p.revive) changes.action = 0
    if (p.focus) {
      for (const other of companions(card).filter((x) => x.focus && x.name !== p.name && left('pet:' + x.name))) {
        changes['pet:' + other.name] = 0
        changes['pet:' + other.name + ':hp'] = 0
      }
      changes.focus = 1
    }
    result.push({ label: (p.focus && left('focus') ? '替换专注 · ' : '') + label, changes })
  }
  if (
    p.name === '魔宠' &&
    left('action') &&
    card.sheet.spells?.some((s) => s.name === '寻获魔宠' && s.note?.endsWith('链之魔契'))
  )
    summon('链之魔契 · 魔法动作', 'action')
  const spellName = p.name === '魔宠' ? '寻获魔宠' : p.name
  if (isRitual(spellName)) {
    const sources = card.sheet.spells?.filter((s) => s.name === spellName) || []
    if (!sources.length) return result
    summon('仪式完成', '', p.base)
    if (left('ritual')) summon('快速仪式', 'ritual', p.base)
    if (sources.every((s) => s.note?.endsWith('法术书') || s.note?.endsWith('仪式'))) return result
  } else if (p.permanent && !p.revive) summon('仪式重新显化')
  if (left(p.cost)) summon(p.cost === 'wild' ? '消耗荒野形态' : '免费召唤', p.cost, p.base)
  for (const row of rows.filter((r) => r.current)) {
    if (row.key.startsWith('free:') && row.label.startsWith((p.name === '魔宠' ? '寻获魔宠' : p.name) + ' · '))
      summon(row.label, row.key, p.base)
    if (!p.base && !p.revive && p.name !== '魔宠') continue
    const rank =
      row.key === 'pact'
        ? Math.min(5, Math.ceil(classLevel(card, '魔契师') / 2))
        : /^(slot|extra)[1-9]$/.test(row.key)
          ? Number(row.key.at(-1))
          : 0
    if (rank >= Math.max(1, p.base))
      summon((p.revive ? '确认复活 · ' : '消耗 ') + row.label, row.key, p.step ? rank : 0)
  }
  return result
}
