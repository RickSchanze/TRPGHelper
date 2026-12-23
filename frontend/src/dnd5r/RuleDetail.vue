<template>
  <view class="rule-detail">
    <view v-for="(block, i) in blocks" :key="i" :class="'rd-' + block.type">
      <template v-if="block.type === 'facts'">
        <view v-for="(field, j) in block.rows" :key="j" class="rd-field">
          <view class="rd-label">
            <RuleText v-if="field.label === '生命骰'" kind="规则" :text="field.label" />
            <text v-else>{{ field.label }}</text>
          </view>
          <view class="rd-value"><RuleText :text="field.value" :skip="title" /></view>
        </view>
      </template>
      <scroll-view v-else-if="block.type === 'table'" scroll-x class="rd-scroll">
        <view class="rd-grid" :style="{ minWidth: Math.max(0, block.rows[0].length - 1) * 54 + 60 + 'px' }">
          <view v-for="(row, j) in block.rows" :key="j" class="rd-row">
            <view v-for="(cell, k) in row" :key="k" class="rd-cell">
              <RuleText :text="cell" :skip="title" />
            </view>
          </view>
        </view>
      </scroll-view>
      <text v-else-if="block.type === 'note'">{{ block.text }}</text>
      <text v-else-if="block.type === 'heading' && !hasFeature(block.text)">{{ block.text }}</text>
      <RuleText v-else :text="block.text" :skip="title" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import RuleText from './RuleText.vue'
import { detailLayout } from './detailLayout'
import { guide } from './guide'
const props = defineProps<{ content: string; title: string; ruleKey: string }>()
const blocks = computed(() => detailLayout(props.content, props.ruleKey))
function hasFeature(name: string) {
  return guide(name, '特性/' + props.title) || guide(name, '物种特性/' + props.title)
}
</script>

<style scoped>
.rule-detail {
  color: #40372f;
  font-size: 15px;
  line-height: 1.8;
  overflow-wrap: anywhere;
  text-align: left;
}
.rd-facts, .rd-table {
  margin: 14px 0;
  border: 1px solid #e7d9c4;
  border-radius: 10px;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.6;
}
.rd-field {
  display: flex;
  align-items: baseline;
  padding: 7px 12px;
  background: #faf5eb;
}
.rd-field + .rd-field { border-top: 1px solid #ede3d2; }
.rd-label {
  flex: 0 0 5em;
  font-size: 13px;
  font-weight: 600;
  color: #79562f;
}
.rd-value { flex: 1; min-width: 0; }
.rule-detail :deep(.rule-link) {
  color: #82451e;
  text-decoration-color: #be9778;
  text-underline-offset: 3px;
}
.rd-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 19px 0 5px;
  color: #633b21;
  font-weight: 650;
  font-size: 16px;
  line-height: 1.5;
}
.rd-heading::before {
  content: '';
  flex: none;
  width: 3px;
  height: 1em;
  border-radius: 2px;
  background: #b27a40;
}
.rd-paragraph + .rd-paragraph, .rd-bullet + .rd-paragraph { margin-top: 9px; }
.rd-bullet { position: relative; padding-left: 16px; margin-top: 5px; }
.rd-bullet::before { content: '•'; position: absolute; left: 1px; color: #a46a32; }
.rd-note {
  margin-top: 18px;
  padding-top: 10px;
  border-top: 1px solid #e9dfce;
  color: #81715f;
  font-size: 12px;
}
.rd-scroll { width: 100%; }
.rd-grid { display: table; width: 100%; border-collapse: collapse; font-size: 13px; }
.rd-row { display: table-row; }
.rd-row:nth-child(odd) { background: #faf5eb; }
.rd-row:first-child { background: #efe3ce; color: #654522; font-weight: 600; }
.rd-cell { display: table-cell; padding: 7px 8px; vertical-align: top; }
.rd-cell + .rd-cell { border-left: 1px solid #e9dfce; }
.rd-cell:first-child { min-width: 3em; }
.rule-detail > :first-child { margin-top: 0; }
.rule-detail > :last-child { margin-bottom: 0; }
</style>
