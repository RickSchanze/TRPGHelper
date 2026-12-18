<template>
  <view class="page login-page">
    <view class="brand">
      <view class="brand-mark">TRPG</view>
      <view class="brand-title">前世记忆</view>
      <view class="brand-sub">记录你车过的每一张卡，留住想留的那几张。</view>
    </view>

    <view class="panel">
      <view class="field-label">账号</view>
      <input v-model="accountName" class="input" maxlength="32" placeholder="3–32 位英文字母、数字或下划线" />
      <view class="field-label">密码</view>
      <input v-model="password" class="input" password maxlength="128" confirm-type="done"
        :placeholder="registering ? '设置 8–128 位密码' : '输入密码'" @confirm="submitAccount" />
      <view v-if="error" class="error" role="alert">{{ error }}</view>
      <button class="btn" :disabled="loading" @tap="submitAccount">{{ registering ? (resume ? '注册并继续车卡' : '注册并进入卡库') : '登录' }}</button>
      <button class="btn btn-plain secondary" :disabled="loading" @tap="switchMode">
        {{ registering ? '已有账号，去登录' : '注册新账号' }}
      </button>
    </view>
    <navigator class="back muted" open-type="reLaunch" url="/pages/home/home">返回首页</navigator>
  </view>
  <!-- #ifdef H5 -->
  <IcpFooter />
  <!-- #endif -->
</template>

<script setup lang="ts">
// #ifdef H5
import IcpFooter from '../../components/IcpFooter.vue'
// #endif
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { hasDraftConflict } from '../../stores/createDraft'
import { request } from '../../api/http'
import { applyLogin } from '../../stores/session'
import type { LoginResponse } from '../../api/types'

const resume = ref(false)
onLoad(options => { resume.value = options?.resume === 'create' })
const loading = ref(false)
const registering = ref(false)
const accountName = ref('')
const password = ref('')
const error = ref('')

function switchMode(): void {
  registering.value = !registering.value
  password.value = ''
  error.value = ''
}

function submitAccount(): void {
  if (loading.value) return
  const name = accountName.value.trim()
  if (!name || !password.value) {
    error.value = '请输入账号和密码。'
    return
  }
  if (registering.value && !/^[A-Za-z0-9_]{3,32}$/.test(name)) {
    error.value = '账号需为 3–32 位英文字母、数字或下划线。'
    return
  }
  if (registering.value && (password.value.length < 8 || !password.value.trim())) {
    error.value = '密码至少需要 8 个字符，且不能全为空格。'
    return
  }
  void doLogin(registering.value ? '/api/auth/register' : '/api/auth/login', {
    accountName: name,
    password: password.value,
  })
}

async function doLogin(url: string, data: Record<string, unknown>): Promise<void> {
  if (loading.value) return
  error.value = ''
  loading.value = true
  try {
    const result = await request<LoginResponse>({ url, method: 'POST', data, auth: false, silent: true })
    let replace = false
    if (resume.value && hasDraftConflict(result.user.id)) {
      const choice = await uni.showModal({
        title: '这个账号已有一份草稿',
        content: '继续当前车卡将覆盖账号原草稿。选择保留原稿后，当前草稿仍可在退出登录后继续。',
        confirmText: '覆盖原稿',
        cancelText: '保留原稿',
      })
      replace = !!choice.confirm
    }
    applyLogin(result, replace)
    if (resume.value) uni.reLaunch({ url: '/pages/create/create' })
    else uni.switchTab({ url: '/pages/index/index' })
  } catch (cause) {
    error.value = (cause as { message?: string })?.message || '暂时无法连接服务器，请重试。'
  } finally {
    loading.value = false
  }
}

</script>

<style lang="scss" scoped>
.back { text-align: center; margin-top: 20px; padding: 10px; cursor: pointer; }
.login-page {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-bottom: 120rpx;
}

.brand {
  text-align: center;
  margin-bottom: 72rpx;
}

.brand-mark {
  font-size: 32rpx;
  letter-spacing: 12rpx;
  color: $trpg-accent;
  margin-bottom: 16rpx;
}

.brand-title {
  font-size: 64rpx;
  font-weight: 600;
  letter-spacing: 6rpx;
}

.brand-sub {
  margin-top: 20rpx;
  font-size: 26rpx;
  color: $trpg-muted;
}

.panel {
  background: #fffdf8;
  border: 2rpx solid $trpg-line;
  border-radius: 24rpx;
  padding: 40rpx 32rpx;
}

.input {
  height: 88rpx;
  border: 2rpx solid $trpg-line;
  border-radius: 16rpx;
  padding: 0 24rpx;
  margin-bottom: 24rpx;
  background: #fff;
}

.field-label {
  margin-bottom: 8rpx;
}

.secondary {
  margin-top: 20rpx;
}

.error {
  margin-bottom: 20rpx;
  color: #963c2d;
}

@media (min-width: 900px) {
  .login-page {
    max-width: 480px;
    margin: 0 auto;
    padding: 140px 40px 80px;
    justify-content: flex-start;
  }

  .brand {
    margin-bottom: 48px;
  }

  .brand-mark {
    font-size: 14px;
    letter-spacing: 8px;
    margin-bottom: 12px;
  }

  .brand-title {
    font-size: 44px;
    letter-spacing: 4px;
  }

  .brand-sub {
    font-size: 14px;
    margin-top: 14px;
  }

  .panel {
    border-width: 1px;
    border-radius: 16px;
    padding: 32px;
  }

  .input {
    height: 48px;
    font-size: 14px;
    border-radius: 10px;
    border-width: 1px;
    margin-bottom: 16px;
  }

}
</style>
