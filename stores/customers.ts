import { defineStore } from 'pinia'
import type { Customer, CustomerInput } from '~/types/customer'

/** Customers billed for B2B tax invoices, loaded from the NestJS API. */
export const useCustomerStore = defineStore('customers', () => {
  const customers = ref<Customer[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)
  const loadError = ref<string | null>(null)

  async function fetchCustomers() {
    const { get } = useApi()
    isLoading.value = true
    loadError.value = null

    try {
      customers.value = await get<Customer[]>('/customers')
      isLoaded.value = true
    } catch (error) {
      loadError.value = apiErrorMessage(error)
      console.warn('[customers] API unavailable:', loadError.value)
    } finally {
      isLoading.value = false
    }
  }

  function refreshCustomers() {
    return fetchCustomers()
  }

  async function createCustomer(input: CustomerInput) {
    const { post } = useApi()
    const created = await post<Customer>('/customers', input)
    await refreshCustomers()
    return created
  }

  async function updateCustomer(id: number, input: Partial<CustomerInput>) {
    const { patch } = useApi()
    const updated = await patch<Customer>(`/customers/${id}`, input)
    await refreshCustomers()
    return updated
  }

  async function deleteCustomer(id: number) {
    const { del } = useApi()
    await del<void>(`/customers/${id}`)
    await refreshCustomers()
  }

  return {
    customers,
    isLoading,
    isLoaded,
    loadError,
    fetchCustomers,
    refreshCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer
  }
})
