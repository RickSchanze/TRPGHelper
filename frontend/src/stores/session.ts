import { selectDraftOwner } from './createDraft'
import { reactive } from 'vue'
import { clearToken, getToken, request, setToken } from '../api/http'
import type { LoginResponse, UserDto } from '../api/types'

export const session = reactive<{ user: UserDto | null }>({ user: null })

export function isLoggedIn(): boolean {
  return Boolean(getToken())
}

export function applyLogin(result: LoginResponse, replaceDraft = false): void {
  selectDraftOwner(result.user.id, replaceDraft)
  setToken(result.token)
  session.user = result.user
}

export async function refreshMe(): Promise<UserDto | null> {
  const token = getToken()
  if (!token) {
    session.user = null
    return null
  }

  try {
    const user = await request<UserDto>({ url: '/api/auth/me', silent: true })
    if (getToken() !== token) return null
    selectDraftOwner(user.id)
    session.user = user
    return user
  } catch {
    if (getToken() === token) session.user = null
    return null
  }
}

export function logout(): void {
  clearToken()
  session.user = null
}

export function goLogin(): void {
  uni.reLaunch({ url: '/pages/login/login' })
}
