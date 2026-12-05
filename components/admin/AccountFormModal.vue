<script setup lang="ts">
import { X, BookOpen, AlertCircle, Save } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Account, AccountInput } from '~/types/account'

const props = defineProps<{
  isOpen: boolean
  accounts: Account[]
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: AccountInput]
}>()

const { t, isRtl } = useLanguage()

const form = ref<{ code: string; name: string; parent_id: number | null }>({
  code: '',
  name: '',
  parent_id: null
})
const localError = ref('')

// Only levels 1–3 can have children; a level-4 account is a leaf.
const parentOptions = computed(() =>
  [...props.accounts]
    .filter(account => account.level < 4)
    .sort((a, b) => a.code.localeCompare(b.code))
)

const selectedParent = computed(
  () => parentOptions.value.find(account => account.id === form.value.parent_id) ?? null
)

const nextLevel = computed(() => (selectedParent.value ? selectedParent.value.level + 1 : 1))

// Indent the options so the tree shape is readable inside the select.
function optionLabel(account: Account): string {
  return `${'\u00A0\u00A0'.repeat(account.level - 1)}${account.code} — ${account.account}`
}

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    form.value = { code: '', name: '', parent_id: null }
  }
)

// Picking a parent prefills its code so the child code is built by appending.
watch(
  () => form.value.parent_id,
  (id) => {
    const parent = parentOptions.value.find(account => account.id === id)
    form.value.code = parent ? parent.code : ''
  }
)

function submit() {
  localError.value = ''
  const code = form.value.code.trim()
  const name = form.value.name.trim()

  if (!code || !name) {
    localError.value = t('requiredFields')
    return
  }
  if (!/^\d+$/.test(code)) {
    localError.value = isRtl.value ? 'رمز الحساب يجب أن يحتوي أرقاماً فقط' : 'Account code must contain digits only'
    return
  }
  const parent = selectedParent.value
  if (parent && (!code.startsWith(parent.code) || code.length <= parent.code.length)) {
    localError.value = isRtl.value
      ? `الرمز يجب أن يبدأ برمز الحساب الأب (${parent.code}) ويكون أطول منه`
      : `Code must start with the parent code (${parent.code}) and be longer`
    return
  }

  emit('save', {
    code,
    name,
    parent_id: form.value.parent_id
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
              <BookOpen class="w-4 h-4" />
            </div>
            <div>
              <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('addAccount') }}</h2>
              <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                {{ t('levelLabel') }} {{ nextLevel }}
              </p>
            </div>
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
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('parentAccountLabel') }}</span>
            <select v-model="form.parent_id" class="admin-input">
              <option :value="null">{{ t('noParentLevel1') }}</option>
              <option v-for="account in parentOptions" :key="account.id" :value="account.id">
                {{ optionLabel(account) }}
              </option>
            </select>
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('accountCodeLabel') }}</span>
            <input
              v-model="form.code"
              required
              inputmode="numeric"
              maxlength="16"
              class="admin-input font-mono"
              :placeholder="selectedParent ? selectedParent.code + '…' : '1'"
            />
            <span class="block text-[10px] text-slate-400 mt-1">
              {{ t('accountCodeHint') }}
            </span>
          </label>

          <label class="block">
            <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('accountNameLabel') }}</span>
            <input v-model="form.name" required maxlength="150" class="admin-input" :placeholder="isRtl ? 'مثال: النقدية' : 'e.g. Cash Accounts'" />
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
