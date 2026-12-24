<template>
  <text class="keyword-text">
    <template v-for="(segment, index) in segments" :key="index">
      <text v-if="!segment.keyword">{{ segment.text }}</text>
      <text
        v-else-if="hasKeyword(segment.text)"
        class="keyword"
        @tap="onKeywordTap(segment.text, $event)"
      >{{ segment.text }}</text>
      <text v-else-if="keywordState.ready">{{ '[' + segment.text + ']' }}</text>
      <text v-else>{{ segment.text }}</text>
    </template>
  </text>
</template>

<script lang="ts">
import { computed as cached } from 'vue'
import { classicNames } from '../../stores/keywords'
import type { KeywordSegment } from '../../utils/keywords'
const prefixes = cached(()=>{
  const byInitial=new Map<string,string[]>()
  for(const key of classicNames().sort((a,b)=>b.length-a.length)){
    if(key.length<2 || ['使用','攻击','动作','自然','历史','一环','普通','材料','特殊','有利','力量','金币','防御'].includes(key))continue
    if(!byInitial.has(key[0]))byInitial.set(key[0],[])
    byInitial.get(key[0])!.push(key)
  }
  return byInitial
})
function linkProse(text:string,skip?:string){
  const result:KeywordSegment[]=[]
  let start=0
  for(let i=0;i<text.length;) {
    const term=prefixes.value.get(text[i])?.find(k=>text.startsWith(k,i))
    if(!term){i++;continue}
    if(i>start)result.push({text:text.slice(start,i),keyword:false})
    result.push({text:term,keyword:term!==skip})
    i+=term.length
    start=i
  }
  if(start<text.length)result.push({text:text.slice(start),keyword:false})
  return result
}
</script>
<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { splitKeywords } from '../../utils/keywords'
import { ensureKeywords, findKeyword, keywordState, openKeyword } from '../../stores/keywords'

const props = defineProps<{
  text?: string | null
  /** true 时点词条不再把点击冒泡给外层（例如卡片本身也是可点的） */
  stop?: boolean
  auto?: boolean
  skip?: string
}>()

const segments = computed(() => {
  const parts=splitKeywords(props.text)
  if(!props.auto)return parts
  return parts.flatMap(p=>p.keyword?[{...p,keyword:p.text!==props.skip}]:linkProse(p.text,props.skip))
})

onMounted(() => {
  void ensureKeywords()
})

/** 只有词条库里存在的关键词才加下划线、可点击；没有的原样显示 [关键词]。 */
function hasKeyword(key: string): boolean {
  return Boolean(findKeyword(key))
}

function onKeywordTap(key: string, event?: { stopPropagation?: () => void }): void {
  if (!findKeyword(key)) {
    return
  }

  if (props.stop) {
    event?.stopPropagation?.()
  }

  openKeyword(key)
}
</script>

<style lang="scss" scoped>
.keyword {
  font-style: italic;
  font-weight: 700;
  text-decoration: underline;
}

.keyword:active {
  opacity: 0.6;
}
</style>
