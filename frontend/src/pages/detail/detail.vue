<template>
  <view v-if="card" class="page">
    <AppHeader current="detail" />

    <view class="head">
      <view class="head-main">
        <view class="name">
          <KeywordText :text="card.name" />
        </view>
        <view class="muted meta">
          <RuleText v-if="card.systemCode === 'dnd5r'" :text="metaText(card)" />
          <KeywordText v-else-if="card.systemCode === 'dnd5e'" auto :text="metaText(card)" />
          <text v-else>{{ metaText(card) }}</text>
        </view>
      </view>
      <text class="badge">{{ card.systemCode === 'coc7' ? '调查员' : 'Lv.' + card.level }}</text>
    </view>

    <view v-if="card.summary" class="summary">
      <RuleText v-if="card.systemCode === 'dnd5r'" :text="card.summary" />
      <KeywordText v-else-if="card.systemCode === 'dnd5e'" auto :text="card.summary" />
      <text v-else>{{ card.summary }}</text>
    </view>

    <view v-if="shared" class="summary">公开角色卡 · 只读</view>
    <view class="actions">
      <template v-if="!shared">
        <view v-if="!card.shareId" class="action" @tap="changeSharing(true)">公开分享</view>
        <template v-else>
          <!-- #ifdef H5 -->
          <view class="action" @tap="copyLink">已公开 · 复制链接</view>
          <!-- #endif -->
          <!-- #ifdef MP-WEIXIN -->
          <button class="action" open-type="share">已公开 · 发给好友</button>
          <!-- #endif -->
          <view class="action" @tap="changeSharing(false)">取消分享</view>
        </template>
      </template>
      <view v-if="!shared && card.systemCode !== 'coc7' && (card.systemCode !== 'dnd5r' || canTrack) && card.level < 20" class="action action-primary" @tap="goUpgrade">升级</view>
      <view v-for="link in shortcuts" :key="link.id" class="action" @tap="jump(link.id)">{{ link.label }}</view>
      <view v-if="!shared" class="action action-danger" @tap="remove">删除</view>
    </view>

    <RuleLookup :system="card.systemCode" />
    <InvestigatorCard :read-only="shared" v-if="card.systemCode === 'coc7'" :card="card" @resources="updateResources" @saved="updateBattle" />
    <template v-else>
    <view v-if="card.systemCode === 'dnd5r' && canTrack" class="combat-layout">
      <BattlePanel :key="card.id" :card="card" @saved="updateBattle" />
      <view class="section" id="gear"><RevisedEquipment :key="card.id" :card="card" @saved="updateBattle" /></view>
    </view>
    <view v-if="numbers.attributes.length" id="attributes" class="section">
      <view class="section-title">属性</view>
      <view class="muted check-help">点属性、技能或豁免查看来源并掷 D20。属性名旁为调整值。</view>
      <SheetNumbers :numbers="numbers.attributes" @inspect="showNumberSource" />
    </view>

    <view v-if="growth?.paths.length" class="section sheet-paths">
      <view class="section-title">子职与已获特性</view>
      <view class="growth-grid">
        <view v-for="path in growth.paths" :key="path.name" class="growth-entry">
          <view class="muted">{{ path.name }} {{ path.level }}级</view>
          <RuleText kind="子职" :text="path.sub" />
          <view><RuleText :text="path.features.join('、')" :owners="[path.sub]" /></view>
        </view>
      </view>
    </view>
    <view v-if="growth?.feats.length" class="section sheet-feats">
      <view class="section-title">升级专长</view>
      <view class="growth-grid">
        <view v-for="entry in growth.feats" :key="entry.level" class="growth-entry">
          <view class="muted">{{ entry.level }}</view>
          <RuleText kind="专长" :text="entry.name" />
          <view><RuleText :text="entry.details.join('、')" /></view>
        </view>
      </view>
    </view>
    <view v-if="numbers.skills.length || numbers.otherSkills.length" id="skills" class="section">
      <view class="section-title skill-heading">
        <text>技能</text>
        <button v-if="numbers.skills.length && numbers.otherSkills.length" class="spell-button" @tap="allSkills = !allSkills">
          {{ allSkills ? '收起未熟练技能' : '全部技能' }}
        </button>
      </view>
      <SheetNumbers :numbers="visibleSkills" @inspect="showNumberSource" />
      <view v-if="card.systemCode === 'dnd5e' && card.className === '吟游诗人' && card.level >= 2" class="muted">
        万事通 · 未计入熟练加值的属性检定额外 +{{ Math.floor((card.sheet.combat?.proficiencyBonus ?? 2) / 2) }}
      </view>
    </view>

    <view v-if="numbers.combat.length || numbers.saves.length" class="section">
      <view class="section-title">战斗</view>
      <SheetNumbers v-if="numbers.combat.length" :numbers="numbers.combat" @inspect="showNumberSource" />
      <template v-if="numbers.saves.length">
        <view class="section-subtitle">豁免</view>
        <SheetNumbers :numbers="numbers.saves" @inspect="showNumberSource" />
      </template>
    </view>

    <view v-if="resources.length" id="resources" class="section">
      <EffectTracker v-if="!shared" :card="card" @saved="updateBattle" />
      <view class="section-title">资源</view>
      <CardResourcePanel :read-only="shared" :card-id="card.id" :resources="resources" @saved="updateResources" />
    </view>

    <view v-if="availableActions.length" class="section">
      <view class="section-title">可用行动</view>
      <view v-for="group in availableActions" :key="group.key" class="card-action-group">
        <view class="card-action-label">{{ group.label }}</view>
        <view class="card-action-list">
          <button v-for="item in group.actions" :key="item.name" class="card-action-button" @tap="showAction(item)">
            {{ item.name }}
          </button>
        </view>
      </view>
    </view>

    <view v-if="hasDescription" class="section">
      <view class="section-title">背景与描述</view>
      <view v-if="card.sheet.backgroundName" class="detail-row">
        <text class="muted">背景</text><RuleText v-if="card.systemCode === 'dnd5r'" kind="背景" :text="card.sheet.backgroundName" /><KeywordText v-else auto :text="card.sheet.backgroundName" />
      </view>
      <view v-if="card.sheet.backgroundFeatureName" class="detail-row">
        <text class="muted">{{ card.systemCode === 'dnd5r' ? '起源专长' : '背景特性' }}</text>
        <RuleText v-if="card.systemCode === 'dnd5r'" kind="专长" :text="card.sheet.backgroundFeatureName" />
        <KeywordText v-else auto :text="[card.sheet.backgroundFeatureName, card.sheet.backgroundFeatureText].filter(Boolean).join(' · ')" />
      </view>
      <view v-if="card.sheet.gender" class="detail-row">
        <text class="muted">性别</text><text>{{ card.sheet.gender }}</text>
      </view>
      <view v-if="card.age != null" class="detail-row">
        <text class="muted">年龄</text><text>{{ card.age }}</text>
      </view>
      <view v-if="card.sheet.height" class="detail-row">
        <text class="muted">身高</text><text>{{ card.sheet.height }}</text>
      </view>
      <view v-if="card.sheet.weight" class="detail-row">
        <text class="muted">体重</text><text>{{ card.sheet.weight }}</text>
      </view>
      <view v-if="card.sheet.appearance" class="detail-row">
        <text class="muted">外貌</text><text>{{ card.sheet.appearance }}</text>
      </view>
      <view v-if="card.sheet.personality.trait" class="detail-row">
        <text class="muted">性格</text><text>{{ card.sheet.personality.trait }}</text>
      </view>
      <view v-if="card.sheet.personality.ideal" class="detail-row">
        <text class="muted">理想</text><text>{{ card.sheet.personality.ideal }}</text>
      </view>
      <view v-if="card.sheet.personality.bond" class="detail-row">
        <text class="muted">牵绊</text><text>{{ card.sheet.personality.bond }}</text>
      </view>
      <view v-if="card.sheet.personality.flaw" class="detail-row">
        <text class="muted">缺点</text><text>{{ card.sheet.personality.flaw }}</text>
      </view>
    </view>

    <view v-if="card.sheet.languages.length" class="section">
      <view class="section-title">语言</view>
      <view class="detail-row">
        <RuleText v-if="card.systemCode === 'dnd5r'" :text="card.sheet.languages.join('、')" />
        <KeywordText v-else auto :text="card.sheet.languages.join('、')" />
      </view>
    </view>

    <view v-if="proficiencyEntries.length" class="section">
      <view class="section-title">熟练项</view>
      <view v-for="entry in proficiencyEntries" :key="entry.label" class="detail-row">
        <text class="muted">{{ entry.label }}</text>
        <text><template v-for="(term,i) in entry.value" :key="term">{{i?'、':''}}<RuleText v-if="card.systemCode==='dnd5r'" kind="装备" :text="term" /><KeywordText v-else auto :text="term" /></template></text>
      </view>
    </view>

    <view v-if="card.systemCode === 'dnd5e' || (!canTrack && numbers.equipment.length)" id="equipment" class="section">
      <view v-if="shared || card.systemCode !== 'dnd5e'" class="section-title">装备栏</view>
      <EquipmentPanel v-if="!shared && card.systemCode === 'dnd5e'" :card="card" :items="card.sheet.equipment" :catalog="equipmentCatalog" @attack="openWeapon" @saved="updateBattle" />
      <SheetNumbers v-else :numbers="numbers.equipment" @inspect="showNumberSource" />
    </view>

    <view v-if="otherItems.length" class="section">
      <view class="section-title">物品</view>
      <view class="item-list">
        <view v-for="item in otherItems" :key="item.name" class="item-quantity">
          <RuleText v-if="card.systemCode==='dnd5r'" kind="装备" :text="item.name" />
          <KeywordText v-else auto :text="item.name" />{{item.count && item.count>1?' × '+item.count:''}}
        </view>
      </view>
    </view>

    <view v-if="card.sheet.spells?.length || preparesFromList || card.className === '法师'" id="spells" class="section">
      <view class="section-title">{{ card.className === '法师' ? '法术书' : card.className === '术士' || card.className === '吟游诗人' ? '已学法术' : '法术' }}</view>
      <Preparation v-for="track in preparedJobs" :job="track.name" :key="card.id+track.name" :card="card" @saved="updateBattle" />
      <view v-if="ritualCount" class="ritual-info">
        <button class="spell-button" @tap="ritualOnly = !ritualOnly">{{ ritualOnly ? '显示全部法术' : '只看仪式法术（' + ritualCount + '）' }}</button>
        <view class="muted">已准备的仪式法术可多花 10 分钟施展，不消耗法术位，不能升环。法师也可阅读法术书施展未准备的仪式法术。</view>
      </view>
      <WizardBook v-if="!shared && card.systemCode === 'dnd5e' && card.className === '法师'" :key="card.id" :card="card" @saved="updateBook" />
      <template v-if="!shared && card.systemCode === 'dnd5e' && (card.className === '术士' || card.className === '吟游诗人' || preparesFromList)">
        <button class="spell-button" @tap="toggleCatalog">{{ catalogOpen ? '收起' : '查看' }}{{ card.className }}法表</button>
        <view v-if="catalogOpen" class="create-wizard">
          <view v-if="catalogError" class="muted" @tap="loadCatalog">法表加载失败，点击重试</view>
          <view v-else-if="!catalog.length" class="muted">正在读取法表…</view>
          <template v-else>
            <view v-if="preparesFromList">
              <view v-if="!plan.maxLevel" class="muted">2 级起可准备圣武士法术。</view>
              <template v-else>
                <view class="muted">{{ preparationHint(plan.spells, card.className) }}</view>
                <view v-if="grants.length" class="muted">{{ isDruid ? '结社法术' : wisdomCaster ? '领域赠予' : '誓言法术' }} · 始终可用，不占名额
                  <view v-for="spell in sortedGrants" :key="spell.name">{{ oathDisplayName(spell.name) }}{{ ritualNames.has(spell.name) ? ' · 仪式' : '' }}</view>
                </view>
                <button v-if="!editing" class="spell-button" @tap="beginPreparation">长休后重新准备</button>
                <view v-else class="preparation">
                  <view>已准备 {{ picks.length }} / {{ plan.spells }} · {{ sortedPicks.join('、') }}</view>
                  <button class="rank-button" :disabled="saving" @tap="editing = false">取消</button>
                  <button class="rank-button active" :disabled="saving || picks.length !== plan.spells"
                    @tap="savePreparation">保存准备法术</button>
                </view>
              </template>
            </view>
            <view class="catalog-ranks">
              <button v-for="rank in ranks" :key="rank" class="rank-button"
                :class="{ active: rank === catalogRank }" @tap="catalogRank = rank">{{ rankLabel(rank) }}</button>
            </view>
            <view class="muted">{{ editing ? '点击卡片选择或取消，赠予法术已单列' : '仅供查阅 · 高亮为角色已有法术' }}，扩展按团规选用</view>
            <SpellList :key="catalogRank" :spells="catalogRows" :caster="card.className || ''" :browse="!editing"
              @pick="togglePreparation($event.name)" />
          </template>
        </view>
      </template>
      <view v-for="group in spellGroups" :key="group.label" class="spell-group">
        <view class="spell-level muted">{{ group.label }}</view>
        <view class="spell-items">
          <view v-for="spell in group.spells" :key="spell.name + '-' + group.label + '-' + spell.note" class="spell-item">
            <template v-if="card.systemCode === 'dnd5r'">
              <RuleText kind="法术" :text="spell.name" />
              <button class="cast-link" v-if="canTrack" @tap="trackedSpell = spell">施法</button>
              <text v-if="isRitual(spell.name)" class="ritual-badge">{{ spell.note?.endsWith('法术书') ? '仪式 · 需读书' : spell.note?.endsWith('仪式') ? '仅限仪式' : '仪式' }}</text>
            </template>
            <button v-else class="spell-button" @tap="openSpell(spell)">{{ preparesFromList ? oathDisplayName(spell.name) : spell.name }}{{ ritualNames.has(spell.name) ? ' · 仪式' : '' }}</button>
            <text v-if="card.systemCode === 'dnd5e' && card.className === '法师' && isBookSpell(spell)" class="muted spell-note">
              · {{ isSignature(card, spell) ? '招牌法术 · 始终准备' : spell.note || '未准备' }}
            </text>
            <text v-else-if="spell.note" class="muted spell-note"> · {{ spell.note }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="featEntries.length" class="section">
      <view class="section-title">专长</view>
      <view v-for="entry in featEntries" :key="entry.title" class="detail-row">
        <RuleText v-if="card.systemCode === 'dnd5r'" kind="专长" :text="entry.title" /><KeywordText v-else auto :text="entry.title"/>
        <RuleText v-if="card.systemCode === 'dnd5r'" class="muted" :text="entry.description" />
        <KeywordText v-else class="muted" auto :text="entry.description" />
      </view>
    </view>

    <view v-if="featureEntries.length" id="features" class="section">
      <view class="section-title">特性选择</view>
      <view v-for="entry in featureEntries" :key="entry.label" class="detail-row">
        <text class="muted">{{ entry.label }}</text><RuleText v-if="card.systemCode === 'dnd5r'" :text="entry.value" :owners="entry.owners" /><KeywordText v-else auto :text="entry.value" />
      </view>
    </view>

    </template>
    <view v-if="card.logs.length" class="section">
      <view class="section-title">记录</view>
      <view v-for="log in card.logs" :key="log.id" class="log">
        <view class="log-head">
          <text class="log-action">{{ log.actionLabel }}</text>
          <text class="muted log-time">{{ formatDateTime(log.createdAt) }}</text>
        </view>
        <view v-if="log.note" class="log-note">
          <KeywordText :text="log.note" />
        </view>
      </view>
    </view>

    <CheckDialog v-if="selectedCheck" :card="card" :row="selectedCheck" @close="selectedCheck = null" />
    <view v-if="trackedSpell" class="ledger-mask" @tap.self="trackedSpell=null">
      <view class="ledger-modal" role="dialog" aria-modal="true">
        <view class="ledger-title"><RuleText kind="法术" :text="trackedSpell.name" />
          <button class="cast-link" @tap="trackedSpell=null">关闭</button>
        </view>
        <view class="muted">{{ trackedSpell.note || '职业法术' }}</view>
        <CastCost :card="card" :known="trackedSpell" expanded @saved="updateBattle" />
      </view>
    </view>
    <SpellCastModal
      v-if="selectedSpell"
      :key="selectedSpell.name + '-' + selectedSpell.note"
      :card="card"
      :known="selectedSpell"
      :spell="selectedSpellInfo"
      :description="selectedSpellDescription"
      @saved="updateBattle"
      @close="selectedSpell = null"
    />
    <WeaponAttackModal
      v-if="selectedWeapon"
      :key="selectedWeapon.item.name"
      :card="card"
      :item="selectedWeapon.item"
      :weapon="selectedWeapon.weapon"
      :catalog="equipmentCatalog"
      @saved="updateBattle"
      @close="selectedWeapon = null"
    />
    <KeywordModal><template #revised="{content,title,ruleKey}"><RuleDetail :content="content" :title="title" :rule-key="ruleKey" /></template></KeywordModal>
  </view>

  <view v-else class="page">
    <AppHeader current="detail" />
    <view v-if="loadError" class="card">
      <view role="alert">{{ loadError }}</view>
      <button v-if="cardId" class="btn" @tap="load">重试</button>
      <navigator open-type="switchTab" url="/pages/index/index" class="btn btn-plain">返回卡库</navigator>
    </view>
    <view v-else class="muted">正在加载角色卡…</view>
  </view>
  <!-- #ifdef H5 -->
  <IcpFooter />
  <!-- #endif -->
</template>

<script setup lang="ts">
// #ifdef H5
import IcpFooter from '../../components/IcpFooter.vue'
// #endif
import { computed, ref } from 'vue'
import { onLoad, onShow, onShareAppMessage } from '@dcloudio/uni-app'
import { careers } from '../../dnd5r/combat'
import { advancement } from '../../dnd5r/advancement'
import { skillKeys } from '../../dnd5r/rules'
import { isRitual } from '../../dnd5r/books'
import {tracks,describe} from '../../dnd5r/multiclass'
import Preparation from '../../dnd5r/Preparation.vue'
import BattlePanel from '../../dnd5r/BattlePanel.vue'
import RevisedEquipment from '../../dnd5r/Equipment.vue'
import InvestigatorCard from '../../coc7/InvestigatorCard.vue'
import { request } from '../../api/http'
import type { CharacterDetail, EquipmentResponse, SheetEquipmentItem, SheetSpell, SpellOption } from '../../api/types'
import { findKeyword, findSpellKeyword, openKeyword } from '../../stores/keywords'
import { actionSpellNames, cardActionGroups, catalogSpellName, type CardAction } from '../../utils/cardActions'
import { cardResources } from '../../utils/cardResources'
import { careerChoiceLabel, splitCareerPicks } from '../../utils/careerChoices'
import type { Weapon } from '../../utils/dndEquipment'
import { feats, featTitle, readFeats } from '../../utils/feats'
import { formatDateTime } from '../../utils/format'
import { sheetNumbers, type SheetNumber } from '../../utils/sheetNumbers'
import { isPreparedPick, oathDisplayName, grantedSpells, preparationHint } from '../../utils/preparedSpells'
import { spellLevelLabel, spellProgression } from '../../utils/spellProgression'
import { groupSpells, orderSpellEntries, sortedSpellNames, spellRanks } from '../../utils/spellOrder'
import AppHeader from '../../components/AppHeader/AppHeader.vue'
import CardResourcePanel from '../../components/CardResourcePanel/CardResourcePanel.vue'
import EquipmentPanel from '../../components/EquipmentPanel/EquipmentPanel.vue'
import KeywordText from '../../components/KeywordText/KeywordText.vue'
import RuleText from '../../dnd5r/RuleText.vue'
import RuleDetail from '../../dnd5r/RuleDetail.vue'
import KeywordModal from '../../components/KeywordModal/KeywordModal.vue'
import QuantityLabel from '../../components/QuantityLabel/QuantityLabel.vue'
import SheetNumbers from '../../components/SheetNumbers/SheetNumbers.vue'
import CheckDialog from '../../components/SheetNumbers/CheckDialog.vue'
import WizardBook from '../../components/WizardBook/WizardBook.vue'
import { isBookSpell, isSignature } from '../../utils/wizardSpells'
import SpellList from '../../components/create/steps/SpellList.vue'
import SpellCastModal from '../../components/SpellCastModal/SpellCastModal.vue'
import CastCost from '../../components/CastCost.vue'
import RuleLookup from '../../components/RuleLookup.vue'
import EffectTracker from '../../components/EffectTracker.vue'
import WeaponAttackModal from '../../components/WeaponAttackModal/WeaponAttackModal.vue'

const card = ref<CharacterDetail | null>(null)
const cardId = ref('')
const shared = ref(false)
const changingShare = ref(false)

// #ifdef MP-WEIXIN
onShareAppMessage(() => {
  const current = card.value
  return current?.shareId
    ? { title: current.name + ' · 角色卡', path: '/pages/detail/detail?share=' + current.shareId }
    : { title: '跑团手记', path: '/pages/home/home' }
})
// #endif

function copyLink() {
  if (!card.value?.shareId) return
  // #ifdef H5
  // 浏览器会将中文域名序列化为 Punycode，复制时还原为中文。
  const origin = location.hostname === 'xn--s1ra59xba.cn'
    ? location.origin.replace(location.hostname, '喜多喜多.cn')
    : location.origin
  const data = origin + location.pathname + '#/pages/detail/detail?share=' + card.value.shareId
  uni.setClipboardData({
    data,
    fail: () => uni.showModal({ title: '请手动复制公开链接', content: data, showCancel: false }),
  })
  // #endif
}

function changeSharing(enable: boolean) {
  if (changingShare.value || !card.value || shared.value) return
  const id = card.value.id
  uni.showModal({
    title: enable ? '公开分享角色卡？' : '取消分享？',
    content: enable
      ? '任何拿到链接的人都可以免登录查看最新卡面，包括背景和资源。操作记录与备注不会公开。'
      : '取消后旧链接立即失效，再次分享会生成新链接。',
    confirmText: enable ? '公开分享' : '停止公开',
    success: async ({ confirm }) => {
      if (!confirm || changingShare.value) return
      changingShare.value = true
      try {
        const result = await request<{ shareId: string } | undefined>({
          url: '/api/characters/' + id + '/share',
          method: enable ? 'PUT' : 'DELETE',
        })
        if (card.value?.id !== id) return
        card.value.shareId = result?.shareId ?? null
        if (enable) {
          copyLink()
          // #ifdef MP-WEIXIN
          uni.showToast({ title: '已公开，请点击发给好友', icon: 'none' })
          // #endif
        } else {
          uni.showToast({ title: '已取消分享', icon: 'none' })
        }
      } catch {
        // 请求失败由 request 提示，保留原状态。
      } finally {
        changingShare.value = false
      }
    },
  })
}
const equipmentCatalog = ref<EquipmentResponse>()
const selectedWeapon = ref<{ item: SheetEquipmentItem; weapon: Weapon } | null>(null)

function openWeapon(item: SheetEquipmentItem, weapon: Weapon): void {
  selectedWeapon.value = { item, weapon }
}

async function loadEquipmentCatalog(): Promise<void> {
  if (equipmentCatalog.value) return
  try {
    equipmentCatalog.value = await request<EquipmentResponse>({ url: '/api/generator/equipment?systemCode=dnd5e', auth: false, silent: true })
  } catch {
    // Standard equipment is available even before the optional campaign catalog loads.
  }
}

const actionSpells = ref<SpellOption[]>([])
const ritualNames = computed(() => new Set(actionSpells.value.filter(spell => spell.ritual).map(spell => spell.name)))
const catalogOpen = ref(false)
const catalogError = ref(false)
const catalog = ref<SpellOption[]>([])
const isDruid = computed(() => card.value?.className === '德鲁伊')
const wisdomCaster = computed(() => isDruid.value || card.value?.className === '牧师')
const preparedClass = computed(() => isDruid.value ? 'druid' : wisdomCaster.value ? 'cleric' : 'paladin')
const preparesFromList = computed(() => card.value?.systemCode === 'dnd5e' && (wisdomCaster.value || card.value.className === '圣武士'))
const editing = ref(false)
const saving = ref(false)
const picks = ref<string[]>([])
const catalogRank = ref(0)
const plan = computed(() => {
  const [key, label] = wisdomCaster.value ? ['WIS', '感知'] : ['CHA', '魅力']
  const score = card.value?.sheet.attributes.find(row => row.key === key || row.label === label)?.value ?? 10
  return spellProgression(preparedClass.value, '', card.value?.level ?? 0,
    isDruid.value ? 2 : wisdomCaster.value ? 3 : 0, Math.floor((score - 10) / 2))
})
const grants = computed(() => preparesFromList.value ? grantedSpells(card.value?.className, card.value?.subclassName, card.value?.level ?? 0, card.value?.sheet.featureChoices?.circleLand) : [])
const sortedGrants = computed(() => groupSpells(grants.value, oathDisplayName).flatMap(g => g.spells))
const sortedPicks = computed(() => sortedSpellNames(picks.value, catalog.value))
const ranks = computed(() => editing.value
  ? spellRanks(plan.value.maxLevel)
  : preparesFromList.value && !wisdomCaster.value ? spellRanks(5) : spellRanks(9, true))
const rankLabel = (rank: number) => spellLevelLabel(rank).replace('法术', '')
const choices = computed(() => catalog.value.filter(spell => spell.level > 0 && spell.level <= plan.value.maxLevel &&
  !grants.value.some(oath => oath.name === spell.name)))
const catalogRows = computed(() => {
  const known = new Set(editing.value ? picks.value : card.value?.sheet.spells?.map(spell => spell.name))
  return (editing.value ? choices.value : catalog.value).filter(spell => spell.level === catalogRank.value)
    .map(spell => ({ ...spell, chosen: known.has(spell.name) }))
})

function toggleCatalog(): void {
  if (saving.value) return
  editing.value = false
  catalogRank.value = ranks.value[0]
  catalogOpen.value = !catalogOpen.value
  if (catalogOpen.value && !catalog.value.length) void loadCatalog()
}

async function loadCatalog(): Promise<void> {
  catalogError.value = false
  try {
    const caster = preparesFromList.value ? preparedClass.value : card.value?.className === '吟游诗人' ? 'bard' : 'sorcerer'
    catalog.value = await request<SpellOption[]>({
      url: '/api/generator/spells?systemCode=dnd5e&classId=' + caster, auth: false, silent: true,
    })
    catalogError.value = !catalog.value.length
  } catch {
    catalogError.value = true
  }
}

function beginPreparation(): void {
  const current = new Set(card.value?.sheet.spells?.filter(isPreparedPick).map(spell => spell.name))
  picks.value = choices.value.filter(spell => current.has(spell.name)).map(spell => spell.name)
  editing.value = true
  catalogRank.value = ranks.value[0]
}

function togglePreparation(name: string): void {
  if (saving.value || !editing.value) return
  if (picks.value.includes(name)) picks.value = picks.value.filter(item => item !== name)
  else if (picks.value.length < plan.value.spells) picks.value.push(name)
  else uni.showToast({ title: '名额已满，请先取消一项', icon: 'none' })
}

async function savePreparation(): Promise<void> {
  const current = card.value
  if (!current || !preparesFromList.value || !editing.value || saving.value) return
  const prepared = choices.value.filter(spell => picks.value.includes(spell.name))
  if (prepared.length !== plan.value.spells) return
  const spells = [
    ...(current.sheet.spells ?? []).filter(spell => !isPreparedPick(spell) &&
      !['誓言法术', '领域法术', '领域戏法', '结社法术'].includes(spell.note ?? '') &&
      !(!spell.note && grants.value.some(grant => grant.name === spell.name))),
    ...grants.value,
    ...prepared.map(({ name, level }) => ({ name, level })),
  ]
  saving.value = true
  try {
    const updated = await request<CharacterDetail>({
      url: '/api/characters/' + current.id, method: 'PUT',
      data: { sheet: { ...current.sheet, spells }, expectedUpdatedAt: current.updatedAt },
    })
    card.value = updated
    editing.value = false
    catalogOpen.value = false
    await loadActionSpells(updated)
    uni.showToast({ title: '已更新准备法术', icon: 'none' })
  } catch {
    // 请求层已提示错误，保留当前选择以便重试。
  } finally {
    saving.value = false
  }
}

const availableActions = computed(() => card.value ? cardActionGroups(card.value, actionSpells.value) : [])
const preparedJobs=computed(()=>!shared.value && card.value?.systemCode==='dnd5r'?tracks(card.value).filter(t=>['法师','牧师','德鲁伊','游侠','圣武士','奇械师'].includes(t.name)):[])
const canTrack=computed(()=>!shared.value && !!careers[card.value?.className||''] && (card.value?.sheet.combat.hitPoints||0)>0)
const resources = computed(() => card.value
  ? orderSpellEntries(cardResources(card.value, availableActions.value.some(group => group.key === 'bonus')), row => row.spell)
  : [])
const otherItems = computed(() => {
  const counts = new Map<string, number>()
  for (const name of card.value?.sheet.items ?? []) counts.set(name, (counts.get(name) ?? 0) + 1)
  return Array.from(counts, ([name, count]) => ({ name, count }))
})

function updateBattle(updated:CharacterDetail) {
  if(card.value?.id===updated.id) card.value=updated
}

function updateResources(result: { resourceValues: Record<string, number>; updatedAt: string }): void {
  if (!card.value) return
  card.value.sheet.resourceValues = result.resourceValues
  card.value.updatedAt = result.updatedAt
}

const selectedSpell = ref<SheetSpell | null>(null)
const trackedSpell = ref<SheetSpell | null>(null)
const selectedSpellInfo = computed(() => {
  const name = selectedSpell.value?.name
  return name ? actionSpells.value.find(spell => spell.name === catalogSpellName(name)) : undefined
})
const selectedSpellDescription = computed(() => {
  const name = selectedSpell.value?.name
  if (!name) return ''
  return selectedSpellInfo.value?.description || findSpellKeyword(catalogSpellName(name))?.content || ''
})

function openSpell(spell: SheetSpell): void {
  if (!shared.value && card.value?.systemCode === 'dnd5e') {
    selectedSpell.value = spell
  } else {
    openKeyword(spell.name)
  }
}

function showAction(action: CardAction): void {
  if (action.spell) {
    openSpell(action.spell)
    return
  }
  const keyword = findKeyword(action.name)
  const feat = feats.find(item => item.name === action.name)
  const key = `行动 · ${action.name}`
  const details = action.description || keyword?.content || feat?.description || ''
  if (details) {
    openKeyword(key, { key, title: action.name, summary: action.from ?? '', content: details })
  } else {
    openKeyword(action.name)
  }
}

const allSkills = ref(false)
const numbers = computed(() => {
  const c = card.value
  if (!c) return { attributes: [], skills: [], otherSkills: [], combat: [], saves: [], equipment: [] }
  const classic = c.systemCode === 'dnd5e'
  const jack = classic && c.className === '吟游诗人' && c.level >= 2
    ? Math.floor((c.sheet.combat?.proficiencyBonus ?? 2) / 2) : 0
  return sheetNumbers(c.sheet, jack, classic || c.systemCode === 'dnd5r' ? skillKeys : {}, classic)
})
const visibleSkills = computed(() => {
  const { skills, otherSkills } = numbers.value
  return allSkills.value || !skills.length ? [...skills, ...otherSkills] : skills
})

const selectedCheck = ref<SheetNumber | null>(null)
function showNumberSource(number: SheetNumber): void {
  if (number.bonus != null) {
    selectedCheck.value = number
    return
  }
  const key = `数值来源 · ${number.key}`
  openKeyword(key, {
    key,
    title: number.label,
    summary: `数值 ${number.display}`,
    content: number.sources.join('\n'),
  })
}

const FEATURE_LABELS: Record<string, string> = {
  fightingStyle: '战斗风格',
  circleLand: '结社地形',
  additionalFightingStyle: '额外战斗风格',
  favoredEnemy6: '宿敌（6 级）',
  favoredEnemy14: '宿敌（14 级）',
  naturalExplorer6: '自然探索者（6 级）',
  naturalExplorer10: '自然探索者（10 级）',
  favoredEnemy: '宿敌',
  naturalExplorer: '自然探索者',
}

/** 法术：按环阶分组，每个法术单独一行（左对齐） */
const ritualOnly = ref(false)
const ritualCount = computed(() => card.value?.systemCode === 'dnd5r'
  ? new Set(card.value.sheet.spells?.filter((s) => isRitual(s.name)).map((s) => s.name)).size : 0)
const spellGroups = computed(() => {
  const spells = card.value?.sheet.spells ?? []
  const visible = ritualCount.value && ritualOnly.value ? spells.filter(s => isRitual(s.name)) : spells
  return groupSpells(visible, preparesFromList.value ? oathDisplayName : undefined).map(({ level, spells }) => ({ label: spellLevelLabel(level), spells }))
})

const savedFeats = computed(() => readFeats(card.value?.sheet.featureChoices))
const featEntries = computed(() => savedFeats.value.map(selection => ({
  title: featTitle(selection),
  description: feats.find(feat => feat.id === selection.id)?.description,
})))

// 5R 法术、技能和阵营有单独的卡面区域，升级或重新准备后不展示一级草稿的旧快照。
const separateEntries = new Set(['职业戏法','准备一环法术','法术书','已准备','职业技能','阵营'])
function featureOwners(key: string) {
  const detail = card.value
  if (detail?.systemCode !== 'dnd5r') return []
  if (key === '物种特性') return [detail.raceName || '']
  if (key !== '职业特性' && !key.startsWith('获得特性')) return []
  const job = key.match(/· (.+) \d+级$/)?.[1] || detail.className
  const track = tracks(detail).find((t) => t.name === job)
  return track ? [track.name, track.sub] : []
}
const growth = computed(() => card.value?.systemCode === 'dnd5r' ? advancement(card.value) : null)
const featureEntries = computed(() =>
  Object.entries(card.value?.sheet.featureChoices ?? {}).filter(([key, value]) =>
    !key.startsWith('feat:') && !key.startsWith('pool:') && !key.startsWith('5r:') && key !== '职业等级' &&
    (!growth.value || (!separateEntries.has(key) && !growth.value.grouped.has(key))) && value?.trim()
  ).map(([key, value]) => ({
    label: FEATURE_LABELS[key] ?? careerChoiceLabel(key) ?? key,
    owners: featureOwners(key),
    value: splitCareerPicks(value).join('、'),
  })),
)

const proficiencyEntries = computed(() => {
  const proficiencies = card.value?.sheet.proficiencies
  if (!proficiencies) {
    return []
  }

  return [
    { label: '护甲', value: proficiencies.armor },
    { label: '武器', value: proficiencies.weapons },
    { label: '工具', value: proficiencies.tools },
  ].filter((entry) => entry.value.length > 0)
})

const hasDescription = computed(() => {
  const sheet = card.value?.sheet
  if (!sheet) {
    return false
  }

  return Boolean(
    sheet.backgroundName ||
      sheet.backgroundFeatureName ||
      card.value?.age != null ||
      sheet.gender ||
      sheet.height ||
      sheet.weight ||
      sheet.appearance ||
      sheet.personality?.trait ||
      sheet.personality?.ideal ||
      sheet.personality?.bond ||
      sheet.personality?.flaw,
  )
})

/** 「系统 · 职业 · 子职 · 种族 · 亚种 · 阵营 · 职业 · 年龄」一行，交给关键词组件统一渲染。 */
function metaText(detail: CharacterDetail): string {
  const parts = [detail.systemName, ...(detail.systemCode==='dnd5r'?[describe(detail)]:[detail.className,detail.subclassName]), detail.raceName, detail.subraceName, detail.alignmentName, detail.occupation]
    .filter((part): part is string => Boolean(part && part.trim()))
  const text = parts.join(' · ')
  return detail.age != null ? `${text} · ${detail.age} 岁` : text
}

const loadError = ref('')
const shortcuts = computed(() => {
  const c = card.value
  if (!c) return []
  if (c.systemCode === 'coc7') return [
    { id: 'investigator-combat', label: '战斗检定' },
    { id: 'investigator-stats', label: '属性检定' }, { id: 'investigator-skills', label: '技能与成长' },
    { id: 'investigator-assets', label: '资产' },
  ]
  return [
    { id: c.systemCode === 'dnd5r' && canTrack.value ? 'gear' : 'equipment', label: '装备与攻击' },
    ...(numbers.value.attributes.length ? [{ id: 'attributes', label: '数值检定' }] : []),
    ...(resources.value.length ? [{ id: 'resources', label: shared.value ? '资源' : '资源管理' }] : []),
    ...(c.sheet.spells?.length || preparesFromList.value || c.className === '法师' ? [{ id: 'spells', label: '法术列表' }] : []),
    ...(featureEntries.value.length ? [{ id: 'features', label: '特性记录' }] : []),
  ]
})
function jump(id: string) {
  uni.pageScrollTo({ selector: '#' + id, offsetTop: -88, duration: 240 })
}
async function load(): Promise<void> {
  loadError.value = ''
  if (!cardId.value) {
    loadError.value = '链接中缺少角色卡编号'
    return
  }

  try {
    const detail = await request<CharacterDetail>({
      url: '/api/characters/' + (shared.value ? 'shared/' : '') + encodeURIComponent(cardId.value),
      auth: !shared.value,
      silent: shared.value,
    })
    editing.value = false
    card.value = detail
    actionSpells.value = []
    if (detail.systemCode === 'dnd5e') {
      void loadActionSpells(detail)
      if (detail.sheet.equipment.length) void loadEquipmentCatalog()
    }
  } catch (error) {
    card.value = null
    loadError.value = (error as { status?: number }).status === 404
      ? (shared.value ? '分享已取消或链接无效' : '找不到这张角色卡') : '角色卡读取失败，请重试。'
  }
}

function updateBook(updated: CharacterDetail): void {
  card.value = updated
  void loadActionSpells(updated)
}

async function loadActionSpells(detail: CharacterDetail): Promise<void> {
  const names = actionSpellNames(detail)
  if (!names.length) return

  // 法术书可以远超升级所得的法术数，避免按名称构造过长的 URL。
  const queries: string[] = []
  if (detail.className === '法师') queries.push('classId=wizard')
  const extras = detail.className === '法师'
    ? (detail.sheet.spells ?? []).filter(s => s.note && !isBookSpell(s)).map(s => catalogSpellName(s.name)) : names
  for (let i = 0; i < extras.length; i += 30) {
    queries.push(extras.slice(i, i + 30).map(name => 'name=' + encodeURIComponent(name)).join('&'))
  }
  const spells = (await Promise.all(queries.map(query => request<SpellOption[]>({
    url: '/api/generator/spells?systemCode=dnd5e&' + query, auth: false, silent: true,
  }).catch(() => [])))).flat()
  if (card.value?.id === detail.id && card.value.updatedAt === detail.updatedAt) {
    actionSpells.value = spells
  }
}

function goUpgrade(): void {
  if (!card.value) {
    return
  }

  // 升级直接走车卡流程：同一套步骤与排版，数据从原卡填进草稿
  uni.navigateTo({ url: `/pages/create/create?upgrade=${card.value.id}` })
}

function remove(): void {
  if (!card.value) {
    return
  }

  const target = card.value.id
  uni.showModal({
    title: '删除角色卡',
    content: '删除后不可恢复，确定吗？',
    confirmColor: '#b4473c',
    success: async (result) => {
      if (!result.confirm) {
        return
      }

      try {
        await request<void>({ url: `/api/characters/${target}`, method: 'DELETE' })
        uni.switchTab({ url: '/pages/index/index' })
      } catch {
        // ignore
      }
    },
  })
}

onLoad((options) => {
  shared.value = options?.share != null
  cardId.value = options?.share ?? options?.id ?? ''
  void load()
})

// 从升级页返回时重新拉一次，保证等级 / 卡面是新的
onShow(() => {
  if (card.value) {
    void load()
  }
})
</script>

<style lang="scss" scoped>
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.name {
  font-size: 48rpx;
  font-weight: 600;
}

.meta {
  margin-top: 8rpx;
  font-size: 24rpx;
}

.summary {
  margin: 12rpx 0 24rpx;
  font-size: 26rpx;
  color: #4a4238;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.action {
  padding: 14rpx 28rpx;
  border-radius: 999rpx;
  border: 2rpx solid $trpg-accent;
  color: $trpg-accent;
  font-size: 24rpx;
  background: #fffdf8;
}

.action:active {
  background: $trpg-accent;
  color: #fffaf0;
}

.action-primary {
  background: $trpg-accent;
  color: #fffaf0;
}

.action-primary:active {
  opacity: 0.85;
}

.action-danger {
  margin-left: auto;
  border-color: #c9a49d;
  color: #b4473c;
}

.section {
  background: #fffdf8;
  border: 2rpx solid $trpg-line;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
}
.check-help { font-size: 24rpx; line-height: 1.55; margin-bottom: 14rpx; }
.skill-heading { display: flex; justify-content: space-between; align-items: center; }
.skill-heading .spell-button { font-size: 14px; }

@media (min-width: 960px) {
  .combat-layout { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: start; gap: 18px; }
}
.section-title {
  font-size: 30rpx;
  font-weight: 600;
  margin-bottom: 16rpx;
}

.section-subtitle {
  margin: 16rpx 0 6rpx;
  padding-top: 16rpx;
  border-top: 1px solid $trpg-line;
  font-weight: 600;
}

.item-list { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 6px 8px; }
.item-quantity {
  max-width: 100%;
  padding: 4px 8px;
  border: 1px solid $trpg-line;
  border-radius: 7px;
  background: #f9f5ec;
  font-size: 16px;
  font-weight: 600;
}

.spell-group {
  margin-top: 12rpx;
}

.spell-group:first-child {
  margin-top: 4rpx;
}

.spell-level {
  font-size: 20rpx;
  letter-spacing: 2rpx;
}

/* 同一环阶的法术一行放多个，靠 gap 留空隙，换行后仍然左对齐 */
.spell-items {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 24rpx;
  margin-top: 6rpx;
}

.spell-item {
  font-size: 24rpx;
  line-height: 1.7;
}

.cast-link { display:inline-block; color:#824522; background:#f2e7d6; border-radius:8px; margin:2px 6px; font-size:13px; line-height:1.45; padding:5px 9px; vertical-align:middle; }
.cast-link::after { border:0; }
.ledger-mask { position:fixed; inset:0; z-index:950; background:#23180c88; display:flex; align-items:center; justify-content:center; padding:18px; }
.ledger-modal { background:#fffcf6; padding:18px; border-radius:16px; width:100%; max-width:440px; max-height:78vh; overflow-y:auto; }
.ledger-title { display:flex; align-items:center; justify-content:space-between; font-weight:600; }
.spell-button {
  display: inline-block;
  margin: 0;
  padding: 0;
  border: 0;
  color: $trpg-accent-deep;
  background: transparent;
  font-size: inherit;
  font-weight: 600;
  line-height: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.spell-button::after { border: 0; }
.preparation {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 12rpx;
  margin-top: 12rpx;
  > view { grid-column: 1 / -1; }
}
.catalog-ranks {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8rpx;
  margin: 18rpx 0;
}
.rank-button {
  width: 100%;
  padding: 0;
  font-size: 24rpx;
  color: $trpg-accent-deep;
  background: #f5eee4;
}
.rank-button.active { color: white; background: $trpg-accent-deep; }

.ritual-info {
  margin: 12px 0;
  line-height: 1.6;
  font-size: 13px;
}
.ritual-badge {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 6px;
  background: #f4eadb;
  color: #793e1d;
  font-size: 12px;
}
.spell-note {
  font-size: 20rpx;
}

.card-action-group {
  padding: 12rpx 0;
}

.card-action-group + .card-action-group {
  border-top: 1px solid $trpg-line;
}

.card-action-label {
  margin-bottom: 8rpx;
  color: $trpg-muted;
  font-size: 22rpx;
}

.card-action-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 16rpx;
}

.card-action-button {
  margin: 0;
  padding: 2rpx 14rpx;
  border: 1px solid $trpg-line;
  border-radius: 999rpx;
  background: transparent;
  color: $trpg-accent-deep;
  font-size: 23rpx;
  line-height: 1.65;
  cursor: pointer;
}

.card-action-button::after {
  border: 0;
}

.card-action-button:hover {
  border-color: $trpg-accent;
}

.growth-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 255px), 1fr));
  gap: 14rpx;
}
.growth-entry {
  background: #f8f0e3;
  padding: 18rpx 22rpx;
  border-radius: 14rpx;
  line-height: 1.65;
  font-size: 26rpx;
}
.growth-entry > .rule-copy { font-size: 30rpx; font-weight: 700; }
.detail-row {
  display: grid;
  grid-template-columns: minmax(86px, 27%) minmax(0, 1fr);
  overflow-wrap: anywhere;
  gap: 16rpx;
  padding: 12rpx 0;
  border-bottom: 2rpx solid $trpg-line;
  font-size: 24rpx;
}
.detail-row > :only-child { grid-column: 1 / -1; }

.detail-row:last-child {
  border-bottom: none;
}

.log {
  padding: 16rpx 0;
  border-bottom: 2rpx solid $trpg-line;
}

.log:last-child {
  border-bottom: none;
}

.log-head {
  display: flex;
  justify-content: space-between;
  font-size: 24rpx;
}

.log-action {
  color: $trpg-accent-deep;
}

.log-time {
  font-size: 22rpx;
}

.log-note {
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #4a4238;
}

@media (min-width: 900px) {
  .page {
    max-width: 1100px;
  }

  .head {
    margin-bottom: 12px;
  }

  .name {
    font-size: 34px;
  }

  .meta {
    font-size: 13px;
    margin-top: 6px;
  }

  .summary {
    font-size: 14px;
    margin: 10px 0 20px;
  }

  .actions {
    gap: 12px;
    margin-bottom: 28px;
  }

  .action {
    font-size: 13px;
    padding: 8px 18px;
    border-width: 1px;
    cursor: pointer;
  }

  .section {
    border-width: 1px;
    border-radius: 14px;
    padding: 24px;
    margin-bottom: 20px;
  }

  .section-title {
    font-size: 17px;
    margin-bottom: 14px;
  }

  .card-action-label {
    font-size: 13px;
  }

  .card-action-button {
    padding: 3px 10px;
    font-size: 13px;
  }

  .detail-row {
    padding: 8px 0;
    border-bottom-width: 1px;
    font-size: 13px;
  }

  .spell-level {
    font-size: 12px;
    letter-spacing: 1px;
  }

  .spell-items {
    gap: 6px 20px;
    margin-top: 4px;
  }

  .spell-item {
    font-size: 13px;
  }

  .spell-note {
    font-size: 12px;
  }

  .log {
    padding: 12px 0;
    border-bottom-width: 1px;
  }

  .log-head {
    font-size: 13px;
  }

  .log-time {
    font-size: 12px;
  }

  .log-note {
    font-size: 13px;
  }
}
</style>
