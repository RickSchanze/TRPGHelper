import type { CharacterDetail, EquipmentResponse, SheetEquipmentItem } from '../api/types'
import { equipmentArmor, equipmentSlot, equipmentWeapon } from './dndEquipment'
import { readFeats } from './feats'

export function classicSlot(item: SheetEquipmentItem, catalog?: EquipmentResponse) {
  return equipmentSlot(item, equipmentArmor(item.name, catalog?.armor))
}

export function changeSlot(items: SheetEquipmentItem[], index: number, next: string, catalog?: EquipmentResponse) {
  const selected = equipmentWeapon(items[index], catalog?.weapons)
  return items.map((item, i) => {
    const slot = classicSlot(item, catalog)
    const weapon = equipmentWeapon(item, catalog?.weapons)
    const clearHand =
      (next === '副手' && slot === '主手' && weapon?.properties?.includes('双手')) ||
      (next === '主手' && slot === '副手' && selected?.properties?.includes('双手'))
    if (i !== index && (!next || (slot !== next && !clearHand))) return item
    const prefix = i === index && next ? next : '备用'
    const text = item.note?.replace(/^(?:已装备\s*[·：:]\s*)?(?:主手|副手|护甲|备用)(?:\s*[·：:]\s*|$)/, '')
    return { ...item, note: [prefix, text].filter(Boolean).join(' · ') }
  })
}

type DefenseInput = Pick<CharacterDetail, 'level' | 'className' | 'subclassName' | 'raceName' | 'subraceName'> & {
  sheet: Pick<CharacterDetail['sheet'], 'attributes' | 'featureChoices' | 'proficiencies'>
}
export function classicDefense(card: DefenseInput, items: SheetEquipmentItem[], catalog?: EquipmentResponse) {
  const { sheet, level, className, subclassName } = card
  const feats = readFeats(sheet.featureChoices).map((x) => x.id)
  const stat = (key: string) => sheet.attributes.find((a) => a.key === key)?.value ?? 10
  const mod = (key: string) => Math.floor((stat(key) - 10) / 2)
  const equipped = items.map((item) => ({
    armor: equipmentArmor(item.name, catalog?.armor),
    weapon: equipmentWeapon(item, catalog?.weapons),
    slot: classicSlot(item, catalog),
  }))
  const worn = equipped.find((e) => e.slot === '护甲')?.armor
  const shield = equipped.find((e) => e.slot === '副手' && e.armor?.type === '盾牌')?.armor
  const heavy = worn?.type === '重甲'
  const dex = mod('DEX')
  let ac = 10 + dex
  if (worn) {
    const cap = feats.includes('medium-armor-master') ? 3 : 2
    ac = worn.baseAc + (heavy ? 0 : worn.type === '中甲' ? Math.min(dex, cap) : dex)
    if ([sheet.featureChoices.fightingStyle, sheet.featureChoices.additionalFightingStyle].includes('防御')) ac++
  } else if (className === '野蛮人') ac += Math.max(0, mod('CON'))
  else if (className === '武僧' && !shield) ac += Math.max(0, mod('WIS'))
  else if (subclassName === '龙族血脉') ac += 3
  ac += shield?.baseAc ?? 0
  if (
    feats.includes('dual-wielder') &&
    ['主手', '副手'].every((slot) =>
      equipped.some((e) => e.slot === slot && e.weapon && !e.weapon.ranged && !e.weapon.properties?.includes('双手'))
    )
  )
    ac++
  let speed = 0
  if (worn?.strengthReq && stat('STR') < worn.strengthReq && !card.raceName?.includes('矮人')) speed -= 10
  if (!heavy && level >= 5 && className === '野蛮人') speed += 10
  if (!worn && !shield && className === '武僧' && level >= 2) speed += 10 + 5 * Math.floor((level - 2) / 4)
  const training = new Set(sheet.proficiencies?.armor)
  if (card.subraceName === '山地矮人') training.add('轻甲').add('中甲')
  const untrained = (!!worn && !training.has('全部护甲') && !training.has(worn.type)) ||
    (!!shield && !training.has('盾') && !training.has('盾牌'))
  const stealth = !!worn?.stealthDisadvantage && !(worn.type === '中甲' && feats.includes('medium-armor-master'))
  return { ac, speed, untrained, stealth, heavy }
}
