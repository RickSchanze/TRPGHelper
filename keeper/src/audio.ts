import { reactive, ref } from 'vue'
import { source } from './storage'
import { sound, type Asset, type Kind } from './model'
type Track = {
  id: string
  name: string
  audio: HTMLAudioElement
  volume: number
  playing: boolean
  loop: boolean
  kind: Kind
}
export const tracks = reactive<Track[]>([])
export const muted = ref(false)
export const problem = ref('')
const tickets = new Map<string, number>()
const all = new Set<HTMLAudioElement>()
function fade(t: Track, seconds: number, out: boolean) {
  const start = performance.now(),
    volume = t.audio.volume
  function frame() {
    if (!all.has(t.audio)) return
    const n = seconds <= 0 ? 1 : Math.min(1, (performance.now() - start) / (1000 * seconds))
    t.audio.volume = out ? volume * (1 - n) : t.volume * n
    if (n < 1) requestAnimationFrame(frame)
    else if (out) {
      t.audio.pause()
      all.delete(t.audio)
    }
  }
  frame()
}
export function stop(t: Track, seconds = 0) {
  const i = tracks.indexOf(t)
  if (i >= 0) tracks.splice(i, 1)
  fade(t, seconds, true)
}
export function silence() {
  tickets.clear()
  all.forEach((a) => a.pause())
  all.clear()
  tracks.splice(0)
}
export function mute() {
  muted.value = !muted.value
  all.forEach((a) => (a.muted = muted.value))
}
let order = 0
export async function play(a: Asset, seconds = 0) {
  if (!a.media || !sound(a.kind)) return
  problem.value = ''
  const key = a.kind === '音效' ? a.id : a.kind
  const ticket = ++order
  tickets.set(key, ticket)
  try {
    const url = await source(a.media)
    if (tickets.get(key) !== ticket) return
    const audio = new Audio(url)
    audio.loop = a.loop
    audio.volume = seconds ? 0 : a.volume
    audio.muted = muted.value
    const t = reactive({
      id: a.id,
      name: a.name,
      kind: a.kind,
      audio,
      volume: a.volume,
      playing: true,
      loop: a.loop,
    })
    all.add(audio)
    audio.onended = () => stop(t)
    audio.onpause = () => (t.playing = false)
    audio.onplay = () => (t.playing = true)
    try {
      await audio.play()
    } catch (e) {
      all.delete(audio)
      throw e
    }
    if (tickets.get(key) !== ticket) {
      audio.pause()
      all.delete(audio)
      return
    }
    for (const prev of [...tracks])
      if (prev.kind === a.kind && (a.kind !== '音效' || prev.id === a.id)) stop(prev, seconds)
    tracks.push(t)
    fade(t, seconds, false)
  } catch {
    problem.value = '无法播放「' + a.name + '」，请手动重试或更换格式'
  }
}
export function cue(assets: Asset[], seconds: number) {
  for (const kind of ['音乐', '环境音']) {
    const a = assets.find((x) => x.kind === kind)
    const old = tracks.find((t) => t.kind === kind)
    if (!a) {
      tickets.delete(kind)
      if (old) stop(old, seconds)
    } else if (old?.id !== a.id) void play(a, seconds)
  }
  for (const a of assets) if (a.kind === '音效') void play(a)
}
