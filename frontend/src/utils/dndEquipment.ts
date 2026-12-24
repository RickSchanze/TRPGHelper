import type { ArmorOption, KeywordEntry, SheetEquipmentItem, WeaponOption } from '../api/types'
import items from './classicItems.json'

type DamageType = '钝击' | '穿刺' | '挥砍'
type WeaponProperty = '灵巧' | '轻型' | '重型' | '触及' | '双手' | '弹药' | '装填' | '投掷' | '多用' | '特殊'

interface WeaponBase {
  name: string
  damage?: string
  damageType?: DamageType
  properties?: WeaponProperty[]
  range?: [number, number]
  versatile?: string
  aliases?: string[]
}

export type Weapon = Omit<WeaponBase, 'damageType'> & {
  damageType?: string
  category?: '简易武器' | '军用武器'
  ranged: boolean
  defaultAbility?: 'STR' | 'DEX'
}

// 2014 玩家手册武器表。名称与 5E 不全书对齐，旧卡译名由别名兼容。
const simpleMelee: WeaponBase[] = [
  { name: '短棒', damage: '1d4', damageType: '钝击', properties: ['轻型'] },
  { name: '匕首', damage: '1d4', damageType: '穿刺', properties: ['灵巧', '轻型', '投掷'], range: [20, 60] },
  { name: '巨棒', damage: '1d8', damageType: '钝击', properties: ['双手'] },
  { name: '手斧', damage: '1d6', damageType: '挥砍', properties: ['轻型', '投掷'], range: [20, 60] },
  { name: '标枪', damage: '1d6', damageType: '穿刺', properties: ['投掷'], range: [30, 120] },
  { name: '轻锤', damage: '1d4', damageType: '钝击', properties: ['轻型', '投掷'], range: [20, 60] },
  { name: '硬头锤', damage: '1d6', damageType: '钝击' },
  { name: '长棍', damage: '1d6', damageType: '钝击', properties: ['多用'], versatile: '1d8' },
  { name: '镰刀', damage: '1d4', damageType: '挥砍', properties: ['轻型'] },
  { name: '矛', damage: '1d6', damageType: '穿刺', properties: ['投掷', '多用'], range: [20, 60], versatile: '1d8' },
]

const simpleRanged: WeaponBase[] = [
  { name: '轻弩', damage: '1d8', damageType: '穿刺', properties: ['弹药', '装填', '双手'], range: [80, 320] },
  { name: '飞镖', damage: '1d4', damageType: '穿刺', properties: ['灵巧', '投掷'], range: [20, 60] },
  { name: '短弓', damage: '1d6', damageType: '穿刺', properties: ['弹药', '双手'], range: [80, 320] },
  { name: '投石索', damage: '1d4', damageType: '钝击', properties: ['弹药'], range: [30, 120] },
]

export const simpleWeaponOptions: WeaponOption[] = [...simpleMelee, ...simpleRanged].map((weapon, index) => ({
  id: (index < simpleMelee.length ? 'druid-' : 'ranged-') + weapon.name, name: weapon.name, damage: weapon.damage ?? '', damageType: weapon.damageType ?? '',
  ability: index < simpleMelee.length ? '力量' : '敏捷', ranged: index >= simpleMelee.length, properties: weapon.properties?.join('、') ?? '',
}))

export const druidMeleeOptions = simpleWeaponOptions.filter(item => !item.ranged)
export const simpleWeaponNames = simpleWeaponOptions.map(item => item.name)

const martialMelee: WeaponBase[] = [
  { name: '战斧', damage: '1d8', damageType: '挥砍', properties: ['多用'], versatile: '1d10' },
  { name: '链枷', damage: '1d8', damageType: '钝击' },
  { name: '长柄刀', damage: '1d10', damageType: '挥砍', properties: ['重型', '触及', '双手'] },
  { name: '巨斧', damage: '1d12', damageType: '挥砍', properties: ['重型', '双手'] },
  { name: '巨剑', damage: '2d6', damageType: '挥砍', properties: ['重型', '双手'], aliases: ['双手剑'] },
  { name: '戟', damage: '1d10', damageType: '挥砍', properties: ['重型', '触及', '双手'], aliases: ['长戟'] },
  { name: '骑枪', damage: '1d12', damageType: '穿刺', properties: ['触及', '特殊'] },
  { name: '长剑', damage: '1d8', damageType: '挥砍', properties: ['多用'], versatile: '1d10' },
  { name: '巨锤', damage: '2d6', damageType: '钝击', properties: ['重型', '双手'] },
  { name: '钉头锤', damage: '1d8', damageType: '穿刺', aliases: ['晨星锤'] },
  { name: '长矛', damage: '1d10', damageType: '穿刺', properties: ['重型', '触及', '双手'] },
  { name: '刺剑', damage: '1d8', damageType: '穿刺', properties: ['灵巧'], aliases: ['细剑'] },
  { name: '弯刀', damage: '1d6', damageType: '挥砍', properties: ['灵巧', '轻型'] },
  { name: '短剑', damage: '1d6', damageType: '穿刺', properties: ['灵巧', '轻型'] },
  { name: '三叉戟', damage: '1d6', damageType: '穿刺', properties: ['投掷', '多用'], range: [20, 60], versatile: '1d8' },
  { name: '战镐', damage: '1d8', damageType: '穿刺' },
  { name: '战锤', damage: '1d8', damageType: '钝击', properties: ['多用'], versatile: '1d10' },
  { name: '鞭', damage: '1d4', damageType: '挥砍', properties: ['灵巧', '触及'], aliases: ['长鞭'] },
]

const martialRanged: WeaponBase[] = [
  { name: '吹箭筒', damage: '1', damageType: '穿刺', properties: ['弹药', '装填'], range: [25, 100] },
  { name: '手弩', damage: '1d6', damageType: '穿刺', properties: ['弹药', '轻型', '装填'], range: [30, 120] },
  { name: '重弩', damage: '1d10', damageType: '穿刺', properties: ['弹药', '重型', '装填', '双手'], range: [100, 400] },
  { name: '长弓', damage: '1d8', damageType: '穿刺', properties: ['弹药', '重型', '双手'], range: [150, 600] },
  { name: '捕网', properties: ['特殊', '投掷'], range: [5, 15], aliases: ['网'] },
]

const weapons = new Map<string, Weapon>()
for (const [index, group] of [simpleMelee, simpleRanged, martialMelee, martialRanged].entries()) {
  for (const weapon of group) {
    const rule: Weapon = { ...weapon, category: index < 2 ? '简易武器' : '军用武器', ranged: index % 2 === 1 }
    for (const name of [weapon.name, ...(weapon.aliases ?? [])]) weapons.set(name, rule)
  }
}

export const weaponPropertyRules: Record<WeaponProperty, string> = {
  灵巧: '命中与伤害可使用力量或敏捷调整值，两次使用同一属性。',
  轻型: '适合双武器战斗。使用双武器战斗的附赠动作攻击还需满足持握和行动条件。',
  重型: '小型和微型生物使用重型武器攻击时具有劣势。',
  触及: '使用此武器攻击时触及增加 5 尺，以它借机攻击时也使用此触及。',
  双手: '使用此武器攻击时需要双手。',
  弹药: '每次远程攻击消耗一发对应弹药。单手弹药武器还需要一只空手装填。',
  装填: '每次用于开火的动作、附赠动作或反应只能射出一发。',
  投掷: '可在标记的射程内投掷。投掷近战武器时沿用它用于近战的攻击属性。',
  多用: '以双手发动近战攻击时，使用多用词条注明的伤害骰。',
  特殊: '此武器有额外规则，见武器详情。',
}

export const specialWeaponRules: Record<string, string> = {
  骑枪: '攻击 5 尺内的目标具有劣势。未骑乘时，使用骑枪攻击需要双手。',
  捕网: '命中大型或更小的有形生物时使其受束缚。生物可用动作通过 DC 10 力量检定解开；对网造成 5 点挥砍伤害（AC 10）也能破网。每次用捕网攻击的动作、附赠动作或反应只可攻击一次。',
}

const propertyAliases = new Map<string, WeaponProperty>([
  ['finesse', '灵巧'], ['light', '轻型'], ['heavy', '重型'], ['reach', '触及'], ['two-handed', '双手'],
  ['ammunition', '弹药'], ['loading', '装填'], ['thrown', '投掷'], ['versatile', '多用'], ['special', '特殊'],
])

function catalogWeapon(option: WeaponOption): Weapon {
  const names = option.properties.toLowerCase().split(/[,，、]/).map(value => value.split(/[(（]/)[0].trim())
  const properties = names.flatMap(name => {
    const property = propertyAliases.get(name) ??
      (Object.prototype.hasOwnProperty.call(weaponPropertyRules, name) ? name as WeaponProperty : undefined)
    return property ? [property] : []
  })
  const range = option.properties.match(/(\d+)\s*\/\s*(\d+)/)
  return {
    name: option.name, damage: option.damage, damageType: option.damageType, ranged: option.ranged,
    defaultAbility: /^(敏捷|dex)$/i.test(option.ability) ? 'DEX' : /^(力量|str)$/i.test(option.ability) ? 'STR' : undefined,
    properties, range: range ? [Number(range[1]), Number(range[2])] : undefined,
    versatile: option.properties.match(/(?:versatile|多用)\s*[(（]\s*(\d+d\d+)/i)?.[1],
  }
}

export function equipmentWeapon(item: SheetEquipmentItem, catalog: WeaponOption[] = []): Weapon | undefined {
  const name = item.name.trim()
  const option = catalog.find(weapon => weapon.name === name)
  if (name === '钉头锤' && (/1d6\s*钝击/i.test(item.note ?? '') || (!item.note && option?.id === 'mace'))) {
    return weapons.get('硬头锤')
  }
  const baseName = name.replace(/^(?:\+[123]\s+)|(?:\s*\+[123])$/g, '').trim()
  return weapons.get(baseName) ?? (option ? catalogWeapon(option) : undefined)
}

interface ArmorRule {
  names: string[]
  type: string
  baseAc: number
  strengthReq?: number
  stealthDisadvantage?: boolean
}

const armor: ArmorRule[] = [
  { names: ['布甲'], type: '轻甲', baseAc: 11, stealthDisadvantage: true },
  { names: ['皮甲'], type: '轻甲', baseAc: 11 },
  { names: ['镶钉皮甲'], type: '轻甲', baseAc: 12 },
  { names: ['兽皮甲'], type: '中甲', baseAc: 12 },
  { names: ['链甲衫'], type: '中甲', baseAc: 13 },
  { names: ['鳞甲'], type: '中甲', baseAc: 14, stealthDisadvantage: true },
  { names: ['胸甲'], type: '中甲', baseAc: 14 },
  { names: ['半身板甲'], type: '中甲', baseAc: 15, stealthDisadvantage: true },
  { names: ['环甲'], type: '重甲', baseAc: 14, stealthDisadvantage: true },
  { names: ['链甲'], type: '重甲', baseAc: 16, strengthReq: 13, stealthDisadvantage: true },
  { names: ['板条甲'], type: '重甲', baseAc: 17, strengthReq: 15, stealthDisadvantage: true },
  { names: ['板甲'], type: '重甲', baseAc: 18, strengthReq: 15, stealthDisadvantage: true },
  { names: ['盾', '盾牌'], type: '盾牌', baseAc: 2 },
]

export function equipmentArmor(name: string, catalog: ArmorOption[] = []): ArmorRule | undefined {
  const base = armor.find(piece => piece.names.includes(name))
  if (base) return base
  const option = catalog.find(piece => piece.name === name)
  if (option) return { ...option, names: [name], type: option.type === '盾' ? '盾牌' : option.type }
}

export const equipmentSlots = ['主手', '副手', '护甲', '头部', '颈部', '披风', '服装', '护腕', '手套', '腰带', '鞋靴', '戒指']

export function equipmentSlot(item: SheetEquipmentItem, armor?: ArmorRule): string | undefined {
  const note = item.note?.trim()
  const recorded = note?.replace(/^已装备\s*[·：:]\s*/, '').split(/[·：:]/, 1)[0].trim()
  return equipmentSlots.find(slot => slot === recorded)
    ?? (armor?.type === '盾牌' && /^(?:木盾\s*·\s*)?AC\s*\+\s*\d/i.test(note ?? '') ? '副手' : undefined)
    ?? (armor && note === armor.type ? '护甲' : undefined)
}

export function dualWieldEligible(weapon: Weapon, dualWielder: boolean): boolean {
  return !weapon.ranged && !weapon.properties?.includes('双手') && (dualWielder || !!weapon.properties?.includes('轻型'))
}

export function armorDetails(piece: ArmorRule): string[] {
  if (piece.type === '盾牌') return [`AC +${piece.baseAc}`, '占用一只手。装备和卸下盾牌各需要一个动作。']
  const dexterity = piece.type === '轻甲' ? ' + 敏捷调整值' : piece.type === '中甲' ? ' + 敏捷调整值（最高 +2）' : ''
  const time: Record<string, string> = { 轻甲: '穿上和卸下各需要 1 分钟', 中甲: '穿上需要 5 分钟，卸下需要 1 分钟', 重甲: '穿上需要 10 分钟，卸下需要 5 分钟' }
  return [
    `AC ${piece.baseAc}${dexterity}`,
    piece.strengthReq ? `力量低于 ${piece.strengthReq} 时速度通常减少 10 尺。` : '',
    piece.stealthDisadvantage ? '敏捷（隐匿）检定有劣势。' : '',
    time[piece.type] ? `${time[piece.type]}。` : '',
  ].filter(Boolean)
}

export function weaponKeyword(weapon: Weapon, key: string, title = weapon.name): KeywordEntry {
  return {
    key, title,
    summary: [weapon.category, weapon.ranged ? '远程' : '近战', [weapon.damage, weapon.damageType].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
    content: [
      weapon.range ? `正常射程 ${weapon.range[0]} 尺，最远 ${weapon.range[1]} 尺。` : '',
      weapon.versatile ? `双手近战伤害骰 ${weapon.versatile}。` : '',
      weapon.properties?.map(property => `[${property}]`).join('、'),
      specialWeaponRules[weapon.name],
    ].filter(Boolean).join('\n') || '命中时掷武器伤害，并计入所用属性调整值。',
  }
}

const itemAliases:Record<string,string>={
  探索者包:'探索套组',探索包:'探索套组',地城探索包:'地城套组',地城包:'地城套组',地下城探索包:'地城套组',
  牧师包:'祭司套组',祭司包:'祭司套组',学者包:'学者套组',艺人包:'艺人套组',外交官包:'外交套组',
  盗贼包:'窃贼套组',窃贼包:'窃贼套组',木盾:'盾牌',旅行服:'旅行服装',箭矢:'箭矢(20)',弩矢:'弩矢(20)',
}
const foci:Record<string,string>={
  奥术法器:'可选水晶、法球、权杖、法杖或魔杖，供相应职业施法。',
  德鲁伊法器:'可用槲寄生枝条、图腾、紫杉魔杖或木质法杖等自然媒介。',
  圣徽:'可握持圣徽、将其佩戴在显眼处或刻在盾牌上，供牧师和圣武士施法。',
}
export const equipmentTerms=[...weapons.keys(),...armor.flatMap(a=>a.names),...Object.keys(items),...Object.keys(itemAliases),...Object.keys(foci),...Object.keys(weaponPropertyRules)]
export function equipmentKeyword(key: string): KeywordEntry | undefined {
  if(Object.prototype.hasOwnProperty.call(foci,key))return {key,title:key,summary:'5E · 施法法器',content:foci[key]+'可替代没有标价且不消耗的材料。有价格或会消耗的材料仍须备齐。'}
  const name=itemAliases[key]||key
  const weapon = weapons.get(key)
  if (weapon) return weaponKeyword(weapon, key, key)
  const piece = equipmentArmor(name)
  if (piece) return { key, title: key, summary: piece.type, content: armorDetails(piece).join('\n') }
  if (Object.prototype.hasOwnProperty.call(weaponPropertyRules, key)) {
    return { key, title: key, summary: '武器词条', content: weaponPropertyRules[key as WeaponProperty] }
  }
  const value=items[name as keyof typeof items]
  if(Array.isArray(value))return {key,title:key,summary:'5E · '+name,content:value.filter(Boolean).join('\n')}
}
