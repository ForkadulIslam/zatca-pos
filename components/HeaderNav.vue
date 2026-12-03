<script setup lang="ts">
import {
  Store,
  User,
  Languages,
  LogOut,
  Wifi,
  Clock,
  Maximize2,
  Inbox,
  Package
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
  <header class="bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 text-white border-b border-white/10 px-4 py-2.5 flex items-center justify-between shrink-0 shadow-md select-none">
    <!-- Store & Register Branding -->
    <div class="flex items-center space-x-3 rtl:space-x-reverse">
      <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30 ring-1 ring-white/20">
        <Store class="w-5 h-5" />
      </div>
      <div>
        <div class="flex items-center space-x-2 rtl:space-x-reverse">
          <h1 class="font-extrabold text-white text-base sm:text-lg leading-tight tracking-tight">
            {{ isRtl ? 'بقالة الرضا والبركة' : 'Al-Reda Grocery POS' }}
          </h1>
          <span class="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            {{ t('register') }}
          </span>
        </div>
        <p class="text-[11px] text-slate-400">
          {{ isRtl ? 'فرع السليمانية - الرياض • رقم ضريبي: 300078912300003' : 'Sulaimaniyah Branch • VAT: 300078912300003' }}
        </p>
      </div>
    </div>

    <!-- Center Info (Held carts & Time) -->
    <div class="hidden md:flex items-center space-x-3 rtl:space-x-reverse">
      <div
        v-if="cartStore.heldCarts.length > 0"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold rounded-xl animate-pulse"
      >
        <Inbox class="w-4 h-4 text-amber-300" />
        <span>{{ cartStore.heldCarts.length }} {{ isRtl ? 'فواتير معلقة' : 'Orders Held' }}</span>
      </div>

      <div class="flex items-center space-x-1.5 rtl:space-x-reverse text-xs font-semibold text-slate-200 bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 backdrop-blur-sm">
        <Clock class="w-3.5 h-3.5 text-emerald-400" />
        <span class="tabular-nums font-mono">{{ currentTime }}</span>
      </div>

      <div class="flex items-center space-x-1.5 rtl:space-x-reverse text-xs font-semibold text-emerald-300 bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-400/25">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400"></span>
        <Wifi class="w-3.5 h-3.5" />
        <span>{{ t('online') }}</span>
      </div>
    </div>

    <!-- Actions & Cashier Profile -->
    <div class="flex items-center space-x-2 rtl:space-x-reverse">
      <!-- Store Management (products & categories) -->
      <NuxtLink
        to="/admin/products"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 text-xs font-bold text-slate-100 bg-white/10 hover:bg-white/20 rounded-xl transition-colors border border-white/15"
        :title="isRtl ? 'إدارة المنتجات والأصناف' : 'Manage products & categories'"
      >
        <Package class="w-4 h-4 text-emerald-400" />
        <span class="hidden lg:inline">{{ isRtl ? 'إدارة' : 'Manage' }}</span>
      </NuxtLink>

      <!-- Language Switcher -->
      <button
        @click="toggleLanguage"
        class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 text-xs font-bold text-slate-100 bg-white/10 hover:bg-white/20 rounded-xl transition-colors border border-white/15"
        :title="isRtl ? 'Switch to English' : 'التحويل للعربية'"
      >
        <Languages class="w-4 h-4 text-emerald-400" />
        <span>{{ t('switchLang') }}</span>
      </button>

      <!-- Fullscreen button -->
      <button
        @click="toggleFullscreen"
        class="hidden sm:flex p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors border border-white/10"
        title="Fullscreen"
      >
        <Maximize2 class="w-4 h-4" />
      </button>

      <!-- Authenticated User Info -->
      <div v-if="authStore.user" class="flex items-center space-x-2.5 rtl:space-x-reverse ps-2.5 border-s border-white/15">
        <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/30 border border-emerald-400/30 flex items-center justify-center text-emerald-200 font-bold text-xs">
          <User class="w-4 h-4" />
        </div>
        <div class="text-xs hidden lg:block text-start">
          <div class="font-bold text-white leading-tight">
            {{ authStore.user.name }}
          </div>
          <span class="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
            {{ authStore.user.role === 'company' ? t('companyRole') : t('salesmanRole') }}
            ·
            <span class="font-mono">{{ authStore.user.role === 'company' ? authStore.user.login_id : authStore.user.code }}</span>
          </span>
        </div>

        <!-- Logout button -->
        <button
          @click="handleLogout"
          class="p-2 text-rose-300 hover:text-white hover:bg-rose-500/25 rounded-xl transition-colors border border-transparent hover:border-rose-400/30"
          :title="t('logout')"
        >
          <LogOut class="w-4 h-4" />
        </button>
      </div>
    </div>
  </header>
</template>
