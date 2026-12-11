<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { http, errorMessage, setSession } from '../api/client'
import type { LoginResponse } from '../api/types'

const router = useRouter()
const accountName = ref('')
const password = ref('')
const loading = ref(false)

async function login(): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    const { data } = await http.post<LoginResponse>('/api/auth/login', { accountName: accountName.value.trim(), password: password.value })
    if (data.user.role !== 'admin') {
      ElMessage.error('此账号没有管理台访问权限。')
      return
    }

    setSession(data.token, data.user)
    ElMessage.success('登录成功')
    await router.push('/overview')
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <el-card class="login-card">
      <template #header>
        <div>
          <div class="login-brand">
            <div class="brand-badge">T</div>
            <h2 class="login-title">TRPGHelper 管理台</h2>
          </div>
        </div>
      </template>

      <el-form label-position="top" @submit.prevent="login">
        <el-form-item label="账号">
          <el-input v-model="accountName" autocomplete="username" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="password" type="password" autocomplete="current-password" show-password />
        </el-form-item>
        <el-button type="primary" native-type="submit" style="width: 100%" :loading="loading">
          登录
        </el-button>
      </el-form>
    </el-card>
  </div>
</template>
