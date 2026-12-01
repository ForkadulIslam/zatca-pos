import { defineStore } from 'pinia'
import type { Product, Category, ProductInput, CategoryInput } from '~/types/product'
import initialProducts from '~/data/products.json'
import initialCategories from '~/data/categories.json'

export const useProductStore = defineStore('products', () => {
  const products = ref<Product[]>(initialProducts as Product[])
  const categories = ref<Category[]>(initialCategories as Category[])
  const selectedCategory = ref<string>('cat-all')
  const searchQuery = ref<string>('')
  const isLoading = ref(false)
  const isLive = ref(false)
  const loadError = ref<string | null>(null)

  const filteredProducts = computed(() => {
    let result = products.value

    // Filter by Category
    if (selectedCategory.value && selectedCategory.value !== 'cat-all') {
      result = result.filter(p => p.category_id === selectedCategory.value)
    }

    // Filter by Search Query (name_en, name_ar, barcode, sku)
    const q = searchQuery.value.trim().toLowerCase()
    if (q) {
      result = result.filter(p =>
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.sku.toLowerCase().includes(q)
      )
    }

    return result
  })

  /**
   * Pulls the catalog from the NestJS API. `replace` is used after admin edits so
   * an empty catalog is reflected instead of falling back to the bundled demo data.
   */
  async function loadCatalog(replace = false) {
    if (isLoading.value) return
    const { get } = useApi()
    isLoading.value = true
    loadError.value = null

    try {
      const [remoteCategories, remoteProducts] = await Promise.all([
        get<Category[]>('/categories'),
        get<Product[]>('/products')
      ])

      if (replace || remoteCategories.length > 0) {
        categories.value = remoteCategories
      }
      if (replace || remoteProducts.length > 0) {
        products.value = remoteProducts
        isLive.value = true
      }
    } catch (error) {
      loadError.value = apiErrorMessage(error)
      console.warn('[catalog] API unavailable, using bundled demo data:', loadError.value)
    } finally {
      isLoading.value = false
    }
  }

  /** Catalog load that keeps the bundled demo data if the API is unreachable. */
  function fetchCatalog() {
    return loadCatalog(false)
  }

  /** Catalog reload after an admin mutation. */
  function refreshCatalog() {
    return loadCatalog(true)
  }

  async function createProduct(input: ProductInput) {
    const { post } = useApi()
    const created = await post<Product>('/products', input)
    await refreshCatalog()
    return created
  }

  async function updateProduct(id: string, input: Partial<ProductInput>) {
    const { patch } = useApi()
    const updated = await patch<Product>(`/products/${id}`, input)
    await refreshCatalog()
    return updated
  }

  async function deleteProduct(id: string) {
    const { del } = useApi()
    await del(`/products/${id}`)
    await refreshCatalog()
  }

  async function createCategory(input: CategoryInput) {
    const { post } = useApi()
    const created = await post<Category>('/categories', input)
    await refreshCatalog()
    return created
  }

  async function updateCategory(id: string, input: Partial<CategoryInput>) {
    const { patch } = useApi()
    const updated = await patch<Category>(`/categories/${id}`, input)
    await refreshCatalog()
    return updated
  }

  async function deleteCategory(id: string) {
    const { del } = useApi()
    await del(`/categories/${id}`)
    await refreshCatalog()
  }

  function findByBarcode(barcode: string): Product | undefined {
    const cleanBarcode = barcode.trim()
    return products.value.find(p => p.barcode === cleanBarcode || p.sku.toLowerCase() === cleanBarcode.toLowerCase())
  }

  function setCategory(categoryId: string) {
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
    selectedCategory,
    searchQuery,
    isLoading,
    isLive,
    loadError,
    filteredProducts,
    fetchCatalog,
    refreshCatalog,
    createProduct,
    updateProduct,
    deleteProduct,
    createCategory,
    updateCategory,
    deleteCategory,
    findByBarcode,
    setCategory,
    setSearchQuery,
    clearSearch
  }
})
