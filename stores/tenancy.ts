import { defineStore } from 'pinia'
import type {
  Company,
  CompanyInput,
  Branch,
  BranchInput,
  Salesman,
  SalesmanInput
} from '~/types/tenancy'

/**
 * Business setup data (company, branches, salesmen) loaded from the NestJS API.
 * The company is a single tenant record, so `company` is the first row returned.
 */
export const useTenancyStore = defineStore('tenancy', () => {
  const companies = ref<Company[]>([])
  const branches = ref<Branch[]>([])
  const salesmen = ref<Salesman[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)
  const loadError = ref<string | null>(null)

  const company = computed<Company | null>(() => companies.value[0] ?? null)

  async function fetchAll() {
    if (isLoading.value) return
    const { get } = useApi()
    isLoading.value = true
    loadError.value = null

    try {
      const [remoteCompanies, remoteBranches, remoteSalesmen] = await Promise.all([
        get<Company[]>('/companies'),
        get<Branch[]>('/branches'),
        get<Salesman[]>('/salesmen')
      ])

      companies.value = remoteCompanies
      branches.value = remoteBranches
      salesmen.value = remoteSalesmen
      isLoaded.value = true
    } catch (error) {
      loadError.value = apiErrorMessage(error)
      console.warn('[tenancy] API unavailable:', loadError.value)
    } finally {
      isLoading.value = false
    }
  }

  function refresh() {
    return fetchAll()
  }

  async function updateCompany(id: number, input: Partial<CompanyInput>) {
    const { patch } = useApi()
    const updated = await patch<Company>(`/companies/${id}`, input)
    await fetchAll()
    return updated
  }

  async function createBranch(input: BranchInput) {
    const { post } = useApi()
    const created = await post<Branch>('/branches', input)
    await fetchAll()
    return created
  }

  async function updateBranch(id: number, input: Partial<BranchInput>) {
    const { patch } = useApi()
    const updated = await patch<Branch>(`/branches/${id}`, input)
    await fetchAll()
    return updated
  }

  async function createSalesman(input: SalesmanInput) {
    const { post } = useApi()
    const created = await post<Salesman>('/salesmen', input)
    await fetchAll()
    return created
  }

  async function updateSalesman(id: number, input: Partial<SalesmanInput>) {
    const { patch } = useApi()
    const updated = await patch<Salesman>(`/salesmen/${id}`, input)
    await fetchAll()
    return updated
  }

  return {
    companies,
    company,
    branches,
    salesmen,
    isLoading,
    isLoaded,
    loadError,
    fetchAll,
    refresh,
    updateCompany,
    createBranch,
    updateBranch,
    createSalesman,
    updateSalesman
  }
})
