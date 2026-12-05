import { defineStore } from 'pinia'
import type {
  AuthRole,
  AuthUser,
  CompanyLoginPayload,
  JwtPayload,
  LoginResponse,
  SalesmanLoginPayload
} from '~/types/auth'

const AUTH_STORAGE_KEY = 'zatca_pos_auth'

interface StoredAuthSession {
  access_token: string
  expires_at: number
  user: AuthUser
}

function isValidStoredSession(value: unknown): value is StoredAuthSession {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<StoredAuthSession>
  return (
    typeof record.access_token === 'string' &&
    record.access_token.length > 0 &&
    typeof record.expires_at === 'number' &&
    Boolean(record.user) &&
    typeof record.user === 'object' &&
    typeof record.user?.id === 'number' &&
    (record.user?.role === 'company' || record.user?.role === 'salesman')
  )
}

export function readStoredAuthSession(): StoredAuthSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isValidStoredSession(parsed) || Date.now() >= parsed.expires_at) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    return null
  }
}

function writeStoredAuthSession(session: StoredAuthSession | null) {
  if (typeof window === 'undefined') return
  if (!session) {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    return
  }
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
}

function httpStatusOf(error: unknown): number | undefined {
  const err = error as { status?: number; statusCode?: number; response?: { status?: number } }
  return err?.status ?? err?.statusCode ?? err?.response?.status
}

export const useAuthStore = defineStore('auth', () => {
  const initial = readStoredAuthSession()

  const user = ref<AuthUser | null>(initial?.user ?? null)
  const accessToken = ref<string | null>(initial?.access_token ?? null)
  const expiresAt = ref<number | null>(initial?.expires_at ?? null)
  const isSubmitting = ref(false)
  const sessionVerified = ref(false)

  let restorePromise: Promise<boolean> | null = null

  const isAuthenticated = computed(() => {
    if (!accessToken.value || !user.value) return false
    if (expiresAt.value && Date.now() >= expiresAt.value) return false
    return true
  })

  const role = computed<AuthRole | null>(() => user.value?.role ?? null)
  const isCompany = computed(() => user.value?.role === 'company')
  const isSalesman = computed(() => user.value?.role === 'salesman')

  function applyLoginResponse(response: LoginResponse): AuthUser {
    const computedExpiresAt = Date.now() + Math.max(1, response.expires_in) * 1000
    accessToken.value = response.access_token
    user.value = response.user
    expiresAt.value = computedExpiresAt
    sessionVerified.value = true

    writeStoredAuthSession({
      access_token: response.access_token,
      expires_at: computedExpiresAt,
      user: response.user
    })

    return response.user
  }

  /** Authenticates a salesman via `POST /api/auth/login/salesman` (`code` + `password`). */
  async function loginSalesman(payload: SalesmanLoginPayload): Promise<AuthUser> {
    const { post } = useApi()
    isSubmitting.value = true
    try {
      const response = await post<LoginResponse>('/auth/login/salesman', {
        code: payload.code.trim(),
        password: payload.password
      })
      return applyLoginResponse(response)
    } finally {
      isSubmitting.value = false
    }
  }

  /** Authenticates a company admin via `POST /api/auth/login/company` (`login_id` + `password`). */
  async function loginCompany(payload: CompanyLoginPayload): Promise<AuthUser> {
    const { post } = useApi()
    isSubmitting.value = true
    try {
      const response = await post<LoginResponse>('/auth/login/company', {
        login_id: payload.login_id.trim(),
        password: payload.password
      })
      return applyLoginResponse(response)
    } finally {
      isSubmitting.value = false
    }
  }

  /**
   * Replaces the signed-in account's password through
   * `POST /api/auth/change-password`, which also verifies the current one.
   */
  async function changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const { post } = useApi()
    await post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword
    })
  }

  /**
   * Validates the stored bearer token against `GET /api/auth/me`.
   * Clears the local session if the backend rejects the token with 401/403.
   */
  async function restoreSession(): Promise<boolean> {
    if (!isAuthenticated.value) {
      logout()
      return false
    }
    if (sessionVerified.value) return true
    if (restorePromise) return restorePromise

    const { get } = useApi()
    restorePromise = (async () => {
      try {
        const claims = await get<JwtPayload>('/auth/me')
        if (
          !user.value ||
          claims.sub !== user.value.id ||
          claims.role !== user.value.role ||
          claims.company_id !== user.value.company_id
        ) {
          logout()
          return false
        }
        sessionVerified.value = true
        return true
      } catch (error) {
        const status = httpStatusOf(error)
        if (status === 401 || status === 403) {
          logout()
          return false
        }
        // Keep the non-expired local session if the API is temporarily unreachable.
        return isAuthenticated.value
      } finally {
        restorePromise = null
      }
    })()

    return restorePromise
  }

  function logout() {
    user.value = null
    accessToken.value = null
    expiresAt.value = null
    sessionVerified.value = false
    writeStoredAuthSession(null)
  }

  return {
    user,
    accessToken,
    expiresAt,
    isSubmitting,
    isAuthenticated,
    role,
    isCompany,
    isSalesman,
    loginSalesman,
    loginCompany,
    changePassword,
    restoreSession,
    logout
  }
})
