import descriptions from './ruleDescriptions.json'

export const reference: Record<keyof typeof descriptions, Record<string, string>> = descriptions

// A choice belongs to its granting feature. In particular, two classes offer 强力施法.
export const optionSources: Record<string, string> = {
  圣职: '牧师/圣职', 原初职能: '德鲁伊/原初职能', 受祝击: '牧师/受祝击', 元素之怒: '德鲁伊/元素之怒',
  契灵类型: '契灵宗主/契灵伙伴', 龙兽精华: '龙兽守卫/龙兽伙伴', 原初伴侣: '驯兽师/原初伴侣',
  猎杀技艺: '猎人/猎杀技艺', 防守战术: '猎人/防守战术', 兽之形貌: '兽心道途/兽之形貌',
  元素亲和: '龙族术法/元素亲和', 结社地形: '大地结社/大地结社法术',
}

export const equipmentNotes: Record<string, string> = {
  金币: '1 金币相当于 10 银币或 100 铜币。选择纯金币方案时，放弃同组列出的实物装备，另一组的选择不受影响。',
  乐器: '选择一种具体乐器。掌握该乐器可将熟练加值加入相应检定。吟游诗人可以用乐器作为吟游诗人法术的法器。',
  工匠工具: '选择一类工匠工具。不同工具能制作的物品各异，持有工具本身不会获得熟练。使用熟练工具时，若同时熟练相关技能，检定具有优势。',
  赌具: '选择一种赌具，例如骰子组、龙棋组或纸牌。用该赌具进行相关属性检定时，具有这项赌具熟练可加入熟练加值。',
  乐器或工匠工具: '从乐器或工匠工具中领取一件与你选择的工具熟练对应的物品。两类合计只领取一件。',
  法术书: '法师以此记录已学会的有环法术，长休后从中调整准备列表。书中带仪式标签的法师法术可以直接以仪式施展。\n' + reference.特性['法师/施法'],
}
for (const [item, casters] of Object.entries({
  圣徽: '牧师、圣武士', 德鲁伊法器: '德鲁伊、游侠', 槲寄生枝条: '德鲁伊、游侠',
  奥术法器: '术士、魔契师、法师', 水晶: '术士、魔契师、法师', 法球: '术士、魔契师、法师',
})) equipmentNotes[item] = casters + '可以用它作为施法法器。\n' + reference.规则.法器

const itemNames: Record<string, string> = {
  泥瓦匠工具: '石匠工具', 画师工具: '画家工具', 织工工具: '织布工具', 伪造工具: '文书伪造工具',
  骰子: '骰子组', 龙棋: '龙棋组', 三龙牌: '整副三龙牌',
}
export function choiceDetails(name: string) {
  if (reference.语言[name])
    return reference.语言[name] + '\n掌握后可以用这门语言交流、阅读和书写。通用手语依靠可见的手势交流。'
  if (['中型', '小型'].includes(name)) return reference.规则.体型
  if (['暗蚀', '心灵', '光耀'].includes(name)) return reference.规则.伤害类型 + '\n' + reference.规则.抗性
  if (['机智', '逆反', '龙族术法'].includes(name)) return reference.物种特性['狗头人/狗头人遗赠']
  const item = reference.物品[itemNames[name] || name]
  if (item) return item + '\n进行使用此工具的属性检定时，受过训练可加入熟练加值。若同时具有适用技能的熟练，该检定还具有优势。'
  return reference.选择[name]
}

export function lineageDetails(name: string) {
  const traits = reference.物种特性
  if (name.endsWith('龙')) return traits['龙裔/吐息武器'] + '\n' + traits['龙裔/伤害抗性']
  if (name.endsWith('巨人')) return traits['歌利亚/巨人先祖']
  if (name.endsWith('侏儒')) return traits['侏儒/侏儒血系']
  if (name.endsWith('精灵') || name === '卓尔') return traits['精灵/精灵血系']
  return traits['提夫林/邪魔遗赠']
}

const attributes: Record<string, string> = {
  力量: '用于攀爬、跳跃、游泳与搬运重物，通常也决定近战武器的攻击和伤害。',
  敏捷: '用于先攻、隐匿和多数远程武器攻击。轻甲允许加入全部敏捷调整值，中甲通常最多加 2，重甲不加。',
  体质: '每级生命值都计入体质调整值。调整值变化时，按已有角色等级追溯调整生命值上限。受伤维持专注时也使用体质豁免。',
  智力: '用于奥秘、历史、调查、自然和宗教检定，法师与奇械师也用它计算法术攻击和豁免难度。',
  感知: '用于驯兽、洞悉、医药、察觉和生存检定。被动察觉通常等于 10 加感知（察觉）检定加值。',
  魅力: '用于欺瞒、威吓、表演和游说检定。吟游诗人、圣武士、术士和魔契师将其作为施法属性。',
}
export function termDetails(name: string) {
  const rules = reference.规则
  if (attributes[name]) return attributes[name] + '\n调整值等于属性值减 10 后除以 2，向下取整。\n' + rules.属性值与调整值
  if (name === '法术位') return '施放有环法术通常要消耗一个不低于该法术环阶的法术位。用更高环阶的法术位时，按法术的升环条款结算。准备的法术在施放后依然保留。通常长休恢复所有法术位，契约魔法的法术位在短休后也能恢复。'
  const aliases: Record<string, string> = {
    生命骰: '生命值骰', 熟练加值: '熟练', 豁免: '豁免检定',
  }
  return rules[aliases[name] || name] || reference.特性['战士/' + name]
}

export const alignmentExamples: Record<string, string> = {
  守序善良: '发现领主滥用法律时，你可能搜集证据，请求公开审判，同时为受害者安排庇护。',
  中立善良: '城门即将关闭，你愿意为难民找住处。能说服守卫就走正门，时间紧迫时也会设法绕行。',
  混乱善良: '若城主禁止向贫民施药，你可能私下开设诊所，让病人自己决定是否冒险求医。',
  守序中立: '你接受了押送俘虏的委托。即使厌恶对方，也会按约保护其安全并交给指定的法庭。',
  绝对中立: '两个派系争夺渡口，你可能先考虑村庄的安危和过冬的物资，再决定是否加入其中一方。',
  混乱中立: '你愿意帮朋友逃离包办婚姻，但会拒绝替朋友决定下一步该去哪里。',
  守序邪恶: '你可能利用契约中严苛的违约条款夺走对手的商铺，同时一丝不苟地履行自己的承诺。',
  中立邪恶: '你可能向出价更高的一方出售情报，只要回报足以抵消失去盟友信任的风险。',
  混乱邪恶: '受人轻视时，你可能不顾后果地报复。开团前与同桌约定角色冲突的边界和合作理由。',
}
