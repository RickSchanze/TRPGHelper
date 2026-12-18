import { computed, watch, type Ref } from 'vue'
import type { CreationStep } from '../../api/types'
import type { CreateDraft } from '../../stores/createDraft'

interface WizardOptions {
  draft: Ref<CreateDraft>
  steps: Readonly<Ref<CreationStep[]>>
  ready: Ref<boolean>
  started: Ref<boolean>
  upgrade: Readonly<Ref<boolean>>
  busy: () => boolean
  isDone: (index: number) => boolean
  persist: () => void
  finish: () => Promise<void>
}

export function useWizardNavigation(options: WizardOptions) {
  const { draft, steps, ready, started, upgrade, busy, isDone, persist } = options
  const step = computed(() => draft.value.step)
  const currentStep = computed(() => steps.value[step.value - 1] ?? null)
  const completed = computed(() => steps.value.map((_, index) => isDone(index)))
  // COC7 的前两步可独立填写，分配技能才需要两步的结果。
  const independentPair = computed(() => draft.value.systemCode === 'coc7' && !upgrade.value)
  const firstMissing = computed(() => completed.value.indexOf(false))
  const reachable = computed(() => firstMissing.value < 0 ? steps.value.length - 1
    : Math.max(step.value - 1, firstMissing.value, independentPair.value ? 1 : 0))
  const canNext = computed(() => !busy() && !!completed.value[step.value - 1])
  const isLastStep = computed(() => steps.value.length > 0 && step.value === steps.value.length)

  // 配置或职业变动会改变可见步骤。优先按稳定 ID 定位，旧草稿再按类型、序号回退。
  function restoreStep(id?: string, kind?: string) {
    const byId = steps.value.findIndex(item => item.id === id)
    const index = byId >= 0 ? byId : steps.value.findIndex(item => item.kind === kind)
    draft.value.step = index >= 0 ? index + 1 : Math.min(step.value, Math.max(1, steps.value.length))
  }

  watch([currentStep, started, ready], ([item, inFlow, loaded]) => {
    if (!loaded || upgrade.value) return
    draft.value.atRulebook = !inFlow
    if (item) {
      draft.value.stepId = item.id
      draft.value.stepKind = item.kind
    }
  }, { flush: 'sync' })

  function moveTo(index: number) {
    draft.value.step = index + 1
    persist()
    uni.pageScrollTo({ scrollTop: 0, duration: 200 })
  }

  function jumpToStep(index: number) {
    if (busy() || !steps.value[index] || index === step.value - 1) return
    const missing = firstMissing.value
    if (index > reachable.value) {
      uni.showToast({ title: '请先完成「' + steps.value[missing].title + '」', icon: 'none' })
      if (missing < step.value - 1) moveTo(missing)
      return
    }
    moveTo(index)
  }

  function next() {
    if (!canNext.value) return
    if (independentPair.value && step.value <= 2) {
      if (!completed.value[0]) moveTo(0)
      else if (!completed.value[1]) moveTo(1)
      else moveTo(2)
    } else if (isLastStep.value) {
      if (firstMissing.value >= 0) jumpToStep(firstMissing.value)
      else void options.finish()
    } else jumpToStep(step.value)
  }

  function prev() {
    if (busy()) return
    if (step.value > 1) moveTo(step.value - 2)
    else if (upgrade.value) {
      if (getCurrentPages().length > 1) uni.navigateBack()
      else uni.switchTab({ url: '/pages/index/index' })
    } else {
      started.value = false
      moveTo(0)
    }
  }

  return { step, currentStep, completed, reachable, canNext, isLastStep, restoreStep, jumpToStep, next, prev }
}
