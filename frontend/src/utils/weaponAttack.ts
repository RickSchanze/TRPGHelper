import type { CharacterDetail, SheetEquipmentItem } from '../api/types'
import { signedBonus, type RollMode } from './combatRoll'
import type { Weapon } from './dndEquipment'

export type WeaponAbility = 'STR' | 'DEX'
export type WeaponUse = 'melee' | 'two-handed' | 'thrown' | 'ranged'
export type WeaponGrip = 'single' | 'dual' | 'bonus'

export function preferredWeaponAbility(weapon: Weapon, strength?: number, dexterity?: number): WeaponAbility {
  if (weapon.properties?.includes('灵巧')) return (dexterity ?? -Infinity) > (strength ?? -Infinity) ? 'DEX' : 'STR'
  return weapon.defaultAbility ?? (weapon.ranged ? 'DEX' : 'STR')
}

export function singleHandedMeleeWeapon(weapon: Weapon, use: WeaponUse): boolean {
  return !weapon.ranged && use !== 'two-handed' && !weapon.properties?.includes('双手')
}

export function rageDamageBonus(level: number): number {
  return level >= 16 ? 4 : level >= 9 ? 3 : 2
}

// 2014《玩家手册》：双持的限制只作用于附赠攻击的属性项。
export function weaponDamageModifiers(weapon: Weapon, use: WeaponUse, grip: WeaponGrip, ability: WeaponAbility,
  modifier: number | undefined, choices: Record<string, string>, magic = 0, rage = 0) {
  if (modifier === undefined) return
  const styles = [choices.fightingStyle, choices.additionalFightingStyle]
  const twoWeaponStyle = grip === 'bonus' && styles.includes('双武器战斗')
  const omitAbility = grip === 'bonus' && !twoWeaponStyle && modifier > 0
  const bonuses = [{
    label: omitAbility ? '双持附赠攻击（略去正属性调整值）' : abilityLabels[ability] + '调整值' + (twoWeaponStyle ? '（双武器战斗）' : ''),
    value: omitAbility ? 0 : modifier,
  }]
  if (magic) bonuses.push({ label: '魔法武器', value: magic })
  if (grip === 'single' && singleHandedMeleeWeapon(weapon, use) && styles.includes('对决')) {
    bonuses.push({ label: '对决', value: 2 })
  }
  if (rage) bonuses.push({ label: '狂暴', value: rage })
  return { bonuses, total: bonuses.reduce((sum, bonus) => sum + bonus.value, 0) }
}

const militaryTraining = ['简易武器', '军用武器']
const rogueTraining = ['简易武器', '手弩', '长剑', '刺剑', '短剑']
const mageTraining = ['匕首', '飞镖', '投石索', '长棍', '轻弩']
const classTraining: Record<string, string[]> = {
  野蛮人: militaryTraining, 战士: militaryTraining, 圣武士: militaryTraining, 游侠: militaryTraining,
  吟游诗人: rogueTraining, 游荡者: rogueTraining, 盗贼: rogueTraining,
  法师: mageTraining, 术士: mageTraining, 武僧: ['简易武器', '短剑'], 牧师: ['简易武器'],
  魔契师: ['简易武器'], 邪术师: ['简易武器'], 德鲁伊: ['短棒', '匕首', '飞镖', '标枪', '硬头锤', '长棍', '弯刀', '镰刀', '投石索', '矛'],
}

const abilityLabels = { STR: '力量', DEX: '敏捷' }

export function weaponAbilityModifier(card: CharacterDetail, ability: WeaponAbility): number | undefined {
  const row = card.sheet.attributes.find(entry => entry.key.toUpperCase() === ability || entry.label === abilityLabels[ability])
  return row ? Math.floor((row.value - 10) / 2) : undefined
}

export function weaponProficient(card: Pick<CharacterDetail, 'className' | 'raceName' | 'subraceName'>,
  weapon: Weapon, itemName: string, proficiencies: string[] = []): boolean {
  const recorded = proficiencies.flatMap(value => value.split(/[,，、；]/).map(name => name.trim())).filter(Boolean)
  const classList = recorded.length ? recorded : (classTraining[card.className ?? ''] ?? [])
  const racial = [
    ...(card.raceName?.includes('矮人') ? ['战斧', '手斧', '轻锤', '战锤'] : []),
    ...(['高等精灵', '木精灵'].includes(card.subraceName ?? '') ? ['长剑', '短剑', '短弓', '长弓'] : []),
    ...(['卓尔', '黑暗精灵', '卓尔精灵'].includes(card.subraceName ?? '') ? ['刺剑', '短剑', '手弩'] : []),
  ]
  const names = [weapon.name, itemName, ...(weapon.aliases ?? [])]
  return [...classList, ...racial].some(name =>
    names.includes(name) || (weapon.category !== undefined && name === weapon.category))
}

export function weaponUses(weapon: Weapon): WeaponUse[] {
  if (weapon.ranged) return ['ranged']
  if (weapon.name === '骑枪') return ['two-handed', 'melee']
  const uses: WeaponUse[] = ['melee']
  if (weapon.versatile) uses.push('two-handed')
  if (weapon.properties?.includes('投掷')) uses.push('thrown')
  return uses
}

export function weaponAttack(card: CharacterDetail, item: SheetEquipmentItem, weapon: Weapon, use: WeaponUse, ability: WeaponAbility) {
  const modifier = weaponAbilityModifier(card, ability)
  const proficient = weaponProficient(card, weapon, item.name, card.sheet.proficiencies?.weapons)
  const savedProficiency = card.sheet.combat?.proficiencyBonus ?? 0
  const proficiency = proficient ? (savedProficiency > 0 ? savedProficiency : 2 + Math.floor((Math.max(1, card.level || 1) - 1) / 4)) : 0
  const choices = card.sheet.featureChoices ?? {}
  const archery = weapon.ranged && [choices.fightingStyle, choices.additionalFightingStyle].includes('箭术') ? 2 : 0
  const magic = Number(item.name.match(/^\+([123])\s|\+([123])\s*$/)?.slice(1).find(Boolean) ?? 0)
  const ranged = use === 'ranged' || use === 'thrown'
  const reach = weapon.properties?.includes('触及') ? 10 : 5
  const damage = (use === 'two-handed' ? weapon.versatile ?? weapon.damage : weapon.damage)?.trim()
  return {
    ability: abilityLabels[ability],
    modifier,
    proficient,
    proficiency,
    archery,
    magic,
    attackBonus: modifier === undefined ? undefined : modifier + proficiency + archery + magic,
    reach: ranged ? undefined : reach,
    range: ranged ? weapon.range : undefined,
    damage,
  }
}

export function weaponDamage(base: string | undefined, modifier: number | undefined, critical: boolean) {
  if (!base || modifier === undefined) return
  const dice = base.match(/^(\d+)d(\d+)$/i)
  if (dice) {
    const count = Number(dice[1]) * (critical ? 2 : 1)
    const sides = Number(dice[2])
    return {
      expression: `${count}d${sides}${modifier ? signedBonus(modifier) : ''}`,
      min: Math.max(0, count + modifier),
      max: Math.max(0, count * sides + modifier),
    }
  }
  if (/^\d+$/.test(base)) {
    const total = Math.max(0, Number(base) + modifier)
    return { expression: `${base}${modifier ? signedBonus(modifier) : ''}`, min: total, max: total }
  }
}

export function weaponRollMode(mode: RollMode, disadvantage: boolean): RollMode {
  if (!disadvantage) return mode
  return mode === 'advantage' ? 'normal' : 'disadvantage'
}
