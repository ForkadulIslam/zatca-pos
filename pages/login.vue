<script setup lang="ts">
import { 
  Store, 
  KeyRound, 
  Mail, 
  Languages, 
  Lock, 
  ArrowRight, 
  ArrowLeft,
  AlertCircle,
  Sparkles
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'

const authStore = useAuthStore()
const { t, currentLang, toggleLanguage, isRtl } = useLanguage()

const activeTab = ref<'pin' | 'email'>('pin')
const pinDigits = ref<string>('')
const email = ref<string>('cashier@bakala.sa')
const password = ref<string>('123456')
const errorMessage = ref<string>('')

function handlePinPress(digit: string) {
  errorMessage.value = ''
  if (digit === 'C') {
    pinDigits.value = ''
    return
  }
  if (digit === 'backspace') {
    pinDigits.value = pinDigits.value.slice(0, -1)
    return
  }
  if (pinDigits.value.length < 4) {
    pinDigits.value += digit
    if (pinDigits.value.length === 4) {
      submitPin()
    }
  }
}

function submitPin() {
  const success = authStore.loginWithPin(pinDigits.value)
  if (success) {
    navigateTo('/')
  } else {
    errorMessage.value = t('invalidPin')
    pinDigits.value = ''
  }
}

function submitEmail() {
  errorMessage.value = ''
  const success = authStore.loginWithEmail(email.value, password.value)
  if (success) {
    navigateTo('/')
  } else {
    errorMessage.value = t('invalidCreds')
  }
}

function quickFillDemo(pin: string) {
  pinDigits.value = pin
  submitPin()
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

        <!-- Mode Tabs -->
        <div class="grid grid-cols-2 gap-1.5 bg-slate-100 p-1.5 rounded-xl mb-6">
          <button
            @click="activeTab = 'pin'; errorMessage = ''"
            class="py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
            :class="activeTab === 'pin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          >
            <KeyRound class="w-3.5 h-3.5" :class="activeTab === 'pin' ? 'text-brand-600' : ''" />
            <span>{{ t('pinTab') }}</span>
          </button>

          <button
            @click="activeTab = 'email'; errorMessage = ''"
            class="py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
            :class="activeTab === 'email' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          >
            <Mail class="w-3.5 h-3.5" :class="activeTab === 'email' ? 'text-brand-600' : ''" />
            <span>{{ t('emailTab') }}</span>
          </button>
        </div>

        <!-- Error Banner -->
        <div 
          v-if="errorMessage" 
          class="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center space-x-2 rtl:space-x-reverse animate-shake"
        >
          <AlertCircle class="w-4 h-4 shrink-0 text-rose-600" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- PIN Screen -->
        <div v-if="activeTab === 'pin'" class="space-y-6">
          <!-- 4-digit indicators -->
          <div class="flex justify-center items-center space-x-4 rtl:space-x-reverse my-2">
            <div 
              v-for="i in 4" 
              :key="i"
              class="w-4 h-4 rounded-full border-2 transition-all duration-200"
              :class="pinDigits.length >= i 
                ? 'bg-brand-600 border-brand-600 scale-125' 
                : 'border-slate-300 bg-slate-100'"
            ></div>
          </div>

          <!-- Touch Numpad Grid -->
          <div class="grid grid-cols-3 gap-2.5 max-w-xs mx-auto">
            <button
              v-for="num in ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'backspace']"
              :key="num"
              @click="handlePinPress(num)"
              class="h-14 rounded-2xl text-lg font-bold border transition-all active:scale-95 flex items-center justify-center font-mono select-none"
              :class="num === 'C' 
                ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' 
                : num === 'backspace' 
                ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 text-base' 
                : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100 shadow-sm'"
            >
              <span v-if="num === 'backspace'">⌫</span>
              <span v-else>{{ num }}</span>
            </button>
          </div>

          <!-- Quick Demo Cashier Access -->
          <div class="pt-3 border-t border-slate-100 text-center">
            <p class="text-[11px] text-slate-400 mb-2">{{ t('demoPinHint') }}</p>
            <div class="flex justify-center gap-2">
              <button
                @click="quickFillDemo('1234')"
                class="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-700 text-xs font-bold transition-colors flex items-center space-x-1 rtl:space-x-reverse"
              >
                <Sparkles class="w-3 h-3 text-brand-600" />
                <span>{{ isRtl ? 'دخول كاشير (1234)' : 'Cashier Demo (1234)' }}</span>
              </button>

              <button
                @click="quickFillDemo('9999')"
                class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold transition-colors"
              >
                <span>{{ isRtl ? 'دخول مشرف (9999)' : 'Manager Demo (9999)' }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Email & Password Form -->
        <form v-else @submit.prevent="submitEmail" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">{{ t('emailLabel') }}</label>
            <div class="relative flex items-center">
              <Mail class="absolute start-3 w-4 h-4 text-slate-400" />
              <input
                v-model="email"
                type="email"
                required
                class="w-full h-11 ps-9 pe-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">{{ t('passwordLabel') }}</label>
            <div class="relative flex items-center">
              <Lock class="absolute start-3 w-4 h-4 text-slate-400" />
              <input
                v-model="password"
                type="password"
                required
                class="w-full h-11 ps-9 pe-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <button
            type="submit"
            class="w-full h-12 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-600/30 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse mt-2"
          >
            <span>{{ t('loginBtn') }}</span>
            <component :is="isRtl ? ArrowLeft : ArrowRight" class="w-4 h-4" />
          </button>

          <p class="text-[11px] text-center text-slate-400 pt-2">{{ t('demoEmailHint') }}</p>
        </form>
      </div>
    </main>

    <!-- Footer -->
    <footer class="w-full max-w-5xl mx-auto text-center text-[11px] text-slate-500 shrink-0">
      <span>Bakala POS • Production-Ready SaaS for Saudi Arabia • ZATCA Ready</span>
    </footer>
  </div>
</template>
