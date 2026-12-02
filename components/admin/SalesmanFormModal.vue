<script setup lang="ts">
import { X, UserRound, AlertCircle, Save } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Branch, Company, Salesman, SalesmanInput } from '~/types/tenancy'

const props = defineProps<{
  isOpen: boolean
  salesman: Salesman | null
  companies: Company[]
  branches: Branch[]
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: SalesmanInput]
}>()

const { t } = useLanguage()

const form = ref<SalesmanInput>({ company_id: 0, branch_id: 0, code: '', name: '', phone: '' })
const localError = ref('')

const title = computed(() => (props.salesman ? t('editSalesman') : t('addSalesman')))

// A salesman's branch must belong to the selected company.
const companyBranches = computed(() => props.branches.filter(b => b.company_id === form.value.company_id))

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    if (props.salesman) {
      form.value = {
        company_id: props.salesman.company_id,
        branch_id: props.salesman.branch_id,
        code: props.salesman.code,
        name: props.salesman.name,
        phone: props.salesman.phone
      }
      return
    }
    const companyId = props.companies[0]?.id ?? 0
    form.value = {
      company_id: companyId,
      branch_id: props.branches.find(b => b.company_id === companyId)?.id ?? 0,
      code: '',
      name: '',
      phone: ''
    }
  }
)

// The sidebar "Add Salesman" link opens this modal before the API data arrives.
watch(
  () => [props.companies, props.branches] as const,
  ([companies, branches]) => {
    if (!props.isOpen || form.value.company_id) return
    const firstCompany = companies[0]
    if (!firstCompany) return
    form.value.company_id = firstCompany.id
    if (!form.value.branch_id) {
      form.value.branch_id = branches.find(b => b.company_id === firstCompany.id)?.id ?? 0
    }
  }
)

function onCompanyChange() {
  if (!companyBranches.value.some(b => b.id === form.value.branch_id)) {
    form.value.branch_id = companyBranches.value[0]?.id ?? 0
  }
}

function submit() {
  localError.value = ''
  if (!form.value.company_id || !form.value.branch_id) {
    localError.value = t('selectCompanyBranch')
    return
  }
  if (!form.value.code.trim() || !form.value.name.trim() || !form.value.phone.trim()) {
    localError.value = t('requiredFields')
    return
  }
  emit('save', {
    company_id: Number(form.value.company_id),
    branch_id: Number(form.value.branch_id),
    code: form.value.code.trim(),
    name: form.value.name.trim(),
    phone: form.value.phone.trim()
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
              <UserRound class="w-4 h-4" />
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

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('companyLabel') }}</span>
            <select v-model.number="form.company_id" required class="admin-input" @change="onCompanyChange">
              <option :value="0" disabled>{{ t('companyLabel') }}</option>
              <option v-for="option in companies" :key="option.id" :value="option.id">
                {{ option.name }}
              </option>
            </select>
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('branchLabel') }}</span>
            <select v-model.number="form.branch_id" required class="admin-input">
              <option :value="0" disabled>{{ t('branchLabel') }}</option>
              <option v-for="option in companyBranches" :key="option.id" :value="option.id">
                {{ option.code }} — {{ option.name }}
              </option>
            </select>
            <span v-if="companyBranches.length === 0" class="block text-[10px] text-amber-600 font-bold mt-1">
              {{ t('emptyBranches') }}
            </span>
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('codeLabel') }}</span>
            <input v-model="form.code" required maxlength="32" class="admin-input font-mono" placeholder="SM-01" />
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
            <input v-model="form.name" required maxlength="180" class="admin-input" placeholder="Ahmed Ali" />
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('phoneLabel') }}</span>
            <input v-model="form.phone" required maxlength="32" class="admin-input font-mono" dir="ltr" placeholder="+966500000000" />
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
