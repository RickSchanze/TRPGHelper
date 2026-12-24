import type { CharacterDetail } from '../api/types'
import { abilityMod, armors, baseName, defense, loadout, score } from '../dnd5r/loadout'
import { featNames } from '../dnd5r/featRules'
import { skillKeys } from '../dnd5r/rules'
import { tracks } from '../dnd5r/multiclass'
import { classicDefense } from './classicLoadout'
import { readFeats } from './feats'
import { resolveMode } from './attackContext'
import { rollModes, signedBonus, type CombatRoll, type RollMode } from './combatRoll'
import type { SheetNumber } from './sheetNumbers'

export function checkPlan(card: CharacterDetail, row: SheetNumber, mode: RollMode, selected: string[]) {
  const { sheet, raceName } = card
  const revised = card.systemCode === 'dnd5r'
  const jobs = revised
    ? tracks(card)
    : [{ name: card.className || '', level: card.level, sub: card.subclassName || '' }]
  const level = (name: string) => jobs.find((j) => j.name === name)?.level || 0
  const path = (name: string) => jobs.some((j) => j.sub === name)
  const save = row.key.startsWith('save-')
  const skill = row.key.startsWith('skill-')
  const initiative = row.key === 'initiative'
  const ability = initiative
    ? 'DEX'
    : skill
      ? skillKeys[row.label === '说服' ? '游说' : row.label]
      : row.key.split('-')[1]
  const gear = revised ? loadout(sheet, raceName) : undefined
  const def = gear ? defense(sheet, jobs, raceName, gear) : classicDefense(card, sheet.equipment)
  const stealth = gear ? armors[baseName(gear.护甲)]?.stealth : 'stealth' in def && def.stealth
  const barbarian = level('野蛮人')
  const trained = skill && (row.trained ?? row.sources.some((text) => !text.includes('未熟练') && /熟练|专精/.test(text)))
  const up: string[] = []
  const down: string[] = []
  const notes: string[] = []
  const options: { key: string; label: string; hint: string }[] = []
  const active = (key: string, label: string, hint: string) => {
    options.push({ key, label, hint })
    return selected.includes(key)
  }
  let bonus = row.bonus ?? 0
  const add = (reason: string, amount: number) => {
    bonus += amount
    notes.push(reason + ' ' + signedBonus(amount))
  }
  const primal = revised && barbarian >= 3 && skill && ['体操', '威吓', '察觉', '隐匿', '生存'].includes(row.label)
  const rage =
    barbarian &&
    !def.heavy &&
    (ability === 'STR' || primal) &&
    active('rage', '狂暴', primal ? '原初学识 · 改用力量并获得优势' : '力量检定与力量豁免具有优势')
  if (rage) {
    if (primal) add('原初学识 · 改用力量', abilityMod(sheet, 'STR') - abilityMod(sheet, ability))
    up.push('狂暴')
  }
  const stat = rage ? 'STR' : ability
  if (def.untrained && ['STR', 'DEX'].includes(stat)) down.push(revised ? '未受训护甲' : '护甲或盾牌未熟练')
  if (stealth && row.label === '隐匿') down.push('护甲影响隐匿')
  if (revised && sheet.resourceValues?.exhaustion) add('力竭', -2 * sheet.resourceValues.exhaustion)
  if (initiative && barbarian >= 7) up.push('野性直觉')
  if (revised && path('勇士') && (initiative || row.label === '运动')) up.push('运动健将')
  if (save) {
    if (
      barbarian >= 2 &&
      stat === 'DEX' &&
      active('danger', '危机感应', revised ? '未失能时具有优势' : '看得到效果，且未目盲、耳聋或失能时具有优势')
    )
      up.push('危机感应')
    if (level('圣武士') >= 6) {
      const amount = Math.max(1, abilityMod(sheet, 'CHA'))
      if (active('aura', '守护灵光', (revised ? '未失能' : '仍有意识') + '时豁免 +' + amount + '，同名灵光不叠加'))
        add('守护灵光', amount)
    }
    if (
      stat === 'CON' &&
      (revised
        ? featNames(sheet).includes('战地施法者')
        : readFeats(sheet.featureChoices).some((f) => f.id === 'war-caster')) &&
      active('focus', '战地施法者', (revised ? '' : '受伤时') + '维持专注的豁免具有优势')
    )
      up.push('战地施法者')
  }
  const talent = trained && level('游荡者') >= (revised ? 7 : 11)
  const silver = revised && skill && path('雄辩学院') && ['游说', '欺瞒'].includes(row.label)
  const floorName = silver ? '巧舌如簧' : '可靠才能'
  const floorDie = (talent || silver) && active('floor', floorName, '所取 d20 不足 10 时视为 10')
  const floorTotal =
    barbarian >= 18 &&
    stat === 'STR' &&
    (!save || revised) &&
    active('might', '不屈勇武', '总值至少为力量值 ' + score(sheet, 'STR'))
      ? score(sheet, 'STR')
      : 0
  const extra =
    (save || skill || !revised) && active('die', save ? '祝福术' : '神导术', save ? '豁免 +1d4' : '本次检定 +1d4')
  const effective = resolveMode(mode, up.length > 0, down.length > 0)
  const rollMode = rollModes.find((m) => m.key === effective)!
  if (extra) notes.push((save ? '祝福术' : '神导术') + ' +1d4')
  const expression = rollMode.dice + (extra ? '+1d4' : '') + signedBonus(bonus)
  function apply(roll: CombatRoll) {
    let { total, detail } = roll
    const natural = roll.terms[0]?.keptRolls[0]
    if (floorDie && natural < 10) {
      total += 10 - natural
      detail += ' · ' + floorName + ' ' + natural + ' → 10'
    }
    if (floorTotal && total < floorTotal) {
      detail += ' · 不屈勇武 ' + total + ' → ' + floorTotal
      total = floorTotal
    }
    return { ...roll, total, detail }
  }
  return { options, notes, up, down, bonus, expression, rollMode, apply }
}
