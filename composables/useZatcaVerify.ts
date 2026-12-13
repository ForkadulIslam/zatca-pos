/**
 * ZATCA invoice verification.
 *
 * Each call sends one stored invoice to our API (`POST /api/zatca/invoices/:id/verify`).
 * Our NestJS server calls the ZATCA engine, keeps the answer on the invoice, and
 * returns the new status. Invoices are sent one by one, because the engine signs
 * them in order.
 */

export interface ZatcaVerifyResult {
  invoice_id: number
  status: 'VERIFIED' | 'FAILED'
  verified_at: string | null
  invoice_hash: string | null
  qr_code: string | null
  message: string | null
}

export function useZatcaVerify() {
  const { post } = useApi()
  const { unitId, isMatched } = useZatca()

  const isRunning = ref(false)
  const doneCount = ref(0)
  const totalCount = ref(0)
  const lastError = ref('')

  /** Sends one invoice. The branch `unit_id` comes from the saved session. */
  async function verifyInvoice(invoiceId: number): Promise<ZatcaVerifyResult> {
    const id = unitId.value ?? readZatcaSession()?.unit_id ?? null
    if (!id) {
      throw new Error('Link the ZATCA device first')
    }
    return post<ZatcaVerifyResult>(`/zatca/invoices/${invoiceId}/verify`, { unit_id: id })
  }

  /**
   * Sends every id in order. `onResult` runs after each invoice, so the list
   * updates as work goes on. A failed invoice does not stop the others.
   */
  async function verifyMany(
    ids: number[],
    onResult: (result: ZatcaVerifyResult) => void,
    onError?: (invoiceId: number, message: string) => void
  ): Promise<{ verified: number; failed: number }> {
    if (isRunning.value) return { verified: 0, failed: 0 }

    isRunning.value = true
    doneCount.value = 0
    totalCount.value = ids.length
    lastError.value = ''

    let verified = 0
    let failed = 0

    try {
      for (const invoiceId of ids) {
        try {
          const result = await verifyInvoice(invoiceId)
          if (result.status === 'VERIFIED') verified += 1
          else failed += 1
          onResult(result)
        } catch (error) {
          failed += 1
          const message = apiErrorMessage(error)
          lastError.value = message
          onError?.(invoiceId, message)
        } finally {
          doneCount.value += 1
        }
      }
    } finally {
      isRunning.value = false
    }

    return { verified, failed }
  }

  return {
    isMatched,
    isRunning,
    doneCount,
    totalCount,
    lastError,
    verifyInvoice,
    verifyMany
  }
}
