<script setup lang="ts">
import { X, Tags, AlertCircle, Save } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Category, CategoryInput } from '~/types/product'

const props = defineProps<{
  isOpen: boolean
  category: Category | null
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: CategoryInput]
}>()

const { t, isRtl } = useLanguage()

const form = ref<CategoryInput>({ name_en: '', name_ar: '', icon: '' })
const localError = ref('')

const title = computed(() => (props.category ? t('editCategory') : t('addCategory')))

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    form.value = props.category
      ? {
          name_en: props.category.name_en,
          name_ar: props.category.name_ar,
          icon: props.category.icon ?? ''
        }
      : { name_en: '', name_ar: '', icon: '' }
  }
)

function submit() {
  localError.value = ''
  if (!form.value.name_en.trim() || !form.value.name_ar.trim()) {
    localError.value = isRtl ? 'الاسم بالعربية والإنجليزية مطلوب' : 'Arabic and English names are required'
    return
  }
  emit('save', {
    name_en: form.value.name_en.trim(),
    name_ar: form.value.name_ar.trim(),
    icon: form.value.icon?.trim() || undefined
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
              <Tags class="w-4 h-4" />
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
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
            <input v-model="form.name_en" required maxlength="180" class="admin-input" placeholder="Beverages" />
          </label>
          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameAr') }}</span>
            <input v-model="form.name_ar" required maxlength="180" dir="rtl" class="admin-input" placeholder="مشروبات" />
          </label>
          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('iconLabel') }}</span>
            <input v-model="form.icon" maxlength="60" class="admin-input" placeholder="Coffee" />
            <span class="block text-[10px] text-slate-400 mt-1">
              {{ isRtl ? 'اسم أيقونة من Lucide مثل: Coffee, Milk, Apple' : 'Lucide icon name, e.g. Coffee, Milk, Apple' }}
            </span>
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
