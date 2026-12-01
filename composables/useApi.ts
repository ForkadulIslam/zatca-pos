type Query = Record<string, unknown>
type Body = Record<string, unknown>

/**
 * Thin wrapper around $fetch that points every call at the NestJS API.
 * The base URL is configurable through NUXT_PUBLIC_API_BASE.
 */
export function useApi() {
  const { public: { apiBase } } = useRuntimeConfig()

  function get<T>(path: string, query?: Query): Promise<T> {
    return $fetch<T>(path, { baseURL: apiBase, method: 'GET', query })
  }

  function post<T>(path: string, body?: Body): Promise<T> {
    return $fetch<T>(path, { baseURL: apiBase, method: 'POST', body })
  }

  function patch<T>(path: string, body?: Body): Promise<T> {
    return $fetch<T>(path, { baseURL: apiBase, method: 'PATCH', body })
  }

  function del<T>(path: string): Promise<T> {
    return $fetch<T>(path, { baseURL: apiBase, method: 'DELETE' })
  }

  return { apiBase, get, post, patch, del }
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
