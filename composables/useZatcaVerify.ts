/**
 * ZATCA invoice verification.
 *
 * Each call sends one stored invoice to our API (`POST /api/zatca/invoices/:id/verify`).
 * Our NestJS server takes the device unit id of the invoice branch, calls the
 * ZATCA engine, keeps the answer on the invoice, and returns the new status.
 * Invoices are sent one by one, because the engine signs them in order.
 */

export interface ZatcaVerifyResult {
  invoice_id: number
  status: 'VERIFIED' | 'FAILED'
  verified_at: string | null
  invoice_hash: string | null
  qr_code: string | null
  message: string | null
}

export interface ZatcaPurchaseVerifyResult {
  purchase_id: number
  status: 'VERIFIED' | 'FAILED'
  verified_at: string | null
  invoice_hash: string | null
  qr_code: string | null
  message: string | null
}

export interface ZatcaPurchaseReturnVerifyResult {
  purchase_return_id: number
  status: 'VERIFIED' | 'FAILED'
  verified_at: string | null
  invoice_hash: string | null
  qr_code: string | null
  message: string | null
}

export function useZatcaVerify() {
  const { post } = useApi()

  const isRunning = ref(false)
  const doneCount = ref(0)
  const totalCount = ref(0)
  const lastError = ref('')

  /** Sends one invoice. The API uses the device of the invoice branch. */
  async function verifyInvoice(invoiceId: number): Promise<ZatcaVerifyResult> {
    return post<ZatcaVerifyResult>(`/zatca/invoices/${invoiceId}/verify`, {})
  }

  /** Sends one purchase. The API uses the device of the user branch. */
  async function verifyPurchase(purchaseId: number): Promise<ZatcaPurchaseVerifyResult> {
    return post<ZatcaPurchaseVerifyResult>(`/zatca/purchases/${purchaseId}/verify`, {})
  }

  /** Sends one purchase return to ZATCA as a credit note. */
  async function verifyPurchaseReturn(returnId: number): Promise<ZatcaPurchaseReturnVerifyResult> {
    return post<ZatcaPurchaseReturnVerifyResult>(`/zatca/purchase-returns/${returnId}/verify`, {})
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

  /** Sends every listed purchase return, one by one. */
  async function verifyManyPurchaseReturns(
    ids: number[],
    onResult: (result: ZatcaPurchaseReturnVerifyResult) => void,
    onError?: (returnId: number, message: string) => void
  ): Promise<{ verified: number; failed: number }> {
    if (isRunning.value) return { verified: 0, failed: 0 }

    isRunning.value = true
    doneCount.value = 0
    totalCount.value = ids.length
    lastError.value = ''

    let verified = 0
    let failed = 0

    try {
      for (const returnId of ids) {
        try {
          const result = await verifyPurchaseReturn(returnId)
          if (result.status === 'VERIFIED') verified += 1
          else failed += 1
          onResult(result)
        } catch (error) {
          failed += 1
          const message = apiErrorMessage(error)
          lastError.value = message
          onError?.(returnId, message)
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
    isRunning,
    doneCount,
    totalCount,
    lastError,
    verifyInvoice,
    verifyPurchase,
    verifyPurchaseReturn,
    verifyMany,
    verifyManyPurchaseReturns
  }
}
