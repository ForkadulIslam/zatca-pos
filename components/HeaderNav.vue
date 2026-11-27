<script setup lang="ts">
import { 
  Store, 
  User, 
  Languages, 
  LogOut, 
  Wifi, 
  Clock, 
  Maximize2,
  Inbox
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { useCartStore } from '~/stores/cart'

const authStore = useAuthStore()
const cartStore = useCartStore()
const { t, currentLang, toggleLanguage, isRtl } = useLanguage()

const currentTime = ref('')

onMounted(() => {
  const updateTime = () => {
    const now = new Date()
    currentTime.value = now.toLocaleTimeString(currentLang.value === 'ar' ? 'ar-SA' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }
  updateTime()
  const interval = setInterval(updateTime, 1000)
  onUnmounted(() => clearInterval(interval))
})

function handleLogout() {
  authStore.logout()
  navigateTo('/login')
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {})
  } else {
    document.exitFullscreen().catch(() => {})
  }
}
</script>

<template>
  <header class="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between shrink-0 shadow-sm select-none">
    <!-- Store & Register Branding -->
    <div class="flex items-center space-x-3 rtl:space-x-reverse">
      <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 flex items-center justify-center text-white shadow-md shadow-brand-500/20">
        <Store class="w-5 h-5" />
      </div>
      <div>
        <div class="flex items-center space-x-2 rtl:space-x-reverse">
          <h1 class="font-bold text-slate-800 text-lg leading-tight">
            {{ isRtl ? 'بقالة الرضا والبركة' : 'Al-Reda Grocery POS' }}
          </h1>
          <span class="text-xs px-2 py-0.5 rounded-full font-medium bg-brand-50 text-brand-700 border border-brand-200">
            {{ t('register') }}
          </span>
        </div>
        <p class="text-xs text-slate-400">
          {{ isRtl ? 'فرع السليمانية - الرياض • رقم ضريبي: 300078912300003' : 'Sulaimaniyah Branch • VAT: 300078912300003' }}
        </p>
      </div>
    </div>

    <!-- Center Info (Held carts & Time) -->
    <div class="hidden md:flex items-center space-x-4 rtl:space-x-reverse">
      <!-- Held orders badge if any -->
      <div 
        v-if="cartStore.heldCarts.length > 0"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold rounded-lg animate-pulse"
      >
        <Inbox class="w-4 h-4 text-amber-600" />
        <span>{{ cartStore.heldCarts.length }} {{ isRtl ? 'فواتير معلقة' : 'Orders Held' }}</span>
      </div>

      <div class="flex items-center space-x-1.5 rtl:space-x-reverse text-xs font-medium text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
        <Clock class="w-3.5 h-3.5 text-slate-400" />
        <span class="tabular-nums font-mono">{{ currentTime }}</span>
      </div>

      <div class="flex items-center space-x-1.5 rtl:space-x-reverse text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-100">
        <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
        <Wifi class="w-3.5 h-3.5" />
        <span>{{ t('online') }}</span>
      </div>
    </div>

    <!-- Actions & Cashier Profile -->
    <div class="flex items-center space-x-2.5 rtl:space-x-reverse">
      <!-- Language Switcher -->
      <button 
        @click="toggleLanguage"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200"
        :title="isRtl ? 'Switch to English' : 'التحويل للعربية'"
      >
        <Languages class="w-4 h-4 text-slate-500" />
        <span>{{ t('switchLang') }}</span>
      </button>

      <!-- Fullscreen button -->
      <button 
        @click="toggleFullscreen"
        class="hidden sm:flex p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
        title="Fullscreen"
      >
        <Maximize2 class="w-4 h-4" />
      </button>

      <!-- Cashier Info -->
      <div v-if="authStore.currentCashier" class="flex items-center space-x-2 rtl:space-x-reverse pl-2 rtl:pl-0 rtl:pr-2 border-l rtl:border-l-0 rtl:border-r border-slate-200">
        <div class="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-700 font-bold text-xs">
          <User class="w-4 h-4 text-slate-600" />
        </div>
        <div class="text-xs hidden lg:block text-start">
          <div class="font-bold text-slate-800 leading-tight">
            {{ isRtl ? authStore.currentCashier.name_ar : authStore.currentCashier.name_en }}
          </div>
          <span class="text-[10px] text-brand-600 font-semibold uppercase tracking-wider">
            {{ authStore.currentCashier.role }}
          </span>
        </div>

        <!-- Logout button -->
        <button 
          @click="handleLogout"
          class="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-100"
          :title="t('logout')"
        >
          <LogOut class="w-4 h-4" />
        </button>
      </div>
    </div>
  </header>
</template>
