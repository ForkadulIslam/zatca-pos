<script setup lang="ts">
import {
  Plus,
  BookOpen,
  AlertTriangle,
  RefreshCw,
  ChevronRight
} from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import { useAccountStore } from '~/stores/accounts'
import AccountFormModal from '~/components/admin/AccountFormModal.vue'
import type { Account, AccountInput } from '~/types/account'

definePageMeta({ layout: 'admin' })

const store = useAccountStore()
const { t } = useLanguage()
const route = useRoute()
const router = useRouter()

const modalOpen = ref(false)
const submitting = ref(false)
const modalError = ref('')

onMounted(() => {
  void store.fetchAccounts()
})

// Codes are hierarchical prefixes, so plain string order is tree order.
const accounts = computed(() =>
  [...store.accounts].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
)

function indent(level: number): string {
  return `${(level - 1) * 1.25}rem`
}

// Code length of the parent for each child level (codes are prefix-concatenated).
const PARENT_CODE_LENGTH: Record<number, number> = { 2: 1, 3: 2, 4: 4 }

const collapsedCodes = ref<Set<string>>(new Set())

/** Codes of rows that have at least one child in the current list. */
const parentCodes = computed(() => {
  const codes = new Set<string>()
  for (const account of accounts.value) {
    const length = PARENT_CODE_LENGTH[account.level]
    if (length) codes.add(account.code.slice(0, length))
  }
  return codes
})

// A parent always precedes its descendants in code order, so one pass can hide
// a collapsed parent's whole subtree.
const visibleAccounts = computed(() => {
  const hidden = new Set<string>()
  const visible: Account[] = []
  for (const account of accounts.value) {
    const length = PARENT_CODE_LENGTH[account.level]
    const parentCode = length ? account.code.slice(0, length) : ''
    if (parentCode && (hidden.has(parentCode) || collapsedCodes.value.has(parentCode))) {
      hidden.add(account.code)
      continue
    }
    visible.push(account)
  }
  return visible
})

function hasChildren(account: Account): boolean {
  return parentCodes.value.has(account.code)
}

function isCollapsed(account: Account): boolean {
  return collapsedCodes.value.has(account.code)
}

function toggleCollapsed(account: Account) {
  const next = new Set(collapsedCodes.value)
  if (next.has(account.code)) next.delete(account.code)
  else next.add(account.code)
  collapsedCodes.value = next
}

function openCreate() {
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
  clearNewQuery()
}

// `/admin/accounts?new=1` is the sidebar "Add Account" entry point.
watch(
  () => route.query.new,
  (value) => {
    if (value === '1') {
      openCreate()
    } else if (modalOpen.value && !submitting.value) {
      modalOpen.value = false
    }
  },
  { immediate: true }
)

async function handleSave(payload: AccountInput) {
  submitting.value = true
  modalError.value = ''
  try {
    const created = await store.createAccount(payload)
    // Expand any collapsed ancestor so the new row is actually visible.
    const next = new Set(collapsedCodes.value)
    for (const [level, length] of Object.entries(PARENT_CODE_LENGTH)) {
      if (Number(level) <= created.level) next.delete(created.code.slice(0, length))
    }
    collapsedCodes.value = next
    modalOpen.value = false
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
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <BookOpen class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('accountsTab') }}</h2>
          <p class="text-[11px] text-slate-500">{{ accounts.length }} {{ t('items') }}</p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button
          @click="store.refreshAccounts()"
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
          <span>{{ t('addAccount') }}</span>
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

    <!-- Account tree -->
    <div v-if="accounts.length > 0" class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden sm:grid grid-cols-[minmax(0,1fr)_90px] gap-3 px-4 py-2.5 border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <span>{{ t('accountNameLabel') }}</span>
        <span class="text-center">{{ t('levelLabel') }}</span>
      </div>

      <div
        v-for="account in visibleAccounts"
        :key="account.id"
        class="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_90px] items-center gap-3 px-4 py-2 border-b border-slate-50 last:border-b-0"
        :class="account.level === 1 ? 'bg-slate-50/60' : 'hover:bg-emerald-50/40'"
      >
        <div class="min-w-0 flex items-center gap-2" :style="{ paddingInlineStart: indent(account.level) }">
          <button
            v-if="hasChildren(account)"
            type="button"
            @click="toggleCollapsed(account)"
            class="shrink-0 w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
            :title="isCollapsed(account) ? t('expandTree') : t('collapseTree')"
          >
            <ChevronRight
              class="w-3.5 h-3.5 transition-transform"
              :class="isCollapsed(account) ? '' : 'rotate-90'"
            />
          </button>
          <span v-else class="shrink-0 w-5" />
          <span
            class="shrink-0 font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded-md border"
            :class="account.level === 1
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-slate-100 text-slate-600 border-slate-200'"
          >
            {{ account.code }}
          </span>
          <span
            class="truncate text-xs"
            :class="account.level === 1 ? 'font-black text-slate-900' : 'font-semibold text-slate-700'"
          >
            {{ account.account }}
          </span>
        </div>

        <div class="flex justify-end sm:justify-center">
          <span class="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-500">
            {{ t('levelLabel') }} {{ account.level }}
          </span>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else-if="!store.isLoading" class="bg-white rounded-2xl border border-slate-200/90 shadow-sm py-16 flex flex-col items-center text-center px-4">
      <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
        <BookOpen class="w-8 h-8 stroke-1 text-slate-300" />
      </div>
      <p class="text-sm font-bold text-slate-700">{{ t('emptyAccounts') }}</p>
      <p class="text-xs text-slate-400 mt-1">{{ t('emptyAccountsDesc') }}</p>
      <button
        v-if="!store.loadError"
        @click="openCreate"
        class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
      >
        <Plus class="w-4 h-4" />
        <span>{{ t('addAccount') }}</span>
      </button>
    </div>

    <AccountFormModal
      :is-open="modalOpen"
      :accounts="accounts"
      :submitting="submitting"
      :error="modalError"
      @close="closeModal"
      @save="handleSave"
    />
  </div>
</template>
