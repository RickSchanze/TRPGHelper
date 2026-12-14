<script setup lang="ts">
import { computed } from 'vue'
import { MarkerType, VueFlow, Position } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { useDesk } from './store'
const d = useDesk()
const people = computed(() => d.current.library.filter((x) => x.kind === 'NPC'))
const nodes = computed(() =>
  people.value.map((a, i) => {
    const radius = Math.max(190, people.value.length * 42)
    const angle = (i * Math.PI * 2) / people.value.length
    return {
      id: a.id,
      label: a.name,
      position: { x: radius * Math.cos(angle), y: radius * Math.sin(angle) },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    }
  }),
)
const edges = computed(() =>
  people.value.flatMap((a) =>
    a.links.map((link, i) => ({
      id: a.id + i,
      source: a.id,
      target: link.target,
      label: link.label,
      style: { stroke: '#c2a476' },
      markerEnd: MarkerType.ArrowClosed,
      labelStyle: { fill: '#e6c28b' },
      labelBgStyle: { fill: '#152022' },
    })),
  ),
)
</script>
<template>
  <div class="canvas">
    <VueFlow
      :nodes="nodes"
      :edges="edges"
      :delete-key-code="null"
      :nodes-connectable="false"
      fit-view-on-init
      @node-click="$emit('choose', $event.node.id)"
    >
      <Background pattern-color="#425353" /><Controls :show-interactive="false" />
    </VueFlow>
    <small class="help">点选人物查看卡片　·　拖动整理视图</small>
  </div>
</template>
<style scoped>
.canvas {
  height: 60vh;
}
.canvas :deep(.vue-flow__node-default) {
  border: 1px solid #617c77;
  background: #233638;
  color: #f7dfb4;
  font-size: 15px;
  border-radius: 8px;
}
</style>
