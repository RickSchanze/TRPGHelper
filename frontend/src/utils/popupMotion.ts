import { onScopeDispose, reactive, watch } from 'vue'

export function popupExitDelay(): number {
  // #ifdef H5
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 0
  }
  // #endif
  // The exit animation lasts 160 ms. Allow one frame for the class to be applied.
  return 180
}

export function usePopupMotion(isOpen: () => boolean, onClosed?: () => void) {
  const motion = reactive({ shown: isOpen(), leaving: false })
  let exitTimer: ReturnType<typeof setTimeout> | undefined

  watch(isOpen, (open) => {
    clearTimeout(exitTimer)
    if (open) {
      motion.shown = true
      motion.leaving = false
    } else if (motion.shown) {
      motion.leaving = true
      exitTimer = setTimeout(() => {
        motion.shown = false
        motion.leaving = false
        onClosed?.()
      }, popupExitDelay())
    }
  }, { flush: 'sync' })

  onScopeDispose(() => clearTimeout(exitTimer))
  return motion
}
