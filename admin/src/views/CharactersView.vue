<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http, errorMessage } from '../api/client'
import { feats } from '../../../frontend/src/utils/feats'

interface Row {
  id: string
  name: string
  accountName: string
  systemName: string
  className?: string
  occupation?: string
  level: number
}
interface Sheet {
  featureChoices: Record<string, string>
  skills: { name: string; value: number; note?: string }[]
  spells: { name: string; level: number; note?: string }[]
}
interface Detail {
  card: {
    systemCode: string
    updatedAt: string
    sheet: Sheet
    logs: { id: string; createdAt: string; note: string; actionLabel: string }[]
  }
  editableKeys: string[]
  magicKeys: string[]
  metamagic: string[]
}
const base = '/api/admin/characters'
const keyword = ref('')
const page = ref(1)
const total = ref(0)
const rows = ref<Row[]>([])
const busy = ref(false)
const visible = ref(false)
const tab = ref('choices')
const selected = ref<Row>()
const detail = ref<Detail>()
const draft = ref<Sheet>()
const canEdit = computed(() => ['dnd5e', 'dnd5r'].includes(detail.value?.card.systemCode ?? ''))
const otherKeys = computed(() => detail.value?.editableKeys.filter(k => !detail.value!.magicKeys.includes(k)) ?? [])
const separator = (key: string) => key.startsWith('metamagic:') ? '|' : '、'
function replaceMagic(key: string, index: number, name: string) {
  const choices = draft.value!.featureChoices
  const names = choices[key].split(separator(key))
  names[index] = name
  choices[key] = names.join(separator(key))
}
function featId(key: string) {
  try { return JSON.parse(draft.value!.featureChoices[key]).id } catch { return '' }
}
function changeFeat(key: string, id: string) {
  draft.value!.featureChoices[key] = JSON.stringify({ id, choices: {} })
}
const patch = computed(() => {
  const old = detail.value?.card.sheet
  const sheet = draft.value
  if (!old || !sheet) return {}
  const entries = Object.entries(sheet.featureChoices).filter(([k, v]) => old.featureChoices[k] !== v)
  return {
    ...(entries.length && { featureChoices: Object.fromEntries(entries) }),
    ...(JSON.stringify(old.skills) !== JSON.stringify(sheet.skills) && { skills: sheet.skills }),
    ...(JSON.stringify(old.spells) !== JSON.stringify(sheet.spells) && { spells: sheet.spells }),
  }
})
async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try { await action() } catch (e) { ElMessage.error(errorMessage(e)) }
  finally { busy.value = false }
}
function search(current = 1) {
  return run(async () => {
    const { data } = await http.get(base, { params: { page: current, keyword: keyword.value } })
    rows.value = data.items
    total.value = data.total
    page.value = current
  })
}
onMounted(() => search())
function openCard(row: Row) {
  run(async () => {
    const { data } = await http.get<Detail>(base + '/' + row.id)
    selected.value = row
    detail.value = data
    draft.value = structuredClone(data.card.sheet)
    tab.value = canEdit.value ? 'choices' : 'data'
    visible.value = true
  })
}
async function close() {
  if (busy.value) return
  if (Object.keys(patch.value).length &&
      !await ElMessageBox.confirm('放弃未保存的修改？').then(() => true, () => false)) return
  visible.value = false
}
async function save() {
  if (!await ElMessageBox.confirm('确认修改「' + selected.value!.name + '」？玩家可以在操作记录中看到改动。', '保存角色卡')
    .then(() => true, () => false)) return
  await run(async () => {
    await http.put(base + '/' + selected.value!.id, {
      expectedUpdatedAt: detail.value!.card.updatedAt, ...patch.value,
    })
    visible.value = false
    ElMessage.success('修改已保存，请让玩家重新打开角色卡')
  })
  if (!visible.value) await search(page.value)
}
</script>

<template>
  <el-card shadow="never">
    <el-form inline @submit.prevent="search()">
      <el-form-item><el-input v-model="keyword" clearable placeholder="玩家账号或角色名" style="width: 300px" @clear="search()" /></el-form-item>
      <el-button type="primary" native-type="submit" :loading="busy">搜索</el-button>
    </el-form>
    <el-table :data="rows" v-loading="busy" empty-text="没有找到角色卡">
      <el-table-column prop="name" label="角色名" />
      <el-table-column prop="accountName" label="玩家账号" />
      <el-table-column prop="systemName" label="规则" />
      <el-table-column label="职业"><template #default="{ row }">{{ row.className || row.occupation || '—' }}</template></el-table-column>
      <el-table-column prop="level" label="等级" width="80" />
      <el-table-column width="100"><template #default="{ row }">
        <el-button link type="primary" @click="openCard(row)">查看详情</el-button>
      </template></el-table-column>
    </el-table>
    <el-pagination :current-page="page" :total="total" :page-size="20" layout="total, prev, pager, next" :disabled="busy" @current-change="search" />
  </el-card>
  <el-drawer v-model="visible" :before-close="close" size="min(820px, 96vw)" destroy-on-close
    :title="selected?.name + ' · ' + selected?.accountName + ' · ' + selected?.systemName">
    <template v-if="detail && draft">
      <el-alert v-if="canEdit" type="info" :closable="false" title="只修改所填数据。更换专长不会自动重算属性、技能或附赠法术，请核对关联数据。"/>
      <el-tabs v-model="tab">
        <el-tab-pane v-if="canEdit" label="职业与专长" name="choices">
          <el-empty v-if="!detail.editableKeys.length" description="该角色还没有记录选择"/>
          <el-form label-position="top">
            <el-form-item v-for="key in detail.magicKeys" :key="key" :label="key.replace('metamagic:', '超魔法 · ') + (key.startsWith('metamagic:') ? ' 级' : '')">
              <div class="line">
                <el-select v-for="(pick, i) in draft.featureChoices[key].split(separator(key))" :key="i"
                  :model-value="pick" @change="replaceMagic(key, i, $event)">
                  <el-option v-for="name in detail.metamagic" :key="name" :value="name" />
                </el-select>
              </div>
            </el-form-item>
            <el-form-item v-for="key in otherKeys" :key="key" :label="key.replace('feat:', '专长 · 等级 ')">
              <el-select v-if="key.startsWith('feat:')" filterable :model-value="featId(key)" @change="changeFeat(key, $event)">
                <el-option v-for="f in feats" :key="f.id" :label="f.name" :value="f.id" />
              </el-select>
              <small v-if="key.startsWith('feat:')">更换专长会清空原有子选项。需要子选项时请在下方填写 choices。</small>
              <el-input v-model="draft.featureChoices[key]" type="textarea" autosize />
            </el-form-item>
          </el-form>
        </el-tab-pane>
        <el-tab-pane v-if="canEdit" label="技能" name="skills">
          <div v-for="(s,i) in draft.skills" :key="i" class="line">
            <el-input v-model="s.name" placeholder="技能名称" />
            <el-input-number v-model="s.value" :precision="0" aria-label="技能值" />
            <el-input v-model="s.note" placeholder="备注" />
            <el-button link type="danger" @click="draft.skills.splice(i,1)">移除</el-button>
          </div>
          <el-button @click="draft.skills.push({ name: '', value: 0 })">添加技能</el-button>
        </el-tab-pane>
        <el-tab-pane v-if="canEdit" label="已知法术" name="spells">
          <p>环阶为 0 表示戏法。备注可能标记法术来源，请保留原有格式。</p>
          <div v-for="(s,i) in draft.spells" :key="i" class="line">
            <el-input v-model="s.name" placeholder="法术名称" />
            <el-input-number v-model="s.level" :min="0" :max="9" :precision="0" aria-label="环阶" />
            <el-input v-model="s.note" placeholder="备注" />
            <el-button link type="danger" @click="draft.spells.splice(i,1)">移除</el-button>
          </div>
          <el-button @click="draft.spells.push({ name: '', level: 0 })">添加法术</el-button>
        </el-tab-pane>
        <el-tab-pane label="原始卡面" name="data"><pre>{{ JSON.stringify({ ...detail.card, logs: undefined }, null, 2) }}</pre></el-tab-pane>
        <el-tab-pane label="操作记录" name="logs">
          <article v-for="log in detail.card.logs" :key="log.id">
            <small>{{ new Date(log.createdAt).toLocaleString() }} · {{ log.actionLabel }}</small>
            <p>{{ log.note }}</p>
          </article>
        </el-tab-pane>
      </el-tabs>
    </template>
    <template #footer>
      <el-button @click="close">关闭</el-button>
      <el-button v-if="canEdit" type="primary" :disabled="!Object.keys(patch).length" :loading="busy" @click="save">保存修改</el-button>
    </template>
  </el-drawer>
</template>

<style scoped>
.el-pagination { margin-top: 18px; }
.line { display: flex; gap: 10px; width: 100%; margin-bottom: 10px; }
.line :is(.el-input,.el-select) { flex: 1; }
article { border-bottom: 1px solid var(--el-border-color); padding-top: 12px; }
small { color: var(--el-text-color-secondary); }
pre, p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.6; }
</style>
