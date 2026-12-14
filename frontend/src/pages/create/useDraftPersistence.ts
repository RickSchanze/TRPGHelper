import { ref, watch, type Ref } from 'vue'
import { onHide, onUnload } from '@dcloudio/uni-app'
import { clearDraft, draftKey, saveDraft, type CreateDraft } from '../../stores/createDraft'

export function useDraftPersistence(draft: Ref<CreateDraft>, enabled: () => boolean) {
  const storageKey = draftKey()
  const saveFailed = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let closed = false

  function persistDraft() {
    clearTimeout(timer)
    if (closed || !enabled() || storageKey !== draftKey()) return
    saveFailed.value = !saveDraft(draft.value)
  }

  function completeDraft() {
    closed = true
    clearTimeout(timer)
    if (storageKey === draftKey()) clearDraft()
  }

  watch(draft, () => {
    if (!enabled() || closed) return
    clearTimeout(timer)
    timer = setTimeout(persistDraft, 200)
  }, { deep: true })

  onHide(persistDraft)
  // #ifdef H5
  window.addEventListener('pagehide', persistDraft)
  // #endif
  onUnload(() => {
    persistDraft()
    closed = true
    // #ifdef H5
    window.removeEventListener('pagehide', persistDraft)
    // #endif
  })
  return { persistDraft, completeDraft, saveFailed }
}
