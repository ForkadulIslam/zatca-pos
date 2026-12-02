<script setup lang="ts">
import { X, GitBranch, AlertCircle, Save, Building2 } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Branch, BranchInput, Company } from '~/types/tenancy'

const props = defineProps<{
  isOpen: boolean
  branch: Branch | null
  company: Company | null
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: BranchInput]
}>()

const { t } = useLanguage()

const form = ref<BranchInput>({ company_id: 0, code: '', name: '', location: '' })
const localError = ref('')

const title = computed(() => (props.branch ? t('editBranch') : t('addBranch')))

function defaultCompanyId() {
  return props.branch?.company_id ?? props.company?.id ?? 0
}

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    form.value = props.branch
      ? {
          company_id: props.branch.company_id,
          code: props.branch.code,
          name: props.branch.name,
          location: props.branch.location
        }
      : {
          company_id: defaultCompanyId(),
          code: '',
          name: '',
          location: ''
        }
  }
)

// The sidebar "Add Branch" link opens this modal before the API data arrives.
watch(
  () => props.company,
  (company) => {
    if (!props.isOpen || form.value.company_id || !company) return
    form.value.company_id = company.id
  }
)

function submit() {
  localError.value = ''
  if (!form.value.company_id) {
    localError.value = t('companyRequired')
    return
  }
  if (!form.value.code.trim() || !form.value.name.trim() || !form.value.location.trim()) {
    localError.value = t('requiredFields')
    return
  }
  emit('save', {
    company_id: Number(form.value.company_id),
    code: form.value.code.trim(),
    name: form.value.name.trim(),
    location: form.value.location.trim()
  })
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm">
      <div class="w-full max-w-lg max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
              <GitBranch class="w-4 h-4" />
            </div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base">{{ title }}</h2>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <form class="flex-1 overflow-y-auto px-5 py-4 space-y-3" @submit.prevent="submit">
          <div
            v-if="localError || error"
            class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ localError || error }}</span>
          </div>

          <div class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('companyLabel') }}</span>
            <div class="admin-input flex items-center gap-2 bg-slate-50 text-slate-700 cursor-default">
              <Building2 class="w-4 h-4 shrink-0 text-emerald-600" />
              <span class="font-bold truncate">{{ company?.name ?? '—' }}</span>
            </div>
          </div>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('codeLabel') }}</span>
            <input v-model="form.code" required maxlength="32" class="admin-input font-mono" placeholder="JD-01" />
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
            <input v-model="form.name" required maxlength="180" class="admin-input" placeholder="Jeddah Branch" />
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('locationLabel') }}</span>
            <input v-model="form.location" required maxlength="255" class="admin-input" placeholder="Jeddah - Al Rawdah" />
          </label>

          <div class="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              @click="emit('close')"
              class="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              {{ t('cancel') }}
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              <Save class="w-4 h-4" />
              <span>{{ submitting ? t('saving') : t('save') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
