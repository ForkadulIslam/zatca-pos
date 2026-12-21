<script setup lang="ts">
import {
  Store,
  UserRound,
  Building2,
  Languages,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Loader2,
  Hash
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { apiErrorMessage } from '~/composables/useApi'

const authStore = useAuthStore()
const { t, toggleLanguage, isRtl } = useLanguage()

type LoginTab = 'salesman' | 'company'

const activeTab = ref<LoginTab>('salesman')
const salesmanForm = reactive({
  code: '',
  password: ''
})
const companyForm = reactive({
  login_id: '',
  password: ''
})
const showPassword = ref(false)
const errorMessage = ref('')

function switchTab(tab: LoginTab) {
  if (authStore.isSubmitting) return
  activeTab.value = tab
  errorMessage.value = ''
  showPassword.value = false
}

async function handleSubmit() {
  errorMessage.value = ''

  if (activeTab.value === 'salesman') {
    const code = salesmanForm.code.trim()
    if (!code || !salesmanForm.password) {
      errorMessage.value = t('requiredFields')
      return
    }
    try {
      await authStore.loginSalesman({
        code,
        password: salesmanForm.password
      })
      await navigateTo('/admin/dashboard', { replace: true })
    } catch (error) {
      errorMessage.value = apiErrorMessage(error)
    }
    return
  }

  const loginId = companyForm.login_id.trim()
  if (!loginId || !companyForm.password) {
    errorMessage.value = t('requiredFields')
    return
  }
  try {
    await authStore.loginCompany({
      login_id: loginId,
      password: companyForm.password
    })
    await navigateTo('/admin/dashboard', { replace: true })
  } catch (error) {
    errorMessage.value = apiErrorMessage(error)
  }
}
</script>

<template>
  <div class="h-screen w-screen flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white p-4 sm:p-6 overflow-y-auto">
    <!-- Top Bar -->
    <header class="flex items-center justify-between w-full max-w-5xl mx-auto shrink-0">
      <div class="flex items-center space-x-2 rtl:space-x-reverse">
        <div class="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center text-white shadow-lg shadow-brand-500/30">
          <Store class="w-5 h-5" />
        </div>
        <div>
          <span class="font-bold text-base tracking-tight">{{ t('appName') }}</span>
          <span class="text-[11px] text-slate-400 block">{{ t('appSubtitle') }}</span>
        </div>
      </div>

      <!-- Language Toggle -->
      <button
        type="button"
        @click="toggleLanguage"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700 rounded-xl transition-colors border border-slate-700"
      >
        <Languages class="w-4 h-4 text-brand-400" />
        <span>{{ t('switchLang') }}</span>
      </button>
    </header>

    <!-- Main Login Card -->
    <main class="w-full max-w-md mx-auto my-auto py-6">
      <div class="bg-white text-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200/20">
        <!-- Card Header -->
        <div class="text-center mb-6">
          <h2 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {{ t('loginTitle') }}
          </h2>
          <p class="text-xs text-slate-500 mt-1">
            {{ t('loginSubtitle') }}
          </p>
        </div>

        <!-- Account Type Tabs -->
        <div class="grid grid-cols-2 gap-1.5 bg-slate-100 p-1.5 rounded-xl mb-6">
          <button
            type="button"
            @click="switchTab('salesman')"
            class="py-2.5 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
            :class="activeTab === 'salesman' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          >
            <UserRound class="w-3.5 h-3.5" :class="activeTab === 'salesman' ? 'text-brand-600' : ''" />
            <span>{{ t('salesmanLoginTab') }}</span>
          </button>

          <button
            type="button"
            @click="switchTab('company')"
            class="py-2.5 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
            :class="activeTab === 'company' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          >
            <Building2 class="w-3.5 h-3.5" :class="activeTab === 'company' ? 'text-brand-600' : ''" />
            <span>{{ t('companyLoginTab') }}</span>
          </button>
        </div>

        <!-- Error Banner -->
        <div
          v-if="errorMessage"
          class="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center space-x-2 rtl:space-x-reverse"
        >
          <AlertCircle class="w-4 h-4 shrink-0 text-rose-600" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Login Form -->
        <form @submit.prevent="handleSubmit" class="space-y-4">
          <!-- Salesman Code -->
          <div v-if="activeTab === 'salesman'">
            <label for="salesman-code" class="block text-xs font-bold text-slate-700 mb-1">
              {{ t('salesmanCodeLabel') }}
            </label>
            <div class="relative flex items-center">
              <Hash class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="salesman-code"
                v-model="salesmanForm.code"
                type="text"
                required
                maxlength="32"
                autocomplete="username"
                dir="ltr"
                :placeholder="t('salesmanCodePlaceholder')"
                :disabled="authStore.isSubmitting"
                class="w-full h-11 ps-9 pe-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
            </div>
          </div>

          <!-- Company Admin Login ID -->
          <div v-else>
            <label for="company-login-id" class="block text-xs font-bold text-slate-700 mb-1">
              {{ t('companyLoginIdLabel') }}
            </label>
            <div class="relative flex items-center">
              <Building2 class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="company-login-id"
                v-model="companyForm.login_id"
                type="text"
                required
                maxlength="64"
                autocomplete="username"
                dir="ltr"
                :placeholder="t('companyLoginIdPlaceholder')"
                :disabled="authStore.isSubmitting"
                class="w-full h-11 ps-9 pe-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
            </div>
          </div>

          <!-- Password -->
          <div>
            <label for="login-password" class="block text-xs font-bold text-slate-700 mb-1">
              {{ t('passwordLabel') }}
            </label>
            <div class="relative flex items-center">
              <Lock class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                v-if="activeTab === 'salesman'"
                id="login-password"
                v-model="salesmanForm.password"
                :type="showPassword ? 'text' : 'password'"
                required
                maxlength="128"
                autocomplete="current-password"
                dir="ltr"
                :placeholder="t('passwordPlaceholder')"
                :disabled="authStore.isSubmitting"
                class="w-full h-11 ps-9 pe-10 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
              <input
                v-else
                id="login-password"
                v-model="companyForm.password"
                :type="showPassword ? 'text' : 'password'"
                required
                maxlength="128"
                autocomplete="current-password"
                dir="ltr"
                :placeholder="t('passwordPlaceholder')"
                :disabled="authStore.isSubmitting"
                class="w-full h-11 ps-9 pe-10 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 transition-all disabled:opacity-60"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                :title="showPassword ? t('hidePassword') : t('showPassword')"
                :aria-label="showPassword ? t('hidePassword') : t('showPassword')"
                class="absolute end-2.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              >
                <EyeOff v-if="showPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            :disabled="authStore.isSubmitting"
            class="w-full h-12 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-600/30 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse mt-2"
          >
            <Loader2 v-if="authStore.isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ authStore.isSubmitting ? t('signingIn') : t('loginBtn') }}</span>
            <component v-if="!authStore.isSubmitting" :is="isRtl ? ArrowLeft : ArrowRight" class="w-4 h-4" />
          </button>

          <p class="text-[11px] text-center text-slate-400 pt-2">
            {{ activeTab === 'salesman' ? t('salesmanLoginHint') : t('companyLoginHint') }}
          </p>
        </form>
      </div>
    </main>

    <!-- Footer -->
    <footer class="w-full max-w-5xl mx-auto text-center text-[11px] text-slate-500 shrink-0">
      <span>Advance ERP • Production-Ready SaaS for Saudi Arabia • ZATCA Ready</span>
    </footer>
  </div>
</template>
