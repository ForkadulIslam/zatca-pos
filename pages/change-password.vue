<script setup lang="ts">
import {
  Store,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Languages,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { apiErrorMessage } from '~/composables/useApi'

const authStore = useAuthStore()
const { t, currentLang, toggleLanguage, isRtl } = useLanguage()

const form = reactive({
  current: '',
  next: '',
  confirm: ''
})
const showPasswords = ref(false)
const isSubmitting = ref(false)
const successMessage = ref('')
const errorMessage = ref('')

const accountName = computed(() => authStore.user?.name ?? '')
const accountId = computed(() => {
  const user = authStore.user
  if (!user) return ''
  return user.role === 'company' ? user.login_id : user.code
})
const roleLabel = computed(() =>
  authStore.user?.role === 'company' ? t('companyRole') : t('salesmanRole')
)

// The page needs a signed-in account: the API updates the token's own row.
onMounted(() => {
  if (!authStore.isAuthenticated) {
    navigateTo('/login', { replace: true })
  }
})

function httpStatus(error: unknown): number | undefined {
  const candidate = error as { statusCode?: number; status?: number }
  return candidate?.statusCode ?? candidate?.status
}

/** Mirrors the backend rules so the cashier sees the error before the request. */
function validate(): string | null {
  if (!form.current || !form.next || !form.confirm) return t('requiredFields')
  if (form.next.length < 8) return t('passwordTooShort')
  if (form.next !== form.confirm) return t('passwordsDoNotMatch')
  if (form.next === form.current) return t('passwordSameAsCurrent')
  return null
}

async function handleSubmit() {
  if (isSubmitting.value) return
  errorMessage.value = ''
  successMessage.value = ''

  const invalid = validate()
  if (invalid) {
    errorMessage.value = invalid
    return
  }

  isSubmitting.value = true
  try {
    await authStore.changePassword(form.current, form.next)
    successMessage.value = t('passwordChanged')
    form.current = ''
    form.next = ''
    form.confirm = ''
  } catch (error) {
    errorMessage.value =
      httpStatus(error) === 401
        ? t('invalidCurrentPassword')
        : apiErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen w-full flex flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white">
    <!-- Top Bar -->
    <header class="flex items-center justify-between w-full max-w-3xl mx-auto px-4 pt-4 sm:pt-6 shrink-0">
      <NuxtLink to="/" class="flex items-center space-x-2 rtl:space-x-reverse group">
        <div class="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center text-white shadow-lg shadow-brand-500/30">
          <Store class="w-5 h-5" />
        </div>
        <div class="text-start">
          <span class="font-bold text-base tracking-tight group-hover:text-emerald-200 transition-colors">{{ t('appName') }}</span>
          <span class="text-[11px] text-slate-400 block">{{ t('appSubtitle') }}</span>
        </div>
      </NuxtLink>

      <button
        type="button"
        @click="toggleLanguage"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700 rounded-xl transition-colors border border-slate-700"
      >
        <Languages class="w-4 h-4 text-brand-400" />
        <span>{{ t('switchLang') }}</span>
      </button>
    </header>

    <!-- Change Password Card -->
    <main class="w-full max-w-md mx-auto my-auto px-4 py-6">
      <div class="bg-white text-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200/20">
        <!-- Card Header -->
        <div class="text-center mb-5">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30 mb-3">
            <KeyRound class="w-6 h-6" />
          </div>
          <h1 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {{ t('changePasswordTitle') }}
          </h1>
          <p class="text-xs text-slate-500 mt-1">{{ t('changePasswordSubtitle') }}</p>
        </div>

        <!-- Signed-in Account -->
        <div
          v-if="authStore.user"
          class="mb-4 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
        >
          <div class="min-w-0 text-start">
            <p class="text-xs font-bold text-slate-800 truncate">{{ accountName }}</p>
            <p class="text-[10px] text-emerald-700 font-bold uppercase tracking-wider truncate">
              {{ roleLabel }} · <span class="font-mono" dir="ltr">{{ accountId }}</span>
            </p>
          </div>
          <ShieldCheck class="w-4 h-4 text-emerald-600 shrink-0" />
        </div>

        <!-- Success Banner -->
        <div
          v-if="successMessage"
          class="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center space-x-2 rtl:space-x-reverse"
        >
          <CheckCircle2 class="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{{ successMessage }}</span>
        </div>

        <!-- Error Banner -->
        <div
          v-if="errorMessage"
          class="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center space-x-2 rtl:space-x-reverse"
        >
          <AlertCircle class="w-4 h-4 shrink-0 text-rose-600" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Form -->
        <form class="space-y-4" @submit.prevent="handleSubmit">
          <div>
            <label for="current-password" class="block text-xs font-bold text-slate-700 mb-1">
              {{ t('currentPasswordLabel') }}
            </label>
            <div class="relative flex items-center">
              <Lock class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="current-password"
                v-model="form.current"
                :type="showPasswords ? 'text' : 'password'"
                required
                maxlength="128"
                autocomplete="current-password"
                dir="ltr"
                :placeholder="t('passwordPlaceholder')"
                :disabled="isSubmitting"
                class="w-full h-11 ps-9 pe-10 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
              <button
                type="button"
                @click="showPasswords = !showPasswords"
                :title="showPasswords ? t('hidePassword') : t('showPassword')"
                :aria-label="showPasswords ? t('hidePassword') : t('showPassword')"
                class="absolute end-2.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              >
                <EyeOff v-if="showPasswords" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label for="new-password" class="block text-xs font-bold text-slate-700 mb-1">
              {{ t('newPasswordLabel') }}
            </label>
            <div class="relative flex items-center">
              <Lock class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="new-password"
                v-model="form.next"
                :type="showPasswords ? 'text' : 'password'"
                required
                minlength="8"
                maxlength="128"
                autocomplete="new-password"
                dir="ltr"
                :placeholder="t('passwordPlaceholder')"
                :disabled="isSubmitting"
                class="w-full h-11 ps-9 pe-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label for="confirm-password" class="block text-xs font-bold text-slate-700 mb-1">
              {{ t('confirmNewPasswordLabel') }}
            </label>
            <div class="relative flex items-center">
              <Lock class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="confirm-password"
                v-model="form.confirm"
                :type="showPasswords ? 'text' : 'password'"
                required
                minlength="8"
                maxlength="128"
                autocomplete="new-password"
                dir="ltr"
                :placeholder="t('passwordPlaceholder')"
                :disabled="isSubmitting"
                class="w-full h-11 ps-9 pe-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full h-12 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-600/30 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse mt-2"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? t('changingPassword') : t('changePasswordBtn') }}</span>
          </button>

          <NuxtLink
            to="/"
            class="w-full h-10 flex items-center justify-center space-x-1.5 rtl:space-x-reverse text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
          >
            <component :is="isRtl ? ArrowRight : ArrowLeft" class="w-4 h-4" />
            <span>{{ t('back') }}</span>
          </NuxtLink>
        </form>
      </div>
    </main>

    <!-- Footer -->
    <footer class="w-full max-w-3xl mx-auto text-center text-[11px] text-slate-500 pb-4 shrink-0">
      <span>{{ currentLang === 'ar' ? 'Advance ERP • نظام سحابي جاهز للسعودية • متوافق مع زاتكا' : 'Advance ERP • Production-Ready SaaS for Saudi Arabia • ZATCA Ready' }}</span>
    </footer>
  </div>
</template>
