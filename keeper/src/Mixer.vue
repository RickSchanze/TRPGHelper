<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDesk } from './store'
import { sound } from './model'
import { play, cue, stop, silence, mute, tracks, muted, problem } from './audio'
import { Volume2, VolumeX, Square, Pause, Play, Repeat2, Music2 } from 'lucide-vue-next'
const d = useDesk(),
  show = ref(false)
const list = computed(() => d.current.library.filter((a) => sound(a.kind) && a.media))
const effects = computed(() => list.value.filter((a) => a.kind === '音效'))
function shortcut(e: KeyboardEvent) {
  if (e.altKey && /^[1-9]$/.test(e.key) && effects.value[+e.key - 1]) {
    e.preventDefault()
    play(effects.value[+e.key - 1])
  }
}
function sceneMusic() {
  if (d.active)
    cue(
      d.node.assets.map((x) => d.lookup(x.id)),
      d.node.fade,
    )
}
onMounted(() => {
  window.addEventListener('keydown', shortcut)
  sceneMusic()
})
watch(() => d.active?.current, sceneMusic)
onUnmounted(() => {
  window.removeEventListener('keydown', shortcut)
  silence()
})
</script>
<template>
  <footer class="row">
    <div v-if="show" class="playlist scroll stack">
      <div class="row">
        <h3 class="grow">播放列表</h3>
        <button @click="show = false">收起</button>
      </div>
      <button v-for="a in list" class="line" @click="play(a, d.node.fade)">
        <Play />{{ a.kind }} · {{ a.name }}
        <small v-if="a.kind === '音效' && effects.indexOf(a) < 9">Alt + {{ effects.indexOf(a) + 1 }}</small>
      </button>
      <button
        v-if="!d.active"
        @click="
          d.library('音乐');
          show = false
        "
      >
        打开音乐库
      </button>
      <p v-else-if="!list.length">本次存档没有音频</p>
    </div>
    <button @click="show = !show"><Music2 />播放列表</button>
    <button v-if="d.active" @click="sceneMusic">场景音乐</button>
    <small v-if="problem" @click="problem = ''">{{ problem }}</small>
    <small v-else-if="!tracks.length">暂无播放　 ·　 音效快捷键 Alt + 1–9</small>
    <div class="row grow channels">
      <div class="row track" v-for="t in tracks" :key="t.id">
        <span class="truncate">{{ t.name }}</span>
        <button class="ghost" @click="t.playing ? t.audio.pause() : t.audio.play()">
          <Pause v-if="t.playing" /><Play v-else />
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step=".01"
          v-model.number="t.volume"
          @input="t.audio.volume = +($event.target as HTMLInputElement).value"
        />
        <button class="ghost" title="循环" :class="{ on: t.loop }" @click="t.audio.loop = t.loop = !t.loop">
          <Repeat2 />
        </button>
        <button class="ghost" title="停止" @click="stop(t)"><Square /></button>
      </div>
    </div>
    <button @click="mute" title="静音"><VolumeX v-if="muted" /><Volume2 v-else /></button>
    <button @click="silence">全部停止</button>
  </footer>
</template>
