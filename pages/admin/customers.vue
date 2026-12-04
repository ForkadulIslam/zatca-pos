<script setup lang="ts">
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  Users,
  AlertTriangle,
  RefreshCw,
  MapPin
} from 'lucide-vue-next'
import { useCustomerStore } from '~/stores/customers'
import { useLanguage } from '~/composables/useLanguage'
import CustomerFormModal from '~/components/admin/CustomerFormModal.vue'
import type { Customer, CustomerInput } from '~/types/customer'

definePageMeta({ layout: 'admin' })

const store = useCustomerStore()
const { t } = useLanguage()
const route = useRoute()
const router = useRouter()

const search = ref('')
const modalOpen = ref(false)
const editing = ref<Customer | null>(null)
const submitting = ref(false)
const modalError = ref('')
const pageError = ref('')

onMounted(() => {
  void store.fetchCustomers()
})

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

function addressLine(customer: Customer): string {
  return [
    customer.street,
    customer.building,
    customer.city_subdivision,
    customer.city,
    customer.postal,
    customer.plot
  ].filter(Boolean).join('، ')
}

function openCreate() {
  editing.value = null
  modalError.value = ''
  modalOpen.value = true
}

function openEdit(customer: Customer) {
  editing.value = customer
  modalError.value = ''
  modalOpen.value = true
}

function clearNewQuery() {
  if (!route.query.new) return
  const query = { ...route.query }
  delete query.new
  void router.replace({ query })
}

function closeModal() {
  if (submitting.value) return
  modalOpen.value = false
  editing.value = null
  clearNewQuery()
}

// `/admin/customers?new=1` is the sidebar "Add Customer" entry point.
watch(
  () => route.query.new,
  (value) => {
    if (value === '1') {
      openCreate()
    } else if (modalOpen.value && !editing.value && !submitting.value) {
      modalOpen.value = false
    }
  },
  { immediate: true }
)

async function handleSave(payload: CustomerInput) {
  submitting.value = true
  modalError.value = ''
  pageError.value = ''
  try {
    if (editing.value) {
      await store.updateCustomer(editing.value.id, payload)
    } else {
      await store.createCustomer(payload)
    }
    modalOpen.value = false
    editing.value = null
    clearNewQuery()
  } catch (error) {
    modalError.value = apiErrorMessage(error)
  } finally {
    submitting.value = false
  }
}

async function handleDelete(customer: Customer) {
  if (!confirm(`${t('confirmDeleteCustomer')}\n${customer.name}`)) return
  pageError.value = ''
  try {
    await store.deleteCustomer(customer.id)
  } catch (error) {
    pageError.value = apiErrorMessage(error)
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <Users class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('customersTab') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ filtered.length }} / {{ store.customers.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="store.refreshCustomers()"
            :disabled="store.isLoading"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('refresh')"
          >
            <RefreshCw class="w-4 h-4" :class="store.isLoading ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ t('refresh') }}</span>
          </button>
          <button
            @click="openCreate"
            :disabled="!!store.loadError"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t('addCustomer') }}</span>
          </button>
        </div>
      </div>

      <div class="relative">
        <Search class="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600 pointer-events-none" />
        <input
          v-model="search"
          type="text"
          :placeholder="t('searchCustomers')"
          class="w-full h-10 ps-10 pe-9 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium focus:outline-none focus:ring-4 focus:ring-emerald-500/15 transition-all placeholder:text-slate-400"
        />
        <button
          v-if="search"
          @click="search = ''"
          class="absolute end-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Alerts -->
    <div
      v-if="store.loadError"
      class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
    >
      <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
      <div>
        <p>{{ t('apiOffline') }}</p>
        <p class="text-[10px] font-mono mt-0.5 opacity-80">{{ store.loadError }}</p>
      </div>
    </div>

    <div
      v-if="pageError"
      class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
    >
      <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ pageError }}</span>
    </div>

    <!-- Table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden lg:block overflow-x-auto">
        <table class="w-full min-w-[900px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('customerNameLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('vatNumberLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('crnLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('streetLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('phoneLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('emailLabel') }}</th>
              <th class="text-end font-bold px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="customer in filtered" :key="customer.id" class="hover:bg-emerald-50/40 transition-colors">
              <td class="px-4 py-3">
                <div class="font-bold text-slate-800 leading-tight">{{ customer.name }}</div>
                <div class="text-[10px] text-slate-400 font-mono mt-0.5">
                  ID <span class="tabular-nums">{{ customer.id }}</span>
                </div>
              </td>
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-[10px]" dir="ltr">
                  {{ customer.vat_number }}
                </span>
              </td>
              <td class="px-4 py-3 font-mono text-slate-600" dir="ltr">{{ customer.crn }}</td>
              <td class="px-4 py-3">
                <span class="inline-flex items-start gap-1.5 text-slate-600 font-semibold">
                  <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span class="max-w-[260px]">{{ addressLine(customer) }}</span>
                </span>
              </td>
              <td class="px-4 py-3 font-mono text-slate-600" dir="ltr">{{ customer.phone ?? '—' }}</td>
              <td class="px-4 py-3 text-slate-600" dir="ltr">{{ customer.email ?? '—' }}</td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    @click="openEdit(customer)"
                    class="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
                    :title="t('editBtn')"
                  >
                    <Pencil class="w-4 h-4" />
                  </button>
                  <button
                    @click="handleDelete(customer)"
                    class="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-100/70 transition-colors"
                    :title="t('deleteBtn')"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile card list -->
      <div class="lg:hidden divide-y divide-slate-100">
        <div v-for="customer in filtered" :key="customer.id" class="p-4 space-y-2 active:bg-emerald-50/40 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight truncate">{{ customer.name }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5" dir="ltr">{{ customer.vat_number }}</p>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button
                @click="openEdit(customer)"
                class="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
                :title="t('editBtn')"
              >
                <Pencil class="w-4 h-4" />
              </button>
              <button
                @click="handleDelete(customer)"
                class="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-100/70 transition-colors"
                :title="t('deleteBtn')"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
          </div>
          <p class="flex items-start gap-1.5 text-[11px] text-slate-500 font-semibold">
            <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>{{ addressLine(customer) }}</span>
          </p>
          <div class="flex flex-wrap gap-1.5">
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">
              CRN <span class="font-mono ms-1" dir="ltr">{{ customer.crn }}</span>
            </span>
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]" dir="ltr">
              {{ customer.phone ?? '—' }}
            </span>
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]" dir="ltr">
              {{ customer.email ?? '—' }}
            </span>
          </div>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <Users class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ t('emptyCustomers') }}</p>
        <p class="text-xs text-slate-400 mt-1">{{ t('emptyCustomersDesc') }}</p>
        <button
          v-if="!store.loadError"
          @click="openCreate"
          class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t('addCustomer') }}</span>
        </button>
      </div>
    </div>

    <CustomerFormModal
      :is-open="modalOpen"
      :customer="editing"
      :submitting="submitting"
      :error-message="modalError"
      @close="closeModal"
      @submit="handleSave"
    />
  </div>
</template>
