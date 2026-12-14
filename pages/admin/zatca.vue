<script setup lang="ts">
import {
  ShieldCheck,
  Link2,
  Unlink,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Hash,
  Building2,
  ArrowLeft,
  GitBranch
} from 'lucide-vue-next'
import { useZatca } from '~/composables/useZatca'
import { useLanguage } from '~/composables/useLanguage'
import { useTenancyStore } from '~/stores/tenancy'

definePageMeta({ layout: 'admin' })

const { t } = useLanguage()
const { apiBase, matchBranch } = useZatca()
const store = useTenancyStore()
const route = useRoute()

const branchId = computed(() => {
  const raw = Number(route.query.branchId)
  return Number.isFinite(raw) && raw > 0 ? raw : null
})

const branch = computed(() => store.branches.find((item) => item.id === branchId.value) ?? null)
const isMatched = computed(() => Boolean(branch.value?.zatca_unit_id))

const branchProductKey = ref('')
const submitting = ref(false)
const error = ref('')
const success = ref('')

const lastMatch = ref<{ custom_id: string | null; vat_number: string | null } | null>(null)

const matchedAtLabel = computed(() => {
  const value = branch.value?.zatca_matched_at
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
})

onMounted(() => {
  void store.fetchAll()
})

async function handleMatch() {
  error.value = ''
  success.value = ''
  if (!branchId.value) {
    error.value = t('zatcaNoBranchDesc')
    return
  }
  if (!branchProductKey.value.trim()) {
    error.value = t('zatcaKeyRequired')
    return
  }
  submitting.value = true
  try {
    const result = await matchBranch(branchId.value, branchProductKey.value)
    lastMatch.value = { custom_id: result.custom_id, vat_number: result.vat_number }
    branchProductKey.value = ''
    success.value = result.message
    await store.fetchAll()
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <ShieldCheck class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('zatcaTab') }}</h2>
          <p class="text-[11px] text-slate-500">{{ branch ? branch.name : t('zatcaSubtitle') }}</p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border"
          :class="isMatched
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-slate-50 text-slate-500 border-slate-200'"
        >
          <component :is="isMatched ? Link2 : Unlink" class="w-3.5 h-3.5" />
          {{ isMatched ? t('zatcaLinked') : t('zatcaNotLinked') }}
        </span>
        <NuxtLink
          to="/admin/branches"
          class="h-9 px-3 rounded-xl border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          <span>{{ t('branchListMenu') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Alerts -->
    <div
      v-if="error"
      class="flex items-start justify-between gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
    >
      <span class="flex items-start gap-2">
        <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
        <span>{{ error }}</span>
      </span>
      <button @click="error = ''" class="p-1 hover:bg-rose-100 rounded-md">✕</button>
    </div>

    <div
      v-if="success"
      class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
    >
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ success }}</span>
    </div>

    <!-- No branch chosen -->
    <div
      v-if="!branch"
      class="bg-white rounded-2xl border border-slate-200/90 shadow-sm py-12 flex flex-col items-center text-center px-4"
    >
      <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
        <GitBranch class="w-8 h-8 stroke-1 text-slate-300" />
      </div>
      <p class="text-sm font-bold text-slate-700">{{ t('zatcaNoBranchTitle') }}</p>
      <p class="text-xs text-slate-400 mt-1 max-w-sm">{{ t('zatcaNoBranchDesc') }}</p>
      <NuxtLink
        to="/admin/branches"
        class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
      >
        <GitBranch class="w-4 h-4" />
        <span>{{ t('branchListMenu') }}</span>
      </NuxtLink>
    </div>

    <template v-else>
      <!-- Branch card -->
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex items-center gap-3 flex-wrap">
        <div class="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
          <Building2 class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <p class="text-sm font-black text-slate-900 truncate">{{ branch.name }}</p>
          <p class="text-[11px] text-slate-500 font-mono">{{ branch.code }} · ID {{ branch.id }}</p>
        </div>
      </div>

      <p class="text-[11px] text-slate-500 px-1">{{ t('zatcaStepHint') }}</p>

      <!-- Step 1: branch product key -->
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-black flex items-center justify-center">1</span>
          <h3 class="text-sm font-black text-slate-900">{{ t('zatcaStepOneTitle') }}</h3>
        </div>

        <div class="space-y-1.5">
          <label for="branch-product-key" class="block text-[11px] font-bold text-slate-600">
            {{ t('branchProductKeyLabel') }}
          </label>
          <input
            id="branch-product-key"
            v-model="branchProductKey"
            type="text"
            dir="ltr"
            autocomplete="off"
            spellcheck="false"
            :placeholder="t('branchProductKeyPlaceholder')"
            class="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400"
            @keyup.enter="handleMatch"
          />
          <p class="text-[10px] text-slate-400 font-mono" dir="ltr">POST {{ apiBase }}/zatca/match-branch</p>
        </div>

        <button
          @click="handleMatch"
          :disabled="submitting"
          class="h-11 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-2"
        >
          <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
          <Link2 v-else class="w-4 h-4" />
          <span>{{ submitting ? t('matching') : t('matchBranchBtn') }}</span>
        </button>
      </div>

      <!-- Step 2: saved device -->
      <div v-if="isMatched" class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-lg bg-emerald-600 text-white text-[11px] font-black flex items-center justify-center">
            <CheckCircle2 class="w-3.5 h-3.5" />
          </span>
          <h3 class="text-sm font-black text-slate-900">{{ t('zatcaUnitStored') }}</h3>
        </div>

        <div class="rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-950 text-white p-4 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p class="text-[10px] font-bold uppercase tracking-widest text-emerald-300/80">{{ t('unitIdLabel') }}</p>
            <p class="text-3xl font-black font-mono tabular-nums">{{ branch.zatca_unit_id }}</p>
          </div>
          <ShieldCheck class="w-10 h-10 text-emerald-400/50" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Building2 class="w-3.5 h-3.5" /> {{ t('branchNameLabel') }}
            </p>
            <p class="mt-1 text-xs font-bold text-slate-800 break-words">{{ branch.name }}</p>
          </div>
          <div v-if="lastMatch?.custom_id" class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-500">{{ t('customIdLabel') }}</p>
            <p class="mt-1 text-xs font-bold text-slate-800 font-mono">{{ lastMatch.custom_id }}</p>
          </div>
          <div v-if="lastMatch?.vat_number" class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Hash class="w-3.5 h-3.5" /> {{ t('vatNumberLabel') }}
            </p>
            <p class="mt-1 text-xs font-bold text-slate-800 font-mono">{{ lastMatch.vat_number }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Link2 class="w-3.5 h-3.5" /> {{ t('branchProductKeyLabel') }}
            </p>
            <p class="mt-1 text-[11px] font-semibold text-slate-600 font-mono break-all" dir="ltr">
              {{ branch.zatca_product_key || '—' }}
            </p>
          </div>
        </div>

        <p class="text-[10px] text-slate-400">{{ t('zatcaMatchedAt') }}: {{ matchedAtLabel }}</p>
      </div>

      <!-- Empty state -->
      <div v-else class="bg-white rounded-2xl border border-slate-200/90 shadow-sm py-12 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <Unlink class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ t('zatcaNotLinkedTitle') }}</p>
        <p class="text-xs text-slate-400 mt-1 max-w-sm">{{ t('zatcaNotLinkedDesc') }}</p>
      </div>
    </template>
  </div>
</template>
