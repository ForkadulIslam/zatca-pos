<script setup lang="ts">
import {
  Building2,
  Save,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  X
} from 'lucide-vue-next'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import type { Company, CompanyInput } from '~/types/tenancy'

definePageMeta({ layout: 'admin' })

const store = useTenancyStore()
const { t } = useLanguage()

const submitting = ref(false)
const pageError = ref('')
const saved = ref(false)

function emptyForm(): CompanyInput {
  return {
    name: '',
    vat_number: '',
    crn: '',
    phone: '',
    custom_id: '',
    model: '',
    industry: '',
    city: '',
    city_subdivision: '',
    street: '',
    building: '',
    postal: '',
    plot: ''
  }
}

const form = ref<CompanyInput>(emptyForm())

function toForm(company: Company): CompanyInput {
  return {
    name: company.name,
    vat_number: company.vat_number,
    crn: company.crn,
    phone: company.phone ?? '',
    custom_id: company.custom_id,
    model: company.model,
    industry: company.industry,
    city: company.city,
    city_subdivision: company.city_subdivision,
    street: company.street,
    building: company.building,
    postal: company.postal,
    plot: company.plot
  }
}

onMounted(() => {
  void store.fetchAll()
})

watch(
  () => store.company,
  (company) => {
    form.value = company ? toForm(company) : emptyForm()
  },
  { immediate: true }
)

const lastUpdated = computed(() => {
  const value = store.company?.updated_at
  if (!value) return '—'
  return new Date(value).toLocaleString()
})

async function save() {
  const company = store.company
  if (!company) return
  submitting.value = true
  pageError.value = ''
  saved.value = false
  try {
    await store.updateCompany(company.id, {
      name: form.value.name.trim(),
      vat_number: form.value.vat_number.trim(),
      crn: form.value.crn.trim(),
      phone: form.value.phone.trim() || null,
      custom_id: form.value.custom_id.trim(),
      model: form.value.model.trim(),
      industry: form.value.industry.trim(),
      city: form.value.city.trim(),
      city_subdivision: form.value.city_subdivision.trim(),
      street: form.value.street.trim(),
      building: form.value.building.trim(),
      postal: form.value.postal.trim(),
      plot: form.value.plot.trim()
    })
    saved.value = true
  } catch (error) {
    pageError.value = apiErrorMessage(error)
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
          <Building2 class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('companyTab') }}</h2>
          <p class="text-[11px] text-slate-500">{{ t('companySubtitle') }}</p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <span v-if="store.company" class="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2">
          ID
          <span class="font-mono text-slate-800 tabular-nums">{{ store.company.id }}</span>
        </span>
        <button
          @click="store.refresh()"
          :disabled="store.isLoading"
          class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
          :title="t('refresh')"
        >
          <RefreshCw class="w-4 h-4" :class="store.isLoading ? 'animate-spin' : ''" />
          <span class="hidden sm:inline">{{ t('refresh') }}</span>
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
      class="flex items-start justify-between gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
    >
      <span class="flex items-start gap-2">
        <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
        <span>{{ pageError }}</span>
      </span>
      <button @click="pageError = ''" class="p-1 hover:bg-rose-100 rounded-md">
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <div
      v-if="saved"
      class="flex items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold"
    >
      <span class="flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 shrink-0" />
        <span>{{ t('companySaved') }}</span>
      </span>
      <button @click="saved = false" class="p-1 hover:bg-emerald-100 rounded-md">
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Company form (update only: the company record is created once) -->
    <form
      v-if="store.company"
      class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden"
      @submit.prevent="save"
    >
      <div class="px-4 sm:px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <p class="text-[11px] font-bold text-slate-500">
          {{ t('lastUpdated') }}: <span class="font-mono text-slate-700">{{ lastUpdated }}</span>
        </p>
        <p class="text-[10px] font-mono text-slate-400">{{ store.company.custom_id }}</p>
      </div>

      <div class="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label class="block lg:col-span-2">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
          <input v-model="form.name" required maxlength="180" class="admin-input" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('vatNumberLabel') }}</span>
          <input v-model="form.vat_number" required maxlength="15" class="admin-input font-mono" dir="ltr" />
        </label>

        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('crnLabel') }}</span>
          <input v-model="form.crn" required maxlength="20" class="admin-input font-mono" dir="ltr" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('phoneLabel') }}</span>
          <input v-model="form.phone" maxlength="32" class="admin-input font-mono" dir="ltr" placeholder="+966500000000" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('customIdLabel') }}</span>
          <input v-model="form.custom_id" required maxlength="64" class="admin-input font-mono" dir="ltr" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('modelLabel') }}</span>
          <input v-model="form.model" required maxlength="180" class="admin-input" />
        </label>

        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('industryLabel') }}</span>
          <input v-model="form.industry" required maxlength="180" class="admin-input" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('cityLabel') }}</span>
          <input v-model="form.city" required maxlength="120" class="admin-input" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('citySubdivisionLabel') }}</span>
          <input v-model="form.city_subdivision" required maxlength="120" class="admin-input" />
        </label>

        <label class="block lg:col-span-2">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('streetLabel') }}</span>
          <input v-model="form.street" required maxlength="180" class="admin-input" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('buildingLabel') }}</span>
          <input v-model="form.building" required maxlength="20" class="admin-input font-mono" dir="ltr" />
        </label>

        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('postalLabel') }}</span>
          <input v-model="form.postal" required maxlength="20" class="admin-input font-mono" dir="ltr" />
        </label>
        <label class="block">
          <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('plotLabel') }}</span>
          <input v-model="form.plot" required maxlength="20" class="admin-input font-mono" dir="ltr" />
        </label>
      </div>

      <div class="px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end">
        <button
          type="submit"
          :disabled="submitting || store.isLoading"
          class="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-2"
        >
          <Save class="w-4 h-4" />
          <span>{{ submitting ? t('saving') : t('saveCompany') }}</span>
        </button>
      </div>
    </form>

    <!-- No company record yet -->
    <div
      v-else-if="!store.isLoading && !store.loadError"
      class="bg-white rounded-2xl border border-slate-200/90 shadow-sm py-16 flex flex-col items-center text-center px-4"
    >
      <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
        <Building2 class="w-8 h-8 stroke-1 text-slate-300" />
      </div>
      <p class="text-sm font-bold text-slate-700">{{ t('noCompany') }}</p>
      <p class="text-xs text-slate-400 mt-1">{{ t('noCompanyDesc') }}</p>
    </div>
  </div>
</template>
