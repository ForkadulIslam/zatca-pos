<script setup lang="ts">
import {
  Plus,
  Search,
  X,
  Pencil,
  UserRound,
  Phone,
  Building2,
  AlertTriangle,
  RefreshCw
} from 'lucide-vue-next'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import SalesmanFormModal from '~/components/admin/SalesmanFormModal.vue'
import type { Salesman, SalesmanInput } from '~/types/tenancy'

definePageMeta({ layout: 'admin' })

const store = useTenancyStore()
const { t } = useLanguage()
const route = useRoute()
const router = useRouter()

const search = ref('')
const branchFilter = ref<number | ''>('')
const modalOpen = ref(false)
const editing = ref<Salesman | null>(null)
const submitting = ref(false)
const modalError = ref('')

onMounted(() => {
  void store.fetchAll()
})

const filtered = computed(() => {
  let rows = store.salesmen
  if (branchFilter.value !== '') {
    rows = rows.filter(s => s.branch_id === branchFilter.value)
  }
  const q = search.value.trim().toLowerCase()
  if (q) {
    rows = rows.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q)
    )
  }
  return rows
})

function branchName(branchId: number): string {
  const branch = store.branches.find(b => b.id === branchId)
  return branch ? `${branch.code} — ${branch.name}` : '—'
}

function companyName(companyId: number): string {
  return store.companies.find(c => c.id === companyId)?.name ?? '—'
}

function openCreate() {
  editing.value = null
  modalError.value = ''
  modalOpen.value = true
}

function openEdit(salesman: Salesman) {
  editing.value = salesman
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

// `/admin/salesmen?new=1` is the sidebar "Add Salesman" entry point.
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

async function handleSave(payload: SalesmanInput) {
  submitting.value = true
  modalError.value = ''
  try {
    if (editing.value) {
      await store.updateSalesman(editing.value.id, payload)
    } else {
      await store.createSalesman(payload)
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
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <UserRound class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('salesmenTab') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ filtered.length }} / {{ store.salesmen.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="store.refresh()"
            :disabled="store.isLoading"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('refresh')"
          >
            <RefreshCw class="w-4 h-4" :class="store.isLoading ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ t('refresh') }}</span>
          </button>
          <button
            @click="openCreate"
            :disabled="!!store.loadError || !store.company || store.branches.length === 0"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t('addSalesman') }}</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row gap-2">
        <div class="relative flex-1">
          <Search class="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600 pointer-events-none" />
          <input
            v-model="search"
            type="text"
            :placeholder="t('searchSalesmen')"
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

        <select
          v-model="branchFilter"
          class="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500 sm:w-64"
        >
          <option value="">{{ t('allBranches') }}</option>
          <option v-for="option in store.branches" :key="option.id" :value="option.id">
            {{ option.code }} — {{ option.name }}
          </option>
        </select>

        <div class="h-10 px-3 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 sm:w-56 min-w-0">
          <Building2 class="w-4 h-4 shrink-0 text-emerald-600" />
          <span class="truncate">{{ store.company?.name ?? '—' }}</span>
        </div>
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


    <!-- Table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[680px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('codeLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('salesmenTab') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('phoneLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('branchLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('companyLabel') }}</th>
              <th class="text-end font-bold px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="salesman in filtered" :key="salesman.id" class="hover:bg-emerald-50/40 transition-colors">
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-[10px]">
                  {{ salesman.code }}
                </span>
              </td>
              <td class="px-4 py-3">
                <div class="font-bold text-slate-800 leading-tight">{{ salesman.name }}</div>
                <div class="text-[10px] text-slate-400 font-mono mt-0.5">
                  ID <span class="tabular-nums">{{ salesman.id }}</span>
                </div>
              </td>
              <td class="px-4 py-3">
                <span class="inline-flex items-center gap-1.5 text-slate-600 font-mono font-semibold" dir="ltr">
                  <Phone class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{{ salesman.phone }}</span>
                </span>
              </td>
              <td class="px-4 py-3 text-slate-600 font-semibold">{{ branchName(salesman.branch_id) }}</td>
              <td class="px-4 py-3 text-slate-600 font-semibold">{{ companyName(salesman.company_id) }}</td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    @click="openEdit(salesman)"
                    class="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
                    :title="t('editBtn')"
                  >
                    <Pencil class="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile card list -->
      <div class="md:hidden divide-y divide-slate-100">
        <div v-for="salesman in filtered" :key="salesman.id" class="p-4 space-y-2 active:bg-emerald-50/40 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight truncate">{{ salesman.name }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5">{{ salesman.code }}</p>
            </div>
            <button
              @click="openEdit(salesman)"
              class="shrink-0 p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
              :title="t('editBtn')"
            >
              <Pencil class="w-4 h-4" />
            </button>
          </div>
          <p class="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono font-semibold" dir="ltr">
            <Phone class="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{{ salesman.phone }}</span>
          </p>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">
              {{ branchName(salesman.branch_id) }}
            </span>
            <span class="inline-flex px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-bold text-[10px]">
              {{ companyName(salesman.company_id) }}
            </span>
          </div>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <UserRound class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ t('emptySalesmen') }}</p>
        <p class="text-xs text-slate-400 mt-1">{{ t('emptySalesmenDesc') }}</p>
        <button
          v-if="!store.loadError && store.company && store.branches.length > 0"
          @click="openCreate"
          class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t('addSalesman') }}</span>
        </button>
      </div>
    </div>

    <SalesmanFormModal
      :is-open="modalOpen"
      :salesman="editing"
      :company="store.company"
      :branches="store.branches"
      :submitting="submitting"
      :error="modalError"
      @close="closeModal"
      @save="handleSave"
    />
  </div>
</template>
