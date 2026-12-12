<script setup lang="ts">
import { X, Scale, AlertCircle, Save } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Unit, UnitInput } from '~/types/product'

const props = defineProps<{
  isOpen: boolean
  unit: Unit | null
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: UnitInput]
}>()

const { t, isRtl } = useLanguage()

const form = ref<UnitInput>({
  code: '',
  name_en: '',
  name_ar: '',
  allow_fraction: false
})
const localError = ref('')

const title = computed(() => (props.unit ? t('editUnit') : t('addUnit')))

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    form.value = props.unit
      ? {
          code: props.unit.code,
          name_en: props.unit.name_en,
          name_ar: props.unit.name_ar,
          allow_fraction: props.unit.allow_fraction
        }
      : { code: '', name_en: '', name_ar: '', allow_fraction: false }
  }
)

function submit() {
  localError.value = ''
  const code = form.value.code.trim().toUpperCase()
  const nameEn = form.value.name_en.trim()
  const nameAr = form.value.name_ar.trim()
  if (!code || !nameEn || !nameAr) {
    localError.value = isRtl.value
      ? 'الرمز والاسمان بالإنجليزية والعربية مطلوبة'
      : 'Code, English name, and Arabic name are required'
    return
  }
  emit('save', {
    code,
    name_en: nameEn,
    name_ar: nameAr,
    allow_fraction: Boolean(form.value.allow_fraction)
  })
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm">
      <div class="w-full max-w-md flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div class="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
              <Scale class="w-4 h-4" />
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

        <form class="px-5 py-4 space-y-3" @submit.prevent="submit">
          <div
            v-if="localError || error"
            class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ localError || error }}</span>
          </div>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('unitCodeLabel') }}</span>
            <input
              v-model="form.code"
              required
              maxlength="32"
              dir="ltr"
              class="admin-input font-mono uppercase"
              placeholder="CTN"
            />
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
            <input v-model="form.name_en" required maxlength="64" class="admin-input" placeholder="Carton" />
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameAr') }}</span>
            <input v-model="form.name_ar" required maxlength="64" dir="rtl" class="admin-input" placeholder="كرتون" />
          </label>

          <label class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              v-model="form.allow_fraction"
              type="checkbox"
              class="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <div>
              <span class="block text-xs font-bold text-slate-700">{{ t('allowFractionLabel') }}</span>
              <span class="block text-[10px] text-slate-400 mt-0.5">{{ t('allowFractionHint') }}</span>
            </div>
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
