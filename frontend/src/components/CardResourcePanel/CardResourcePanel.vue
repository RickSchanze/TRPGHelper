<template>
  <view>
    <view v-if="!readOnly" class="resource-hint">点资源填写当前值</view>
    <view class="resource-list">
      <button v-for="resource in resources" :key="resource.key" :disabled="readOnly && !resource.sources?.length" class="resource-button" @tap="edit(resource)">
        <QuantityLabel :label="resource.label" :quantity="quantity(resource)" :unit="resource.unit" />
      </button>
    </view>

    <view v-if="motion.shown && selected" class="cast-mask popup-mask" :class="{ 'popup-leaving': motion.leaving }" @tap="close">
      <view class="cast-panel popup-panel" role="dialog" aria-modal="true" :aria-label="selected.label" @tap.stop>
        <view class="cast-heading">
          <view>
            <view class="cast-title">{{ selected.label }}</view>
            <view class="cast-meta">满状态 {{ selected.maximum ?? '不限' }}{{ selected.unit ? ' ' + selected.unit : '' }}</view>
          </view>
          <button class="cast-close" aria-label="关闭资源编辑" :disabled="saving" @tap="close">×</button>
        </view>
        <view class="cast-body">
          <NumberSources v-if="selected.sources" :lines="selected.sources" />
          <view class="resource-description">{{ selected.description }}</view>
          <view class="cast-field">当前值</view>
          <view class="cast-roll-row">
            <input v-model="draft" class="cast-input" type="number" maxlength="10" :disabled="saving"
              aria-label="当前资源" placeholder="输入当前值" @confirm="saveDraft" />
            <button class="cast-roll" :disabled="saving || !valid" @tap="saveDraft">{{ saving ? '保存中…' : '保存' }}</button>
          </view>
          <button class="cast-pill" :disabled="saving" @tap="fill">{{ selected.maximum === null ? '恢复不限' : '填写满状态值' }}</button>
          <view v-if="overLimit" class="cast-error" role="alert">当前值不能超过 {{ selected.maximum }}</view>
          <view v-else-if="error" class="cast-error" role="alert">{{ error }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { request } from '../../api/http'
import type { CardResource } from '../../utils/cardResources'
import NumberSources from '../SheetNumbers/NumberSources.vue'
import { openKeyword } from '../../stores/keywords'
import { usePopupMotion } from '../../utils/popupMotion'
import QuantityLabel from '../QuantityLabel/QuantityLabel.vue'

interface SavedResources {
  resourceValues: Record<string, number>
  updatedAt: string
}

const props = defineProps<{ cardId: string; resources: CardResource[]; enforceMaximum?: boolean; readOnly?: boolean }>()
const emit = defineEmits<{ saved: [value: SavedResources] }>()
const selected = ref<CardResource>()
const open = ref(false)
const motion = usePopupMotion(() => open.value, () => { selected.value = undefined })
const draft = ref('')
const saving = ref(false)
const error = ref('')
const overLimit = computed(() => props.enforceMaximum && selected.value?.maximum != null && Number(draft.value) > selected.value.maximum)
const valid = computed(() => !overLimit.value && /^\d+$/.test(draft.value) && Number(draft.value) <= 2_147_483_647)

function quantity(resource: CardResource): string | number {
  if (resource.current === resource.maximum || resource.maximum === null) return resource.current ?? '不限'
  return `${resource.current}/${resource.maximum}`
}

function edit(resource: CardResource): void {
  if (props.readOnly) {
    const key = '数值来源 · ' + resource.key
    openKeyword(key, { key, title: resource.label, summary: '数值 ' + quantity(resource), content: resource.description }, resource.sources)
    return
  }
  selected.value = resource
  draft.value = resource.current === null ? '' : String(resource.current)
  error.value = ''
  open.value = true
}

function close(): void {
  if (!saving.value) open.value = false
}

function fill(): void {
  const maximum = selected.value?.maximum
  if (maximum === null) void save(null)
  else if (maximum !== undefined) draft.value = String(maximum)
}

function saveDraft(): void {
  if (valid.value) void save(Number(draft.value))
}

async function save(value: number | null): Promise<void> {
  if (!selected.value || saving.value || !open.value) return
  saving.value = true
  error.value = ''
  try {
    const saved = await request<SavedResources>({
      url: `/api/characters/${props.cardId}/resources`,
      method: 'PUT',
      data: { key: selected.value.key, value, reset: value === null },
      silent: true,
    })
    emit('saved', saved)
    open.value = false
  } catch {
    error.value = '保存失败，当前值还在输入框里。'
  } finally {
    saving.value = false
  }
}
</script>

<style lang="scss" scoped src="../combat-modal.scss"></style>
<style lang="scss" scoped>
.resource-hint { font-size: 12px; color: $trpg-muted; margin-bottom: 6px; }
.resource-list { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 6px 10px; }
.resource-button {
  max-width: 100%;
  margin: 0;
  padding: 4px 8px;
  min-height: 36px;
  border: 1px solid $trpg-line;
  border-radius: 7px;
  background: #f9f5ec;
  color: $trpg-ink;
  font-size: 16px;
  font-weight: 600;
  text-align: left;
  line-height: 1.5;
}
.resource-button::after { border: 0; }
.resource-description {
  margin-bottom: 14px;
  font-size: 15px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
</style>
