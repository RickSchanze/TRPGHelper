import type { CharacterSheet } from '../api/types'
import type { Weapon } from '../utils/dndEquipment'
import type { Track } from './multiclass'
import data from './guideData.json'
import { featNames } from './featRules'
import { part, total, type StatSource } from '../utils/statSources'

type Armor = { type: '轻甲' | '中甲' | '重甲'; base: number; strength?: number; stealth?: boolean }
export const armors: Record<string, Armor> = {
  布甲: { type: '轻甲', base: 11, stealth: true },
  皮甲: { type: '轻甲', base: 11 },
  镶钉皮甲: { type: '轻甲', base: 12 },
  兽皮甲: { type: '中甲', base: 12 },
  链甲衫: { type: '中甲', base: 13 },
  鳞甲: { type: '中甲', base: 14, stealth: true },
  胸甲: { type: '中甲', base: 14 },
  半身板甲: { type: '中甲', base: 15, stealth: true },
  环甲: { type: '重甲', base: 14, stealth: true },
  链甲: { type: '重甲', base: 16, strength: 13, stealth: true },
  板条甲: { type: '重甲', base: 17, strength: 15, stealth: true },
  板甲: { type: '重甲', base: 18, strength: 15, stealth: true },
}
const aliases: Record<string, string> = { 戟: '长戟', 细剑: '刺剑', 长枪: '长矛', 火枪: '火铳', 盾: '盾牌' }
export function baseName(name: string) {
  const plain = name.replace(/^\+[123]\s*|\s*\+[123]$/g, '').trim()
  return Object.prototype.hasOwnProperty.call(aliases, plain) ? aliases[plain] : plain
}
export const enhancement = (name: string) =>
  Number(
    name
      .match(/^\+([123])|\+([123])$/)
      ?.slice(1)
      .find(Boolean) || 0
  )
export type RevisedWeapon = Weapon & { mastery: string; properties: NonNullable<Weapon['properties']> }
const weapons = new Map<string, RevisedWeapon>()
for (const [name, [damage, mastery, range]] of Object.entries(data.weapons)) {
  const [dice, damageType] = damage.split(' ')
  const [base, versatile] = dice.split('/')
  const inList = (names: string) => names.split(' ').includes(name)
  const ranged = inList('飞镖 轻弩 短弓 投石索 吹箭筒 手弩 重弩 长弓 火铳 手枪')
  const simple = inList('短棒 匕首 巨棒 手斧 标枪 轻锤 硬头锤 长棍 镰刀 矛 飞镖 轻弩 短弓 投石索')
  const properties: RevisedWeapon['properties'] = []
  if (inList('匕首 飞镖 刺剑 弯刀 短剑 鞭子')) properties.push('灵巧')
  if (inList('短棒 匕首 手斧 轻锤 镰刀 弯刀 短剑 手弩')) properties.push('轻型')
  if (inList('长柄刀 巨斧 巨剑 长戟 骑枪 巨锤 长矛 重弩 长弓')) properties.push('重型')
  if (inList('长柄刀 长戟 骑枪 长矛 鞭子')) properties.push('触及')
  if (inList('巨棒 轻弩 短弓 长柄刀 巨斧 巨剑 长戟 骑枪 巨锤 长矛 重弩 长弓 火铳')) properties.push('双手')
  if (inList('吹箭筒 轻弩 手弩 重弩 火铳 手枪')) properties.push('装填')
  if (range) properties.push(ranged && name !== '飞镖' ? '弹药' : '投掷')
  if (versatile) properties.push('多用')
  weapons.set(name, {
    name,
    mastery,
    damage: base,
    damageType,
    versatile,
    ranged,
    properties,
    category: simple ? '简易武器' : '军用武器',
    range: range ? (range.split(' ')[0].split('/').map(Number) as [number, number]) : undefined,
  })
}
export function trainedWith(list: string[], w: RevisedWeapon) {
  return list.some(
    (n) =>
      n === w.name ||
      n === w.category ||
      n + '武器' === w.category ||
      (n === '轻型军用' && w.properties.includes('轻型')) ||
      (n === '灵巧或轻型军用' && (w.properties.includes('灵巧') || w.properties.includes('轻型'))) ||
      (n === '军用远程武器' && w.ranged && w.category === '军用武器') ||
      (n === '近战军用（不含双手或重型）' &&
        !w.ranged &&
        !w.properties.includes('双手') &&
        !w.properties.includes('重型'))
  )
}
export const gearNames = [...weapons.keys(), ...Object.keys(armors), '盾牌']
export const weaponFor = (name: string) => weapons.get(baseName(name))
export const gearSlots = ['主手', '副手', '护甲'] as const
export type Slot = (typeof gearSlots)[number]
export type Gear = Record<Slot, string>
export const emptyGear = (): Gear => ({ 主手: '', 副手: '', 护甲: '' })
const bothHands = (name: string) => weaponFor(name)?.properties.includes('双手') && baseName(name) !== '骑枪'
export function availableSlots(name: string, race?: string): Slot[] {
  if (baseName(name) === '盾牌') return ['副手']
  if (Object.prototype.hasOwnProperty.call(armors, baseName(name))) return race === '龟人' ? [] : ['护甲']
  if (!weaponFor(name)) return []
  return bothHands(name) ? ['主手'] : ['主手', '副手']
}
export function equip(current: Gear, slot: Slot, name: string, count = 1): Gear {
  const result = { ...current, [slot]: name }
  if (!name || slot === '护甲') return result
  const other = slot === '主手' ? '副手' : '主手'
  if (bothHands(name) || bothHands(result[other]) || (result[other] === name && count < 2)) result[other] = ''
  return result
}
export function loadout(sheet: CharacterSheet, race?: string): Gear {
  const choices = sheet.featureChoices
  const items = sheet.equipment.filter((x) => x.quantity > 0)
  if (!choices['5r:gear']) {
    // Cards created before explicit equipment slots used the first armor and shield in inventory.
    const shield = items.find((x) => baseName(x.name) === '盾牌')
    const armor = items.find((x) => availableSlots(x.name, race).includes('护甲'))
    const weapon = items.find((x) => weaponFor(x.name) && !(shield && bothHands(x.name)))
    return { 主手: weapon?.name || '', 副手: shield?.name || '', 护甲: armor?.name || '' }
  }
  let gear = emptyGear()
  for (const slot of gearSlots) {
    const item = items.find((x) => x.name === choices['5r:gear:' + slot])
    if (item && availableSlots(item.name, race).includes(slot)) gear = equip(gear, slot, item.name, item.quantity)
  }
  return gear
}
export function recordGear(sheet: CharacterSheet, gear: Gear) {
  sheet.featureChoices['5r:gear'] = '1'
  for (const slot of gearSlots) {
    const key = '5r:gear:' + slot
    if (gear[slot]) sheet.featureChoices[key] = gear[slot]
    else delete sheet.featureChoices[key]
  }
}
export const score = (sheet: CharacterSheet, key: string) => sheet.attributes.find((a) => a.key === key)?.value ?? 10
export const abilityMod = (sheet: CharacterSheet, key: string) => Math.floor((score(sheet, key) - 10) / 2)

export function defense(sheet: CharacterSheet, jobs: Track[], race?: string, gear = loadout(sheet, race)) {
  const level = (name: string) => jobs.find((j) => j.name === name)?.level || 0
  const path = (name: string) => jobs.some((j) => j.sub === name)
  const mod = (key: string) => abilityMod(sheet, key)
  const feats = featNames(sheet)
  const armor = armors[baseName(gear.护甲)]
  const shield = baseName(gear.副手) === '盾牌'
  const trained = sheet.proficiencies.armor
  const untrained = !!armor && !trained.includes(armor.type)
  const heavy = armor?.type === '重甲'
  const dex = mod('DEX')
  const warnings: string[] = []
  const speedSources: StatSource[] = []
  const agility = part('敏捷调整值', dex)
  let acSources = [part('无甲基础', 10, true), agility]
  if (armor) {
    const cap = feats.includes('中甲大师') ? 3 : 2
    acSources = [part(baseName(gear.护甲), armor.base, true)]
    if (!heavy) acSources.push(armor.type === '中甲' && dex > cap ? part('敏捷（上限 ' + cap + '）', cap) : agility)
    if (enhancement(gear.护甲)) acSources.push(part('护甲增强', enhancement(gear.护甲)))
    if (heavy && path('锻造领域') && level('牧师') >= 6) acSources.push(part('锻造之魂', 1))
    if (feats.includes('防御')) acSources.push(part('防御战斗风格', 1))
    if (untrained) warnings.push('未受训护甲使涉及力量或敏捷的 D20 检定具有劣势，且不能施法。')
    if (armor.stealth) warnings.push('敏捷（隐匿）检定具有劣势。')
    if (armor.strength && score(sheet, 'STR') < armor.strength) {
      speedSources.push(part(baseName(gear.护甲) + '（力量不足）', -10))
      warnings.push('力量不足 ' + armor.strength + '，速度 −10 尺。')
    }
  } else {
    function consider(...candidate: StatSource[]) {
      if (total(candidate) > total(acSources)) acSources = candidate
    }
    const base = part('无甲基础', 10, true)
    if (level('野蛮人')) consider(base, agility, part('无甲防御（体质）', mod('CON')))
    if (level('武僧') && !shield) consider(base, agility, part('无甲防御（感知）', mod('WIS')))
    if (path('舞蹈学院') && !shield) consider(base, agility, part('舞蹈学院（魅力）', mod('CHA')))
    if (path('龙族术法')) consider(base, agility, part('龙族术法（魅力）', mod('CHA')))
    if (race === '龟人') consider(part('龟壳', 17, true))
    if (race === '蜥蜴人') consider(part('天生护甲', 13, true), agility)
  }
  if (race === '战俑') acSources.push(part('战俑', 1))
  if (shield && trained.includes('盾牌')) {
    acSources.push(part('盾牌', 2))
    if (enhancement(gear.副手)) acSources.push(part('盾牌增强', enhancement(gear.副手)))
  } else if (shield) warnings.push('未受过盾牌训练，无法获得盾牌的 AC 加值。')
  const monk = level('武僧')
  if (!armor && !shield && monk >= 2) speedSources.push(part('无甲移动', 10 + 5 * Math.floor((monk - 2) / 4)))
  if (!heavy && level('野蛮人') >= 5) speedSources.push(part('快速移动', 10))
  if (!heavy && level('游侠') >= 6) speedSources.push(part('越野', 10))
  return { ac: total(acSources), speed: total(speedSources), acSources, speedSources, warnings, untrained, heavy, shield }
}
