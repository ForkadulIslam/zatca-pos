<script setup lang="ts">
import { ShieldAlert, ShieldCheck, ShieldQuestion, X } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { PurchaseReturn } from '~/types/purchase'

const props = defineProps<{ purchaseReturn: PurchaseReturn }>()

const { t } = useLanguage()
const isOpen = ref(false)

const state = computed<'verified' | 'failed' | 'pending'>(() => {
  if (props.purchaseReturn.zatca_status === 'VERIFIED') return 'verified'
  if (props.purchaseReturn.zatca_status === 'FAILED') return 'failed'
  return 'pending'
})

const badgeClass = computed(() => {
  if (state.value === 'verified') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (state.value === 'failed') return 'bg-rose-50 text-rose-700 border-rose-200'
  return 'bg-slate-50 text-slate-500 border-slate-200'
})

const icon = computed(() => {
  if (state.value === 'verified') return ShieldCheck
  if (state.value === 'failed') return ShieldAlert
  return ShieldQuestion
})

const label = computed(() => {
  if (state.value === 'verified') return t('zatcaVerified')
  if (state.value === 'failed') return t('zatcaVerifyFailed')
  return t('zatcaNotSent')
})

const message = computed(() => props.purchaseReturn.zatca_message ?? t('zatcaNoMessage'))

function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}
</script>

<template>
  <div class="inline-flex">
    <button
      type="button"
      class="w-6 h-6 rounded-md border inline-flex items-center justify-center transition-colors hover:brightness-95"
      :class="badgeClass"
      :title="`${label} - ${t('zatcaBadgeHint')}`"
      @click="isOpen = true"
    >
      <component :is="icon" class="w-3.5 h-3.5" />
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4"
        @click.self="isOpen = false"
      >
        <div class="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('zatcaStatusTitle') }}</p>
              <p class="font-black text-slate-900 text-sm font-mono break-all" dir="ltr">{{ purchaseReturn.return_number }}</p>
            </div>
            <button
              type="button"
              class="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 inline-flex items-center justify-center shrink-0"
              :title="t('cancel')"
              @click="isOpen = false"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <span
            class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-bold text-[10px]"
            :class="badgeClass"
          >
            <component :is="icon" class="w-3.5 h-3.5" />
            <span>{{ label }}</span>
          </span>

          <p v-if="purchaseReturn.zatca_verified_at" class="text-[11px] text-slate-500 font-semibold">
            {{ formatDate(purchaseReturn.zatca_verified_at) }}
          </p>

          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400 pt-1">{{ t('zatcaStatusMessage') }}</p>
          <p class="text-xs text-slate-700 break-words bg-slate-50 border border-slate-200 rounded-lg p-2 max-h-48 overflow-y-auto" dir="ltr">
            {{ message }}
          </p>
        </div>
      </div>
    </Teleport>
  </div>
</template>
