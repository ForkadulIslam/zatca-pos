import { defineStore } from 'pinia'
import type { Supplier, SupplierInput } from '~/types/supplier'

/** Suppliers we purchase from, loaded from the NestJS API. */
export const useSupplierStore = defineStore('suppliers', () => {
  const suppliers = ref<Supplier[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)
  const loadError = ref<string | null>(null)

  async function fetchSuppliers() {
    const { get } = useApi()
    isLoading.value = true
    loadError.value = null

    try {
      suppliers.value = await get<Supplier[]>('/suppliers')
      isLoaded.value = true
    } catch (error) {
      loadError.value = apiErrorMessage(error)
      console.warn('[suppliers] API unavailable:', loadError.value)
    } finally {
      isLoading.value = false
    }
  }

  function refreshSuppliers() {
    return fetchSuppliers()
  }

  async function createSupplier(input: SupplierInput) {
    const { post } = useApi()
    const created = await post<Supplier>('/suppliers', input)
    await refreshSuppliers()
    return created
  }

  async function updateSupplier(id: number, input: Partial<SupplierInput>) {
    const { patch } = useApi()
    const updated = await patch<Supplier>(`/suppliers/${id}`, input)
    await refreshSuppliers()
    return updated
  }

  async function deleteSupplier(id: number) {
    const { del } = useApi()
    await del<void>(`/suppliers/${id}`)
    await refreshSuppliers()
  }

  return {
    suppliers,
    isLoading,
    isLoaded,
    loadError,
    fetchSuppliers,
    refreshSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier
  }
})
