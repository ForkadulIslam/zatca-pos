<script setup lang="ts">
import { Link2, Save, AlertCircle } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import config from '../../account_transaction_type_connection_config.json'

definePageMeta({ layout: 'admin' })

const { t } = useLanguage()

type ConnectionConfig = Record<string, Record<string, string>>

const typedConfig = config as ConnectionConfig
const parents = Object.keys(typedConfig)

const activeParent = ref<string>(parents[0] ?? '')

function selectParent(parent: string) {
  activeParent.value = parent
}

// Form state: parent -> { child: value }
const form = ref<Record<string, Record<string, string>>>({})
for (const parent of parents) {
  form.value[parent] = {}
  for (const child of Object.keys(typedConfig[parent])) {
    form.value[parent][child] = typedConfig[parent]?.[child] ?? ''
  }
}

const submitting = ref(false)
const saved = ref(false)
const localError = ref('')
const isLoading = ref(false)

async function loadLinks() {
  isLoading.value = true
  try {
    const { get } = useApi()
    const data = await get<Record<string, Record<string, string>>>('/account-links')
    for (const parent of parents) {
      if (data?.[parent]) {
        for (const child of Object.keys(form.value[parent])) {
          if (data[parent][child] !== undefined) {
            form.value[parent][child] = data[parent][child]
            if (typedConfig[parent]) typedConfig[parent][child] = data[parent][child]
          }
        }
      }
    }
  } catch (error) {
    // backend may be unavailable; keep defaults
    console.warn('[account-links] load failed:', apiErrorMessage(error))
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadLinks()
})

async function submit() {
  localError.value = ''
  saved.value = false
  submitting.value = true
  try {
    for (const parent of parents) {
      if (!typedConfig[parent]) continue
      for (const child of Object.keys(typedConfig[parent])) {
        typedConfig[parent][child] = form.value[parent]?.[child] ?? ''
      }
    }
    const { put } = useApi()
    await put('/account-links', form.value as Record<string, unknown>)
    saved.value = true
  } catch (error) {
    localError.value = apiErrorMessage(error)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-2">
    <!-- Toolbar -->
    <div class="bg-white rounded-xl border border-slate-200/90 shadow-sm p-2 flex items-center justify-between gap-2 flex-wrap">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <Link2 class="w-4 h-4" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-xs sm:text-sm leading-tight">{{ t('accountLinkTab') }}</h2>
          <p class="text-[10px] text-slate-500">{{ parents.length }} {{ t('items') }}</p>
        </div>
      </div>
    </div>

    <div
      v-if="localError"
      class="flex items-start gap-2 p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold"
    >
      <AlertCircle class="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>{{ localError }}</span>
    </div>

    <div
      v-if="saved"
      class="flex items-start gap-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold"
    >
      <span>{{ t('accountLinkSaved') }}</span>
    </div>

    <form class="flex gap-2 h-[calc(100vh-12rem)] min-h-[420px]" @submit.prevent="submit">
      <!-- Left: parent list -->
      <aside class="w-48 shrink-0 bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-y-auto">
        <ul class="p-1 space-y-0.5">
          <li v-for="parent in parents" :key="parent">
            <button
              type="button"
              class="w-full text-start px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors"
              :class="activeParent === parent
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-slate-700 hover:bg-slate-50'"
              @click="selectParent(parent)"
            >
              {{ parent }}
            </button>
          </li>
        </ul>
      </aside>

      <!-- Right: inputs for active parent -->
      <section class="flex-1 bg-white rounded-xl border border-slate-200/90 shadow-sm flex flex-col min-w-0">
        <div class="px-3 py-2 border-b border-slate-100">
          <h3 class="font-black text-slate-900 text-xs">{{ activeParent }}</h3>
          <p class="text-[10px] text-slate-500">
            {{ Object.keys(typedConfig[activeParent] ?? {}).length }} {{ t('items') }}
          </p>
        </div>

        <div class="flex-1 overflow-y-auto px-3 py-2 space-y-2">
          <div
            v-for="child in Object.keys(typedConfig[activeParent] ?? {})"
            :key="child"
            class="grid grid-cols-[minmax(0,1fr)_minmax(0,3fr)] gap-2 items-center"
          >
            <label :for="`${activeParent}-${child}`" class="text-[11px] font-bold text-slate-700 truncate">
              {{ child }}
            </label>
            <input
              :id="`${activeParent}-${child}`"
              v-model="form[activeParent][child]"
              :name="child"
              type="text"
              class="admin-input text-xs py-1"
              :placeholder="child"
            />
          </div>
        </div>

        <div class="px-3 py-2 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="submit"
            :disabled="submitting"
            class="h-8 px-4 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-1.5"
          >
            <Save class="w-3.5 h-3.5" />
            <span>{{ submitting ? t('saving') : t('save') }}</span>
          </button>
        </div>
      </section>
    </form>
  </div>
</template>
