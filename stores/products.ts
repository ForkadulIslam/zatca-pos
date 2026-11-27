import { defineStore } from 'pinia'
import type { Product, Category } from '~/types/product'
import initialProducts from '~/data/products.json'
import initialCategories from '~/data/categories.json'

export const useProductStore = defineStore('products', () => {
  const products = ref<Product[]>(initialProducts as Product[])
  const categories = ref<Category[]>(initialCategories as Category[])
  const selectedCategory = ref<string>('cat-all')
  const searchQuery = ref<string>('')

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
    filteredProducts,
    findByBarcode,
    setCategory,
    setSearchQuery,
    clearSearch
  }
})
