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

  return { apiBase, get, post }
}
