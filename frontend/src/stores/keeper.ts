import { computed, ref, watch } from 'vue'

export interface Participant {
  id: number
  name: string
  initiative: string
  hp: string
  san: string
}

interface Room {
  name: string
  round: number
  currentId: number | null
  nextId: number
  participants: Participant[]
  clues: { id: number; text: string; revealed: boolean }[]
  notes: string
  rolls: { detail: string; total: number; time: string }[]
}

function newRoom(name: string): Room {
  return { name, round: 1, currentId: null, nextId: 1, participants: [], clues: [], notes: '', rolls: [] }
}

export function useKeeper() {
  const owner = uni.getStorageSync('trpg_draft_owner') || 'guest'
  const key = 'trpg_keeper_1:' + owner
  const book = ref({ rooms: [newRoom('未命名团')], index: 0 })
  const message = ref('')
  try {
    const saved = uni.getStorageSync(key)
    if (saved) {
      const value = JSON.parse(saved)
      if (!Array.isArray(value.rooms) || !value.rooms[value.index]) throw new Error()
      book.value = value
    }
  } catch {
    message.value = '本机记录读取失败，已暂停保存。'
  }
  if (!message.value) {
    watch(book, () => {
      try {
        uni.setStorageSync(key, JSON.stringify(book.value))
        message.value = ''
      } catch {
        message.value = '保存失败，请检查本机存储空间。'
      }
    }, { deep: true })
  }

  const room = computed(() => book.value.rooms[book.value.index])
  const order = computed(() => [...room.value.participants].sort((a, b) =>
    Number(b.initiative || 0) - Number(a.initiative || 0) || a.id - b.id,
  ))

  function addRoom(name: string) {
    book.value.rooms.push(newRoom(name))
    book.value.index = book.value.rooms.length - 1
  }

  function nextTurn() {
    if (!order.value.length) return
    const index = order.value.findIndex(row => row.id === room.value.currentId)
    if (index === order.value.length - 1) room.value.round++
    room.value.currentId = order.value[(index + 1) % order.value.length].id
  }

  function removeParticipant(id: number) {
    const active = room.value
    if (active.currentId === id) {
      if (order.value.length === 1) active.currentId = null
      else nextTurn()
    }
    active.participants = active.participants.filter(row => row.id !== id)
    if (!active.participants.length) active.round = 1
  }

  return { book, room, order, owner, message, addRoom, nextTurn, removeParticipant }
}
