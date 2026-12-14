/**
 * ZATCA branch device link.
 *
 * Each branch has its own ZATCA device. The API calls the engine, keeps the
 * `unit_id` on the branch row, and uses it for every invoice of that branch.
 * The browser does not store the unit id.
 */

export interface ZatcaMatchResult {
  success: boolean
  message: string
  /** Engine unit id of the branch device. */
  id: number
  unit_id: number | null
  branch_id: number
  branch_name: string | null
  custom_id: string | null
  vat_number: string | null
  matched_at: string | null
}

interface MatchBranchResponse extends Partial<ZatcaMatchResult> {
  message?: string
}

export function useZatca() {
  const { apiBase, post } = useApi()

  /**
   * Calls our API (`POST /api/zatca/match-branch`). The API finds the unit id
   * of the product key and saves it on the branch.
   */
  async function matchBranch(branchId: number, branchProductKey: string): Promise<ZatcaMatchResult> {
    const key = branchProductKey.trim()
    if (!key) throw new Error('Branch product key is required')

    const response = await post<MatchBranchResponse>('/zatca/match-branch', {
      branch_id: branchId,
      branch_product_key: key
    })

    const unitId = response?.unit_id ?? response?.id
    if (typeof unitId !== 'number' || unitId <= 0) {
      throw new Error(response?.message || 'The ZATCA engine did not return a unit id')
    }

    return {
      success: response?.success ?? true,
      message: response?.message ?? 'Branch product key matched successfully.',
      id: unitId,
      unit_id: unitId,
      branch_id: response?.branch_id ?? branchId,
      branch_name: response?.branch_name ?? null,
      custom_id: response?.custom_id ?? null,
      vat_number: response?.vat_number ?? null,
      matched_at: response?.matched_at ?? null
    }
  }

  return { apiBase, matchBranch }
}
