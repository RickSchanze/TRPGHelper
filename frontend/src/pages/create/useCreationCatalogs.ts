import { computed, shallowRef, ref, watch, type Ref } from 'vue'
import { request } from '../../api/http'
import type {
  AlignmentOption, BackgroundDetail, ClassOption, CreationFlow, EquipmentResponse,
  FeatureOption, LanguageOption, RaceOption, SkillOption, SubclassOption, SubraceOption,
} from '../../api/types'
import type { CreateDraft } from '../../stores/createDraft'

// 一次车卡只缓存当前规则书、职业、种族的内容。空列表也算加载成功。
// 切换条件时立刻丢弃旧状态，即使切回同一个职业，旧请求也无权更新新面板。
export function useCatalog<T>(url: () => string, empty: T) {
  const data = shallowRef<T>(empty)
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref(false)
  let pending: Promise<void> | undefined

  watch(url, () => {
    pending = undefined
    data.value = empty
    loading.value = loaded.value = error.value = false
  }, { flush: 'sync' })

  function load(): Promise<void> {
    if (pending) return pending
    const path = url()
    if (!path || loaded.value) return Promise.resolve()
    loading.value = true
    error.value = false
    const task = request<T>({ url: path, auth: false, silent: true })
      .then(result => {
        if (pending !== task) return
        data.value = result
        loaded.value = true
      })
      .catch(() => {
        if (pending === task) error.value = true
      })
      .finally(() => {
        if (pending === task) {
          loading.value = false
          pending = undefined
        }
      })
    pending = task
    return task
  }

  return { data, loading, loaded, error, load }
}

export function useCreationCatalogs(draft: Ref<CreateDraft>) {
  const system = () => encodeURIComponent(draft.value.systemCode || 'dnd5e')
  const list = (name: string) => '/api/generator/' + name + '?systemCode=' + system()
  const byClass = (name: string) => draft.value.classCode
    ? list(name) + '&classId=' + encodeURIComponent(draft.value.classCode) : ''
  const flow = useCatalog<CreationFlow>(() => '/api/creation-flow?systemCode=' + system(), { steps: [] })
  const classes = useCatalog<ClassOption[]>(() => list('classes'), [])
  const races = useCatalog<RaceOption[]>(() => list('races'), [])
  const alignments = useCatalog<AlignmentOption[]>(() => list('alignments'), [])
  const subclasses = useCatalog<SubclassOption[]>(() => byClass('subclasses'), [])
  const subraces = useCatalog<SubraceOption[]>(() => draft.value.raceCode
    ? list('subraces') + '&raceId=' + encodeURIComponent(draft.value.raceCode) : '', [])
  const skills = useCatalog<SkillOption[]>(() => list('skills'), [])
  const languages = useCatalog<LanguageOption[]>(() => list('languages'), [])
  const backgrounds = useCatalog<BackgroundDetail[]>(() => list('backgrounds'), [])
  const features = useCatalog<FeatureOption[]>(() => byClass('class-options'), [])
  const equipment = useCatalog<EquipmentResponse | null>(() => byClass('equipment'), null)

  const backgroundError = computed(() => skills.error.value || languages.error.value || backgrounds.error.value)
  const backgroundReady = computed(() => skills.loaded.value && languages.loaded.value && backgrounds.loaded.value)
  async function ensureBackgroundData() {
    await Promise.all([races.load(), skills.load(), languages.load(), backgrounds.load()])
  }

  return {
    flow, classes, races, alignments, subclasses, subraces, skills, languages, backgrounds, features, equipment,
    steps: computed(() => flow.data.value.steps ?? []),
    backgroundError, backgroundReady, ensureBackgroundData,
  }
}
