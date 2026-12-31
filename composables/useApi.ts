import { readStoredAuthSession, useAuthStore } from '~/stores/auth'

type Query = Record<string, unknown>
type Body = Record<string, unknown>

/**
 * The NestJS API listens on port 3000. When NUXT_PUBLIC_API_BASE is empty we
 * call the API on the same host that serves the page, so a phone that opens
 * http://192.168.1.10:3001 also talks to http://192.168.1.10:3000/api.
 */
function resolveApiBase(configured: string): string {
  const value = (configured ?? '').trim()
  if (value) return value.replace(/\/+$/, '')

  if (typeof window !== 'undefined' && window.location.hostname) {
    // Use 127.0.0.1 for localhost so the browser talks to the NestJS API
    // (port 3000) instead of the Nuxt Nitro dev server that also binds
    // to localhost:3000 over IPv6.
    const host = window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname
    return `${window.location.protocol}//${host}:3000/api`
  }

  return 'http://127.0.0.1:3000/api'
}

/**
 * Thin wrapper around $fetch that points every call at the NestJS API and
 * attaches the Bearer token from the active auth session when present.
 * The base URL is configurable through NUXT_PUBLIC_API_BASE.
 */
export function useApi() {
  const { public: { apiBase: configuredApiBase } } = useRuntimeConfig()
  const apiBase = resolveApiBase(configuredApiBase)

  function authHeaders(path: string): Record<string, string> | undefined {
    if (path.startsWith('/auth/login')) return undefined
    const token = useAuthStore().accessToken ?? readStoredAuthSession()?.access_token
    return token ? { Authorization: `Bearer ${token}` } : undefined
  }

  function request<T>(
    path: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    options: { query?: Query; body?: Body } = {}
  ): Promise<T> {
    return $fetch<T>(path, {
      baseURL: apiBase,
      method,
      headers: authHeaders(path),
      ...options
    })
  }

  function get<T>(path: string, query?: Query): Promise<T> {
    return request<T>(path, 'GET', { query })
  }

  function post<T>(path: string, body?: Body): Promise<T> {
    return request<T>(path, 'POST', { body })
  }

  function put<T>(path: string, body?: Body): Promise<T> {
    return request<T>(path, 'PUT', { body })
  }

  function patch<T>(path: string, body?: Body): Promise<T> {
    return request<T>(path, 'PATCH', { body })
  }

  function del<T>(path: string): Promise<T> {
    return request<T>(path, 'DELETE')
  }

  return { apiBase, get, post, put, patch, del }
}

/**
 * Pulls the human-readable message out of a failed API call, including the
 * validation and conflict messages returned by the NestJS backend.
 */
export function apiErrorMessage(error: unknown): string {
  const data = (error as { data?: { message?: string | string[] } })?.data
  if (data?.message) {
    return Array.isArray(data.message) ? data.message.join(', ') : data.message
  }
  return error instanceof Error ? error.message : 'Request failed'
}
