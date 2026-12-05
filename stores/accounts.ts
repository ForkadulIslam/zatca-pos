import { defineStore } from 'pinia'
import type { Account, AccountInput } from '~/types/account'

/** Chart of accounts (4-level tree), loaded from the NestJS API. */
export const useAccountStore = defineStore('accounts', () => {
  const accounts = ref<Account[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)
  const loadError = ref<string | null>(null)

  async function fetchAccounts() {
    const { get } = useApi()
    isLoading.value = true
    loadError.value = null

    try {
      accounts.value = await get<Account[]>('/accounts')
      isLoaded.value = true
    } catch (error) {
      loadError.value = apiErrorMessage(error)
      console.warn('[accounts] API unavailable:', loadError.value)
    } finally {
      isLoading.value = false
    }
  }

  function refreshAccounts() {
    return fetchAccounts()
  }

  async function createAccount(input: AccountInput) {
    const { post } = useApi()
    const created = await post<Account>('/accounts', input)
    await refreshAccounts()
    return created
  }

  return {
    accounts,
    isLoading,
    isLoaded,
    loadError,
    fetchAccounts,
    refreshAccounts,
    createAccount
  }
})
