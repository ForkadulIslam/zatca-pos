import { defineStore } from 'pinia'
import type {
  Product,
  Category,
  Unit,
  ProductInput,
  CategoryInput,
  UnitInput
} from '~/types/product'

export const ALL_CATEGORY_ID = 0

export const useProductStore = defineStore('products', () => {
  // Catalog lives in the database; nothing is bundled on the client, so the POS
  // can never sell a demo row that does not exist in the API.
  const products = ref<Product[]>([])
  const categories = ref<Category[]>([])
  const units = ref<Unit[]>([])
  const selectedCategory = ref<number>(ALL_CATEGORY_ID)
  const searchQuery = ref<string>('')
  const isLoading = ref(false)
  const isLoaded = ref(false)
  const loadError = ref<string | null>(null)

  const filteredProducts = computed(() => {
    let result = products.value

    // Filter by Category
    if (selectedCategory.value !== ALL_CATEGORY_ID) {
      result = result.filter(p => p.category_id === selectedCategory.value)
    }

    // Filter by Search Query (name_en, name_ar, barcode, sku, or packaging barcode)
    const q = searchQuery.value.trim().toLowerCase()
    if (q) {
      result = result.filter(p =>
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.units ?? []).some(u => (u.barcode ?? '').includes(q))
      )
    }

    return result
  })

  /**
   * Pulls the catalog (categories, products, units) from the NestJS API.
   */
  async function fetchCatalog() {
    if (isLoading.value) return
    const { get } = useApi()
    isLoading.value = true
    loadError.value = null

    try {
      const [remoteCategories, remoteProducts, remoteUnits] = await Promise.all([
        get<Category[]>('/categories'),
        get<Product[]>('/products'),
        get<Unit[]>('/units')
      ])

      categories.value = remoteCategories
      products.value = remoteProducts
      units.value = remoteUnits
      isLoaded.value = true
    } catch (error) {
      loadError.value = apiErrorMessage(error)
      console.warn('[catalog] API unavailable:', loadError.value)
    } finally {
      isLoading.value = false
    }
  }

  /** Catalog reload after a mutation or an explicit refresh. */
  function refreshCatalog() {
    return fetchCatalog()
  }

  async function createProduct(input: ProductInput) {
    const { post } = useApi()
    const created = await post<Product>('/products', input as unknown as Record<string, unknown>)
    await refreshCatalog()
    return created
  }

  async function updateProduct(id: number, input: Partial<ProductInput>) {
    const { patch } = useApi()
    const updated = await patch<Product>(`/products/${id}`, input as unknown as Record<string, unknown>)
    await refreshCatalog()
    return updated
  }

  async function deleteProduct(id: number) {
    const { del } = useApi()
    await del(`/products/${id}`)
    await refreshCatalog()
  }

  /** Receives, writes off or corrects stock, expressed in a product unit. */
  async function adjustStock(
    id: number,
    payload: { unit_id?: number; quantity: number; mode: 'add' | 'remove' | 'set' }
  ) {
    const { patch } = useApi()
    const updated = await patch<Product>(
      `/products/${id}/stock`,
      payload as unknown as Record<string, unknown>
    )
    await refreshCatalog()
    return updated
  }

  async function createCategory(input: CategoryInput) {
    const { post } = useApi()
    const created = await post<Category>('/categories', input)
    await refreshCatalog()
    return created
  }

  async function updateCategory(id: number, input: Partial<CategoryInput>) {
    const { patch } = useApi()
    const updated = await patch<Category>(`/categories/${id}`, input)
    await refreshCatalog()
    return updated
  }

  async function deleteCategory(id: number) {
    const { del } = useApi()
    await del(`/categories/${id}`)
    await refreshCatalog()
  }

  async function createUnit(input: UnitInput) {
    const { post } = useApi()
    const created = await post<Unit>('/units', input as unknown as Record<string, unknown>)
    await refreshCatalog()
    return created
  }

  async function updateUnit(id: number, input: Partial<UnitInput>) {
    const { patch } = useApi()
    const updated = await patch<Unit>(`/units/${id}`, input as unknown as Record<string, unknown>)
    await refreshCatalog()
    return updated
  }

  async function deleteUnit(id: number) {
    const { del } = useApi()
    await del(`/units/${id}`)
    await refreshCatalog()
  }

  function findByBarcode(barcode: string): Product | undefined {
    const cleanBarcode = barcode.trim()
    return products.value.find(
      p =>
        p.barcode === cleanBarcode ||
        p.sku.toLowerCase() === cleanBarcode.toLowerCase() ||
        (p.units ?? []).some(u => u.barcode === cleanBarcode)
    )
  }

  /**
   * Looks a barcode up on the API when it is not in the cached catalog.
   */
  async function fetchByBarcode(barcode: string): Promise<Product | null> {
    const { get } = useApi()
    const cleanBarcode = barcode.trim()
    try {
      const product = await get<Product>(`/products/barcode/${encodeURIComponent(cleanBarcode)}`)
      const index = products.value.findIndex(p => p.id === product.id)
      if (index > -1) {
        products.value[index] = product
      } else {
        products.value.push(product)
      }
      return product
    } catch (error) {
      const status = (error as { statusCode?: number; status?: number } | undefined)
      if ((status?.statusCode ?? status?.status) === 404) return null
      throw error
    }
  }

  function setCategory(categoryId: number) {
    selectedCategory.value = categoryId
  }

  function setSearchQuery(query: string) {
    searchQuery.value = query
  }

  function clearSearch() {
    searchQuery.value = ''
  }

  return {
    products,
    categories,
    units,
    selectedCategory,
    searchQuery,
    isLoading,
    isLoaded,
    loadError,
    filteredProducts,
    fetchCatalog,
    refreshCatalog,
    createProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    createCategory,
    updateCategory,
    deleteCategory,
    createUnit,
    updateUnit,
    deleteUnit,
    findByBarcode,
    fetchByBarcode,
    setCategory,
    setSearchQuery,
    clearSearch
  }
})
