<script setup lang="ts">
import { computed, watch, nextTick } from 'vue'
import { VueFlow, Handle, Position, MarkerType, useVueFlow, type NodeDragEvent } from '@vue-flow/core'
import { Controls } from '@vue-flow/controls'
import { Background } from '@vue-flow/background'
import { useDesk } from './store'
import { branch } from './model'
import { GitFork, Paperclip, Maximize2 } from 'lucide-vue-next'
const d = useDesk()
const { setCenter, fitView } = useVueFlow()
const nodes = computed(() =>
  d.current.scenes.map((s, i) => ({
    id: s.id,
    position: { x: s.x, y: s.y },
    type: 'scene',
    data: { scene: s, index: i },
  })),
)
const edges = computed(() =>
  d.current.scenes.flatMap((s) =>
    s.routes.map((r) => {
      const target = d.current.scenes.find((x) => x.id === r.to)!
      const side = s.x < target.x ? 'left' : 'right'
      const back = target.y <= s.y
      return {
        id: r.id,
        source: s.id,
        target: r.to,
        label: (r.label.length > 13 ? r.label.slice(0, 12) + '…' : r.label) + (r.when.length ? ' ◇' : ''),
        labelBgStyle: { fill: '#172326' },
        labelStyle: { fill: '#d7c196', fontSize: 12 },
        markerEnd: MarkerType.ArrowClosed,
        type: back ? 'smoothstep' : 'default',
        sourceHandle: back ? side + '-out' : 'out',
        targetHandle: back ? side + '-in' : 'in',
        style: { stroke: s.id === d.node.id ? '#dcb877' : '#617b79', strokeWidth: 1.7 },
      }
    }),
  ),
)
function move(e: NodeDragEvent) {
  for (const n of e.nodes) {
    const s = d.current.scenes.find((s) => s.id === n.id)!
    s.x = Math.round(n.position.x)
    s.y = Math.round(n.position.y)
  }
}
function focusNode(duration = 0) {
  setCenter(d.node.x + 109, d.node.y + 54, { zoom: 1, duration })
}
let initialized = false
function initialize() {
  if (initialized || d.current.scenes.length > 8) focusNode()
  else fitView({ maxZoom: 1 })
  initialized = true
}
watch(
  () => d.locate,
  async () => {
    await nextTick()
    focusNode(260)
  },
)
function connect(from: string, to: string) {
  const s = d.current.scenes.find((s) => s.id === from)!
  s.routes.push(branch(to))
  d.select(s)
}
</script>
<template>
  <div class="canvas">
    <VueFlow
      :nodes="nodes"
      :edges="edges"
      :delete-key-code="null"
      :max-zoom="1.7"
      :min-zoom="0.03"
      @nodes-initialized="initialize"
      @node-click="d.select($event.node.data.scene)"
      @node-double-click="d.view = 'doc'"
      @node-drag-stop="move"
      @connect="connect($event.source, $event.target)"
      @edge-click="d.selected = $event.edge.source"
    >
      <Background pattern-color="#425353" :gap="20" />
      <Controls :show-interactive="false" />
      <template #node-scene="{ data }">
        <div
          class="scene"
          :class="{ active: d.node.id === data.scene.id, battle: data.scene.type === '战斗' }"
        >
          <Handle id="in" type="target" :position="Position.Top" />
          <template v-for="side in [Position.Left, Position.Right]">
            <Handle
              :id="side + '-in'"
              type="target"
              :position="side"
              :connectable="false"
              style="opacity: 0; top: 36%"
            />
            <Handle
              :id="side + '-out'"
              type="source"
              :position="side"
              :connectable="false"
              style="opacity: 0; top: 64%"
            />
          </template>
          <div class="row">
            <small class="grow truncate"
              >{{ data.scene.chapter }}　/　{{ String(data.index + 1).padStart(2, '0') }}</small
            ><span class="tag">{{ data.scene.type }}</span>
          </div>
          <h3 class="truncate">{{ data.scene.name || '未命名' }}</h3>
          <small class="row"
            ><GitFork />{{ data.scene.routes.length }} 分支　<Paperclip />{{
              data.scene.assets.length
            }}
            素材</small
          >
          <Handle id="out" type="source" :position="Position.Bottom" />
        </div>
      </template>
    </VueFlow>
    <div class="row floating">
      <button @click="d.append()">＋ 后续场景</button><button @click="d.append(false, false)">独立场景</button
      ><button title="显示全图" @click="fitView({ duration: 250 })"><Maximize2 /></button>
    </div>
    <small class="help">从下方圆点拖到目标上方连线　·　双击写正文</small>
  </div>
</template>
