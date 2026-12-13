/**
 * ZATCA branch session.
 *
 * The engine needs the branch `unit_id` before it can sign an invoice or a
 * credit note. Our NestJS API calls the engine, because the browser must not
 * talk to it directly. On success we keep `unit_id` in the browser session so
 * every later ZATCA call can use it.
 */

const ZATCA_SESSION_KEY = 'zatca.pos.session'

export interface ZatcaBranchSession {
  unit_id: number
  custom_id: string | null
  branch_name: string | null
  vat_number: string | null
  branch_product_key: string
  matched_at: string
}

interface MatchBranchResponse {
  success?: boolean
  message?: string
  id: number
  custom_id?: string | null
  branch_name?: string | null
  vat_number?: string | null
}

function isValidSession(value: unknown): value is ZatcaBranchSession {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<ZatcaBranchSession>
  return typeof record.unit_id === 'number' && record.unit_id > 0
}

export function readZatcaSession(): ZatcaBranchSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(ZATCA_SESSION_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeZatcaSession(session: ZatcaBranchSession | null) {
  if (typeof window === 'undefined') return
  if (!session) {
    window.sessionStorage.removeItem(ZATCA_SESSION_KEY)
    return
  }
  window.sessionStorage.setItem(ZATCA_SESSION_KEY, JSON.stringify(session))
}

export function useZatca() {
  const { apiBase, post } = useApi()
  const session = useState<ZatcaBranchSession | null>(
    'zatca-branch-session',
    () => readZatcaSession()
  )

  // On a full page load Nuxt restores the shared state as `null`, even when the
  // browser session still holds a unit id. Read it back after the page is ready,
  // so the verify buttons work and do not look disabled.
  onMounted(() => {
    if (!session.value) session.value = readZatcaSession()
  })

  const unitId = computed<number | null>(() => session.value?.unit_id ?? null)
  const isMatched = computed(() => unitId.value !== null)

  /**
   * Calls our API (`POST /api/zatca/match-branch`), which calls the ZATCA
   * engine, and keeps the returned id as `unit_id`.
   */
  async function matchBranch(branchProductKey: string): Promise<ZatcaBranchSession> {
    const key = branchProductKey.trim()
    if (!key) throw new Error('Branch product key is required')

    const response = await post<MatchBranchResponse>('/zatca/match-branch', {
      branch_product_key: key
    })

    const resolvedId = response?.id
    if (typeof resolvedId !== 'number' || resolvedId <= 0) {
      throw new Error(response?.message || 'The ZATCA engine did not return a unit id')
    }

    const matched: ZatcaBranchSession = {
      unit_id: resolvedId,
      custom_id: response.custom_id ?? null,
      branch_name: response.branch_name ?? null,
      vat_number: response.vat_number ?? null,
      branch_product_key: key,
      matched_at: new Date().toISOString()
    }

    session.value = matched
    writeZatcaSession(matched)
    return matched
  }

  function clearSession() {
    session.value = null
    writeZatcaSession(null)
  }

  return {
    apiBase,
    session,
    unitId,
    isMatched,
    matchBranch,
    clearSession
  }
}
