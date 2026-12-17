<script setup lang="ts">
import { X, Search, UserRound, Plus, Check, Users, AlertCircle, MapPin } from 'lucide-vue-next'
import { useCustomerStore } from '~/stores/customers'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'
import CustomerFormModal from '~/components/admin/CustomerFormModal.vue'
import type { Customer, CustomerInput } from '~/types/customer'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const store = useCustomerStore()
const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

const search = ref('')
const tab = ref<'select' | 'create'>('select')
const creating = ref(false)
const createError = ref('')

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return store.customers
  return store.customers.filter(c =>
    c.name.toLowerCase().includes(q) ||
    c.vat_number.toLowerCase().includes(q) ||
    c.crn.toLowerCase().includes(q) ||
    c.city.toLowerCase().includes(q) ||
    (c.phone ?? '').toLowerCase().includes(q)
  )
})

watch(() => props.isOpen, (open) => {
  if (!open) return
  search.value = ''
  tab.value = 'select'
  createError.value = ''
  creating.value = false
  void store.fetchCustomers()
})

function close() {
  if (creating.value) return
  if (tab.value === 'create') {
    tab.value = 'select'
    return
  }
  emit('close')
}

function selectCustomer(customer: Customer | null) {
  cartStore.setCustomer(customer)
  emit('close')
}

function openCreate() {
  createError.value = ''
  tab.value = 'create'
}

function backToSelect() {
  if (creating.value) return
  createError.value = ''
  tab.value = 'select'
}

async function handleCreate(payload: CustomerInput) {
  if (creating.value) return
  creating.value = true
  createError.value = ''
  try {
    const created = await store.createCustomer(payload)
    cartStore.setCustomer(created)
    creating.value = false
    tab.value = 'select'
    emit('close')
  } catch (error) {
    createError.value = apiErrorMessage(error)
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && tab === 'select'"
      data-scanner-ignore
      class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm"
      @click.self="close"
    >
      <div class="w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Users class="w-4 h-4" />
            </div>
            <div class="min-w-0">
              <h2 class="font-black text-slate-900 text-sm sm:text-base truncate">{{ t('selectCustomerTitle') }}</h2>
              <p class="text-[11px] text-slate-500 mt-0.5">{{ t('selectCustomerSubtitle') }}</p>
            </div>
          </div>
          <button
            type="button"
            @click="close"
            class="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Search + New Customer -->
        <div class="px-4 sm:px-5 py-3 space-y-2.5 border-b border-slate-100 shrink-0">
          <div class="flex items-center gap-2">
            <div class="relative flex-1 min-w-0">
              <Search class="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                v-model="search"
                type="text"
                :placeholder="t('searchCustomers')"
                class="w-full h-10 ps-9 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium focus:outline-none focus:ring-4 focus:ring-emerald-500/15"
              />
              <button
                v-if="search"
                type="button"
                @click="search = ''"
                class="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              @click="openCreate"
              class="h-10 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
            >
              <Plus class="w-4 h-4" />
              <span class="hidden sm:inline">{{ t('addCustomer') }}</span>
            </button>
          </div>
        </div>

        <!-- Customer List -->
        <div class="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
          <!-- Walk-in option -->
          <button
            type="button"
            @click="selectCustomer(null)"
            class="w-full flex items-center gap-3 px-4 sm:px-5 py-3 text-start transition-colors"
            :class="!cartStore.customer ? 'bg-emerald-50/70' : 'hover:bg-slate-50'"
          >
            <div class="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
              <UserRound class="w-4 h-4" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-xs font-bold text-slate-800">{{ t('walkInCustomer') }}</div>
              <div class="text-[11px] text-slate-400">{{ t('walkInCustomerHint') }}</div>
            </div>
            <Check v-if="!cartStore.customer" class="w-4 h-4 text-emerald-600 shrink-0" />
          </button>

          <div
            v-if="store.loadError"
            class="flex items-start gap-2 m-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ store.loadError }}</span>
          </div>

          <div v-else-if="store.isLoading && !store.isLoaded" class="py-10 flex justify-center">
            <div class="w-7 h-7 rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-spin"></div>
          </div>

          <button
            v-for="customer in filtered"
            :key="customer.id"
            type="button"
            @click="selectCustomer(customer)"
            class="w-full flex items-center gap-3 px-4 sm:px-5 py-3 text-start transition-colors"
            :class="cartStore.customer?.id === customer.id ? 'bg-emerald-50/70' : 'hover:bg-slate-50'"
          >
            <div class="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-black text-xs flex items-center justify-center shrink-0">
              {{ customer.name.slice(0, 1).toUpperCase() }}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-xs font-bold text-slate-800 truncate">{{ customer.name }}</div>
              <div class="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5 flex-wrap">
                <span dir="ltr">VAT {{ customer.vat_number }}</span>
                <span v-if="customer.city" class="inline-flex items-center gap-1 font-sans">
                  <MapPin class="w-3 h-3" />
                  {{ customer.city }}
                </span>
                <span v-if="customer.phone" dir="ltr">{{ customer.phone }}</span>
              </div>
            </div>
            <Check v-if="cartStore.customer?.id === customer.id" class="w-4 h-4 text-emerald-600 shrink-0" />
          </button>

          <div v-if="!store.isLoading && filtered.length === 0 && !store.loadError" class="py-10 text-center px-4">
            <p class="text-xs font-bold text-slate-600">{{ t('noCustomersFound') }}</p>
            <button
              type="button"
              @click="openCreate"
              class="mt-3 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus class="w-4 h-4" />
              {{ t('newCustomerBtn') }}
            </button>
          </div>
        </div>

        <!-- Footer -->
        <div class="p-3 sm:p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4">
          <button
            type="button"
            @click="close"
            class="h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold hover:bg-slate-100"
          >
            {{ t('cancel') }}
          </button>
          <button
            type="button"
            @click="openCreate"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-1.5"
          >
            <Plus class="w-4 h-4" />
            {{ t('newCustomerBtn') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Reuse the normal customer creation form -->
    <CustomerFormModal
      :is-open="isOpen && tab === 'create'"
      :customer="null"
      :submitting="creating"
      :error-message="createError"
      @close="backToSelect"
      @submit="handleCreate"
    />
  </Teleport>
</template>
