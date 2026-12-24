import type { CharacterDetail, SheetSpell, SpellOption } from '../api/types'
import { request } from '../api/http'
import { pools, slots, type State } from '../dnd5r/combat'
import { companions, companionForSpell, summonState } from '../dnd5r/companions'
import { classLevel, tracks } from '../dnd5r/multiclass'
import { defense } from '../dnd5r/loadout'
import guideData from '../dnd5r/guideData.json'
import { spellList } from '../dnd5r/books'
import { cardResources } from './cardResources'
import { catalogSpellName } from './cardActions'
import { classicDefense } from './classicLoadout'
import { isBookSpell, isPrepared, isSignature } from './wizardSpells'

export type DurationStep = '回合' | '短休' | '长休'
export type ActiveEffect = {
  key: string
  name: string
  rank: number
  focus: boolean
  rounds: number
  manual: boolean
}
const revised = (card: CharacterDetail) => card.systemCode === 'dnd5r'
const state = (card: CharacterDetail) => card.sheet.resourceValues ?? {}
const minutes = { 回合: 0.1, 短休: 60, 长休: 480 }
const flags = ['cast:bonus', 'cast:other', 'cast:slot']

export function activeEffects(card: CharacterDetail): ActiveEffect[] {
  return Object.entries(state(card)).flatMap(([key, rounds]) => {
    const match = /^fx:([ct])([m]?):([0-9]):(.+)$/.exec(key)
    if (!match || rounds < 1) return []
    return [{ key, rounds, focus: match[1] === 'c', manual: !!match[2], rank: Number(match[3]), name: match[4] }]
  })
}

export function effectLabel(effect: ActiveEffect) {
  if (effect.manual) return '按触发条件结束'
  const n = effect.rounds
  return n % 600 === 0 ? n / 600 + ' 小时' : n % 10 === 0 ? n / 10 + ' 分钟' : n + ' 轮'
}

export function breakFocus(card: CharacterDetail): State {
  const changes: State = { focus: 0, 'cast:dc': 0 }
  for (const e of activeEffects(card)) if (e.focus) changes[e.key] = 0
  if (revised(card))
    for (const p of companions(card)) {
      if (p.focus && state(card)['pet:' + p.name]) {
        changes['pet:' + p.name] = 0
        changes['pet:' + p.name + ':hp'] = 0
      }
    }
  return changes
}

export function expireEffect(card: CharacterDetail, e: ActiveEffect): State {
  if (e.focus) return breakFocus(card)
  if (revised(card) && e.name === '战斗魔宠') return { [e.key]: 0, 'pet:战斗魔宠': 0, 'pet:战斗魔宠:hp': 0 }
  return e.name === '众星冠冕' ? { [e.key]: 0, 'cast:stars': 0 } : { [e.key]: 0 }
}

export function clearTurnFlags(card: CharacterDetail): State {
  const changes: State = {}
  for (const flag of flags) if (state(card)[flag]) changes[flag] = 0
  return changes
}

export function advanceTime(card: CharacterDetail, step: DurationStep): State {
  const changes = clearTurnFlags(card)
  for (const effect of activeEffects(card)) {
    if (effect.focus && step === '长休') Object.assign(changes, breakFocus(card))
    else if (!effect.manual) {
      const left = effect.rounds - minutes[step] * 10
      if (left <= 0) Object.assign(changes, expireEffect(card, effect))
      else changes[effect.key] = left
    }
  }
  return changes
}

export function classicRest(card: CharacterDetail, step: DurationStep, meditated = false): State {
  const next = advanceTime(card, step)
  const short = new Set([
    'channel-divinity',
    'wild-shape',
    'second-wind',
    'action-surge',
    'ki',
    'ki-points',
    'pact-slots',
    'superiority-dice',
    'shapechanger',
    'signature-spells',
    'breath-weapon',
    'illusory-self',
    'benign-transposition',
    'fey-presence',
    'misty-escape',
    'dark-ones-own-luck',
    'entropic-ward',
    'dark-delirium',
  ])
  if (card.className === '吟游诗人' && card.level >= 5) short.add('bardic-inspiration')
  for (const r of cardResources(card, true)) {
    if (r.key === 'ki' && !meditated) continue
    if (r.maximum == null || r.current == null) continue
    const turn = ['action', 'bonus-action', 'reaction', 'movement', 'sneak-attack'].includes(r.key)
    const shortRest = short.has(r.key) || r.key.startsWith('signature:')
    const longRest = !['inspiration', 'divine-intervention', 'arcane-ward'].includes(r.key)
    if (turn || (step === '短休' && shortRest) || (step === '长休' && longRest)) {
      const value =
        r.key === 'hit-dice' ? Math.min(r.maximum, r.current + Math.max(1, Math.floor(card.level / 2))) : r.maximum
      if (value !== r.current) next[r.key] = value
    }
  }
  if (step === '长休' && state(card).focus) Object.assign(next, breakFocus(card))
  return next
}

export function concentrationDC(card: CharacterDetail, damage: number) {
  const dc = Math.max(10, Math.floor(damage / 2))
  return revised(card) ? Math.min(30, dc) : dc
}

export function currentFocus(card: CharacterDetail) {
  return activeEffects(card).find((e) => e.focus)?.name || (state(card).focus ? '已有专注' : '')
}

export function spellFacts(card: CharacterDetail, known: SheetSpell, spell?: SpellOption) {
  if (revised(card)) {
    if (!spellList.some((s) => s.name === known.name && s.level === known.level)) return
    const data = guideData.details[known.name as keyof typeof guideData.details]
    if (!data) return
    return {
      time: String(data[0]),
      duration: String(data[2]),
      ritual: !!data[4],
      focus: String(data[2]).includes('专注'),
    }
  }
  if (!spell || spell.name !== catalogSpellName(known.name) || spell.level !== known.level) return
  return { time: spell.castingTime, duration: spell.duration, ritual: spell.ritual, focus: spell.concentration }
}

export function durationRounds(name: string, duration: string, rank: number, isRevised: boolean) {
  if (['猎人印记', '脆弱诅咒'].includes(name)) {
    if (isRevised && name === '脆弱诅咒' && rank === 2) return 2400
    return rank >= 5 ? 14400 : rank >= 3 ? 4800 : 600
  }
  if (/特殊|解除|永久|驱散/.test(duration)) return 0
  const m = duration.replace('一', '1').match(/(\d+)\s*(轮|分钟|小时|日|天|年)/)
  if (!m) return 0
  const units: Record<string, number> = { 轮: 1, 分钟: 10, 小时: 600, 日: 14400, 天: 14400, 年: 5256000 }
  return Number(m[1]) * units[m[2]]
}

export type Payment = { key: string; label: string; rank: number; current?: number; slot: boolean; ritual?: boolean }
export function payments(card: CharacterDetail, known: SheetSpell, spell?: SpellOption) {
  const facts = spellFacts(card, known, spell)
  const result: Payment[] = []
  if (!facts) return result
  const modern = revised(card)
  const { name, level } = known
  const note = known.note || ''
  const source = note.split(' · ').at(-1) || ''
  const choices = card.sheet.featureChoices || {}
  const rows = modern ? pools(card) : cardResources(card, true)
  const free = (label: string, key = '', ritual = false) => {
    const row = rows.find((r) => r.key === key)
    if (key && !row) return
    result.push({ key, label, rank: level, current: row?.current ?? undefined, slot: false, ritual })
  }
  if (!level) {
    free('戏法')
    return result
  }
  const ritualOnly = /仪式施法者|远古奥秘之书|链之魔契|仅限仪式/.test(note) || source.endsWith('仪式')
  const book = modern
    ? source === '法术书'
    : card.className === '法师' && isBookSpell(known) && !isPrepared(card, known)
  const ritual =
    facts.ritual && (modern || ritualOnly || ['法师', '牧师', '德鲁伊', '吟游诗人'].includes(card.className || ''))
  if (ritual) free('仪式 · 另加 10 分钟', '', true)
  if (ritualOnly || book) {
    if (!modern && name === '变形术' && card.subclassName === '变化学派') free('变形生物 · 仅自身', 'shapechanger')
    return result
  }
  if (modern) {
    if (source === '法术精通' || source === '随意' || source.endsWith('随意施展')) free(source)
    if (note.endsWith('休免费')) free(note, 'free:' + note + name)
    else free(source + ' · 免费', source + '-' + name)
    if (name === '猎人印记') free('宿敌 · 免费', 'mark')
    if (name === '至圣斩') free('圣武士 · 免费', 'smite')
    if (name === '寻获坐骑') free('圣武士 · 免费', 'steed')
    if (name === '异界探知') free('魔契师 · 免费', 'contact')
    if (source === '玄奥秘法') return result
  } else {
    if (note === '玄奥秘法') {
      free(note, 'mystic-arcanum:' + level)
      return result
    }
    if (note.includes('魔法学徒')) {
      free('魔法学徒', 'magic-initiate')
      return result
    }
    if (note.includes('种族')) {
      const row = rows.find((r) => r.key.startsWith('ancestry-spell:') && r.label === name)
      if (row) free('种族施法', row.key)
      return result
    }
    if (isSignature(card, known)) free('招牌法术', 'signature:' + name)
    if ([choices['spellMastery1:18'], choices['spellMastery2:18']].includes(name)) free('法术精通')
  }
  const pactRank = modern
    ? slots('pact', classLevel(card, '魔契师')).findIndex(Boolean) + 1
    : Math.min(5, Math.ceil(card.level / 2))
  for (const r of rows) {
    const match = /^(?:spell-slots:|slot|extra)([1-9])$/.exec(r.key)
    const rank = match ? Number(match[1]) : ['pact', 'pact-slots'].includes(r.key) ? pactRank : 0
    if (rank < level || r.current == null) continue
    if (r.key.startsWith('extra') && !r.current) continue
    result.push({ key: r.key, label: r.label, rank, current: r.current, slot: true })
  }
  return result
}

export type CastChoice = { combat: boolean; outside: boolean; maintain: boolean; form?: number }
export function planCast(
  card: CharacterDetail,
  known: SheetSpell,
  spell: SpellOption | undefined,
  payment: Payment,
  choice: CastChoice
) {
  const changes: State = {}
  const fail = (error: string) => ({ error, changes: {} as State, summary: '' })
  const facts = spellFacts(card, known, spell)
  const p = payments(card, known, spell).find(
    (r) => r.key === payment.key && r.rank === payment.rank && r.label === payment.label
  )
  if (!facts || !p) return fail('请核对法术来源和准备状态。')
  if (p.current != null && p.current <= 0) return fail('这项资源已用尽。')
  const modern = revised(card)
  const values = state(card)
  const gear = modern ? defense(card.sheet, tracks(card), card.raceName) : classicDefense(card, card.sheet.equipment)
  if (gear.untrained) return fail('请先卸下未受训的护甲。')
  const { time, focus, duration } = facts
  const summary = [p.label]
  if (p.key && p.current != null) changes[p.key] = p.current - 1
  if (choice.combat && !p.ritual) {
    const action = time.includes('反应')
      ? 'reaction'
      : time.includes('附赠')
        ? modern
          ? 'bonus'
          : 'bonus-action'
        : time.includes('动作')
          ? 'action'
          : ''
    if (!action) return fail('长时间施法请在施法完成时以非战斗方式记录。')
    if (choice.outside && action !== 'reaction') return fail('只有反应可在其他生物的回合记录。')
    const bonus = action.startsWith('bonus')
    if (!choice.outside) {
      if (modern && p.slot) {
        if (values['cast:slot']) return fail('5R 同一回合只能为施法消耗一个法术位。')
        changes['cast:slot'] = 1
      }
      if (!modern) {
        if (bonus && values['cast:other']) return fail('本回合已施放不符合附赠动作施法限制的法术。')
        if (!bonus && (p.rank || action !== 'action')) {
          if (values['cast:bonus']) return fail('本回合已用附赠动作施法，只能再施放施法时间为一个动作的戏法。')
          changes['cast:other'] = 1
        }
        if (bonus) changes['cast:bonus'] = 1
      }
    }
    const available = values[action] ?? 1
    if (!available) return fail('本轮所需动作已用完，请核对回合。')
    changes[action] = available - 1
    summary.push(bonus ? '附赠动作' : action === 'action' ? '动作' : '反应')
  }
  const sustained = focus && choice.maintain
  if (focus || p.ritual || /分钟|小时/.test(time)) {
    Object.assign(changes, breakFocus(card))
    if (sustained) changes.focus = 1
  }
  const rounds = durationRounds(known.name, duration, p.rank, modern)
  const companion = companionForSpell(card, known.name)
  if (companion && choice.maintain) {
    const index = choice.form ?? (companion.forms.length === 1 ? 0 : -1)
    if (!companion.forms[index]) return fail('请选择召唤形态。')
    Object.assign(changes, summonState(companion, index, p.rank))
    summary.push(companion.forms[index].name + '已登记至伙伴栏')
  }
  // A single round often ends on another creature's turn or at the end of our next turn.
  const manual = !rounds || (rounds === 1 && !['护盾术', '吸收元素', '轰雷剑'].includes(known.name))
  if (choice.maintain && (focus || rounds || /立即或|立即 \/ /.test(duration))) {
    for (const e of activeEffects(card)) if (e.name === known.name) changes[e.key] = 0
    changes['fx:' + (focus ? 'c' : 't') + (manual ? 'm' : '') + ':' + p.rank + ':' + known.name] = rounds || 1
    if (known.name === '众星冠冕') changes['cast:stars'] = 7 + 2 * (p.rank - 7)
    summary.push((focus ? '专注 · ' : '') + (manual ? '手动结束' : rounds + ' 轮'))
  }
  return { changes, error: '', summary: summary.join(' · ') }
}

// These are follow-up uses of an existing effect, not new castings.
export function followUp(card: CharacterDetail, e: ActiveEffect) {
  const modern = revised(card)
  const action = ['吸血鬼之触', '汲血之触', '火焰刀', '光墙术']
  const bonus = ['灵体武器', '魔邓肯之剑', '灾厄之刃', '风暴法球', '毕格比之手', '众星冠冕', '密斯特拉圣星']
  const dual = ['巫术箭', '汲能术'].includes(e.name)
  if (!dual && !action.includes(e.name) && !bonus.includes(e.name)) return
  const quick = dual ? modern : bonus.includes(e.name)
  const key = quick ? (modern ? 'bonus' : 'bonus-action') : 'action'
  const values = state(card)
  const changes: State = { [key]: 0 }
  let description = quick ? '附赠动作' : '动作'
  if (e.name === '众星冠冕') {
    const remaining = values['cast:stars'] ?? 0
    if (!remaining) return
    description += ' · 余 ' + remaining + ' 枚光点'
    changes['cast:stars'] = remaining - 1
    if (remaining === 1) changes[e.key] = 0
  }
  if (e.name === '巫术箭') description += ' · 1d12 闪电'
  if (e.name === '汲能术') description += modern ? ' · 2d8 暗蚀' : ' · ' + (e.rank - 1) + 'd8 暗蚀'
  return { changes, description, available: !!(values[key] ?? 1) }
}

export function saveLedger(card: CharacterDetail, changes: State) {
  return request<CharacterDetail>({
    url: '/api/characters/' + card.id,
    method: 'PUT',
    data: { expectedUpdatedAt: card.updatedAt, resourceChanges: changes },
  })
}
