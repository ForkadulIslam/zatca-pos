<script setup lang="ts">
import {
  Plus,
  Search,
  X,
  Pencil,
  GitBranch,
  MapPin,
  Building2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck
} from 'lucide-vue-next'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import BranchFormModal from '~/components/admin/BranchFormModal.vue'
import type { Branch, BranchInput } from '~/types/tenancy'

definePageMeta({ layout: 'admin' })

const store = useTenancyStore()
const { t, isRtl } = useLanguage()
const route = useRoute()
const router = useRouter()

const search = ref('')
const modalOpen = ref(false)
const editing = ref<Branch | null>(null)
const submitting = ref(false)
const modalError = ref('')

onMounted(() => {
  void store.fetchAll()
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return store.branches
  return store.branches.filter(b =>
    b.name.toLowerCase().includes(q) ||
    b.code.toLowerCase().includes(q) ||
    b.location.toLowerCase().includes(q)
  )
})

function companyName(companyId: number): string {
  return store.companies.find(c => c.id === companyId)?.name ?? '—'
}

function openCreate() {
  editing.value = null
  modalError.value = ''
  modalOpen.value = true
}

function openZatca(branch: Branch) {
  void navigateTo({ path: '/admin/zatca', query: { branchId: String(branch.id) } })
}

function openEdit(branch: Branch) {
  editing.value = branch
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

// `/admin/branches?new=1` is the sidebar "Add Branch" entry point.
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

async function handleSave(payload: BranchInput) {
  submitting.value = true
  modalError.value = ''
  try {
    if (editing.value) {
      await store.updateBranch(editing.value.id, payload)
    } else {
      await store.createBranch(payload)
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
            <GitBranch class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('branchesTab') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ filtered.length }} / {{ store.branches.length }} {{ t('items') }}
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
            :disabled="!!store.loadError || !store.company"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t('addBranch') }}</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row gap-2">
        <div class="relative flex-1">
          <Search class="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600 pointer-events-none" />
          <input
            v-model="search"
            type="text"
            :placeholder="t('searchBranches')"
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

        <div class="h-10 px-3 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 sm:w-64 min-w-0">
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
        <table class="w-full min-w-[640px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('codeLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('branchesTab') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('locationLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('companyLabel') }}</th>
              <th class="text-end font-bold px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="branch in filtered" :key="branch.id" class="hover:bg-emerald-50/40 transition-colors">
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-[10px]">
                  {{ branch.code }}
                </span>
              </td>
              <td class="px-4 py-3">
                <div class="font-bold text-slate-800 leading-tight">{{ branch.name }}</div>
                <div class="text-[10px] text-slate-400 font-mono mt-0.5">
                  ID <span class="tabular-nums">{{ branch.id }}</span>
                </div>
              </td>
              <td class="px-4 py-3">
                <span class="inline-flex items-center gap-1.5 text-slate-600 font-semibold">
                  <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span class="truncate">{{ branch.location }}</span>
                </span>
              </td>
              <td class="px-4 py-3 text-slate-600 font-semibold">{{ companyName(branch.company_id) }}</td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    @click="openZatca(branch)"
                    class="h-8 px-2.5 rounded-lg border text-[11px] font-bold transition-colors inline-flex items-center gap-1.5"
                    :class="branch.zatca_unit_id
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-slate-200 text-slate-600 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700'"
                    :title="branch.zatca_unit_id ? `ZATCA unit ${branch.zatca_unit_id}` : t('zatcaTab')"
                  >
                    <ShieldCheck class="w-3.5 h-3.5" />
                    <span class="hidden lg:inline">{{ t('zatcaDeviceBtn') }}</span>
                  </button>
                  <button
                    @click="openEdit(branch)"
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
        <div v-for="branch in filtered" :key="branch.id" class="p-4 space-y-2 active:bg-emerald-50/40 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight truncate">{{ branch.name }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5">{{ branch.code }}</p>
            </div>
            <button
              @click="openEdit(branch)"
              class="shrink-0 p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
              :title="t('editBtn')"
            >
              <Pencil class="w-4 h-4" />
            </button>
          </div>
          <p class="flex items-center gap-1.5 text-[11px] text-slate-500 font-semibold">
            <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span class="truncate">{{ branch.location }}</span>
          </p>
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">
              {{ companyName(branch.company_id) }}
            </span>
            <button
              @click="openZatca(branch)"
              class="h-8 px-2.5 rounded-lg border text-[10px] font-bold transition-colors inline-flex items-center gap-1.5"
              :class="branch.zatca_unit_id
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 text-slate-600'"
              :title="branch.zatca_unit_id ? `ZATCA unit ${branch.zatca_unit_id}` : t('zatcaTab')"
            >
              <ShieldCheck class="w-3.5 h-3.5" />
              <span>{{ t('zatcaDeviceBtn') }}</span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <GitBranch class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ t('emptyBranches') }}</p>
        <p class="text-xs text-slate-400 mt-1">{{ t('emptyBranchesDesc') }}</p>
        <button
          v-if="!store.loadError && store.company"
          @click="openCreate"
          class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t('addBranch') }}</span>
        </button>
      </div>
    </div>

    <BranchFormModal
      :is-open="modalOpen"
      :branch="editing"
      :company="store.company"
      :submitting="submitting"
      :error="modalError"
      @close="closeModal"
      @save="handleSave"
    />
  </div>
</template>
