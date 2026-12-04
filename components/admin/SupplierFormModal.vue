<script setup lang="ts">
import { X, Truck, AlertCircle, Save } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Supplier, SupplierInput } from '~/types/supplier'

const props = defineProps<{
  isOpen: boolean
  supplier: Supplier | null
  submitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: SupplierInput]
}>()

const { t } = useLanguage()

type SupplierForm = Omit<SupplierInput, 'phone' | 'email'> & {
  phone: string
  email: string
}

const emptyForm = (): SupplierForm => ({
  supplier_code: '',
  name: '',
  vat_number: '',
  crn: '',
  street: '',
  building: '',
  city: '',
  city_subdivision: '',
  postal: '',
  plot: '',
  phone: '',
  email: ''
})

const form = ref<SupplierForm>(emptyForm())
const localError = ref('')

const title = computed(() => (props.supplier ? t('editSupplier') : t('addSupplier')))

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    if (props.supplier) {
      const supplier = props.supplier
      form.value = {
        supplier_code: supplier.supplier_code,
        name: supplier.name,
        vat_number: supplier.vat_number,
        crn: supplier.crn,
        street: supplier.street,
        building: supplier.building,
        city: supplier.city,
        city_subdivision: supplier.city_subdivision,
        postal: supplier.postal,
        plot: supplier.plot,
        phone: supplier.phone ?? '',
        email: supplier.email ?? ''
      }
      return
    }
    form.value = emptyForm()
  }
)

const requiredFields: Array<keyof SupplierForm> = [
  'supplier_code',
  'name',
  'vat_number',
  'crn',
  'street',
  'building',
  'city',
  'city_subdivision',
  'postal',
  'plot'
]

function submit() {
  localError.value = ''
  if (requiredFields.some(field => !String(form.value[field]).trim())) {
    localError.value = t('requiredFields')
    return
  }
  // Blank optional fields are sent as `null` so the API clears them.
  emit('submit', {
    supplier_code: form.value.supplier_code.trim(),
    name: form.value.name.trim(),
    vat_number: form.value.vat_number.trim(),
    crn: form.value.crn.trim(),
    street: form.value.street.trim(),
    building: form.value.building.trim(),
    city: form.value.city.trim(),
    city_subdivision: form.value.city_subdivision.trim(),
    postal: form.value.postal.trim(),
    plot: form.value.plot.trim(),
    phone: form.value.phone.trim() || null,
    email: form.value.email.trim() || null
  })
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm">
      <div class="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Truck class="w-4 h-4" />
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
            v-if="localError || errorMessage"
            class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ localError || errorMessage }}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('supplierCodeLabel') }}</span>
              <input v-model="form.supplier_code" required maxlength="40" class="admin-input font-mono" dir="ltr" placeholder="SUP-001" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('supplierNameLabel') }}</span>
              <input v-model="form.name" required maxlength="180" class="admin-input" placeholder="ABC Supplies Co." />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('vatNumberLabel') }}</span>
              <input v-model="form.vat_number" required maxlength="15" class="admin-input font-mono" dir="ltr" placeholder="314374460800003" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('crnLabel') }}</span>
              <input v-model="form.crn" required maxlength="20" class="admin-input font-mono" dir="ltr" placeholder="1010123456" />
            </label>

            <label class="block sm:col-span-2">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('streetLabel') }}</span>
              <input v-model="form.street" required maxlength="180" class="admin-input" placeholder="King Fahd Road" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('buildingLabel') }}</span>
              <input v-model="form.building" required maxlength="20" class="admin-input font-mono" dir="ltr" placeholder="1234" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('plotLabel') }}</span>
              <input v-model="form.plot" required maxlength="20" class="admin-input font-mono" dir="ltr" placeholder="0000" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('cityLabel') }}</span>
              <input v-model="form.city" required maxlength="120" class="admin-input" placeholder="Riyadh" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('citySubdivisionLabel') }}</span>
              <input v-model="form.city_subdivision" required maxlength="120" class="admin-input" placeholder="Al Olaya" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('postalLabel') }}</span>
              <input v-model="form.postal" required maxlength="20" class="admin-input font-mono" dir="ltr" placeholder="12211" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('phoneLabel') }}</span>
              <input v-model="form.phone" maxlength="32" class="admin-input font-mono" dir="ltr" placeholder="+966500000000" />
            </label>

            <label class="block sm:col-span-2">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('emailLabel') }}</span>
              <input v-model="form.email" type="email" maxlength="180" class="admin-input" dir="ltr" placeholder="accounts@example.com" />
            </label>
          </div>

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
              class="h-10 px-5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-sky-600/25 hover:from-sky-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-2"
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
