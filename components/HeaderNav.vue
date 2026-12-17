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
  Package,
  KeyRound
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { useCartStore } from '~/stores/cart'
import { useTenancyStore } from '~/stores/tenancy'

const authStore = useAuthStore()
const cartStore = useCartStore()
const tenancyStore = useTenancyStore()
const { t, currentLang, toggleLanguage, isRtl } = useLanguage()
const route = useRoute()

/** Company record for the signed-in user. */
const company = computed(() => {
  const companyId = authStore.user?.company_id
  if (!companyId) return tenancyStore.company
  return tenancyStore.companies.find(c => c.id === companyId) ?? null
})

/** Branch record: the salesman's branch, or the first branch of the company admin. */
const branch = computed(() => {
  const user = authStore.user
  if (!user) return null
  if (user.role === 'salesman') {
    return tenancyStore.branches.find(b => b.id === user.branch_id) ?? null
  }
  return tenancyStore.branches.find(b => b.company_id === user.company_id) ?? null
})

const brandTitle = computed(() => {
  const name = company.value?.name?.trim()
  if (name) return name
  return isRtl.value ? 'بقالة الرضا والبركة' : 'Al-Reda Grocery POS'
})

const brandSubtitle = computed(() => {
  const parts: string[] = []
  const branchName = branch.value?.name?.trim()
  const location = branch.value?.location?.trim()
  const vat = company.value?.vat_number?.trim()
  if (branchName) parts.push(location && location !== branchName ? `${branchName} - ${location}` : branchName)
  else if (location) parts.push(location)
  if (vat) parts.push(`${isRtl.value ? 'رقم ضريبي' : 'VAT'}: ${vat}`)
  return parts.join(' • ')
})

const currentTime = ref('')
const userMenuOpen = ref(false)
const userMenuRef = ref<HTMLElement | null>(null)

function closeUserMenu() {
  userMenuOpen.value = false
}

function handleOutsideClick(e: MouseEvent) {
  if (!userMenuOpen.value) return
  const el = userMenuRef.value
  if (el && e.target instanceof Node && !el.contains(e.target)) {
    closeUserMenu()
  }
}

function handleEscape(e: KeyboardEvent) {
  if (e.key === 'Escape') closeUserMenu()
}

// Never leave the info card stuck open across navigation.
watch(() => route.path, closeUserMenu)

onMounted(() => {
  if (!tenancyStore.isLoaded) void tenancyStore.fetchAll()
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
  document.addEventListener('click', handleOutsideClick)
  window.addEventListener('keydown', handleEscape)
  onUnmounted(() => {
    clearInterval(interval)
    document.removeEventListener('click', handleOutsideClick)
    window.removeEventListener('keydown', handleEscape)
  })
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
  <header class="bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 text-white border-b border-white/10 px-2.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 min-w-0 w-full shrink-0 shadow-md select-none">
    <!-- Store & Register Branding -->
    <div class="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
      <div class="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30 ring-1 ring-white/20">
        <Store class="w-4 h-4 sm:w-5 sm:h-5" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <h1 class="font-extrabold text-white text-sm sm:text-lg leading-tight tracking-tight truncate">
            {{ brandTitle }}
          </h1>
          <span class="hidden sm:inline-flex shrink-0 whitespace-nowrap text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            {{ t('register') }}
          </span>
        </div>
        <p v-if="brandSubtitle" class="hidden sm:block text-[11px] text-slate-400 truncate">
          {{ brandSubtitle }}
        </p>
      </div>
    </div>

    <!-- Center Info (Held carts & Time) -->
    <div class="hidden md:flex items-center gap-3">
      <div
        v-if="cartStore.heldCarts.length > 0"
        class="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold rounded-xl animate-pulse"
      >
        <Inbox class="w-4 h-4 text-amber-300" />
        <span>{{ cartStore.heldCarts.length }} {{ isRtl ? 'فواتير معلقة' : 'Orders Held' }}</span>
      </div>

      <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-200 bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 backdrop-blur-sm">
        <Clock class="w-3.5 h-3.5 text-emerald-400" />
        <span class="tabular-nums font-mono">{{ currentTime }}</span>
      </div>

      <div class="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-400/25">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400"></span>
        <Wifi class="w-3.5 h-3.5" />
        <span>{{ t('online') }}</span>
      </div>
    </div>

    <!-- Actions & Cashier Profile -->
    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
      <!-- Mobile Held Orders badge (the full pill only fits on md+) -->
      <div
        v-if="cartStore.heldCarts.length > 0"
        class="md:hidden px-2 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1"
        :title="isRtl ? 'فواتير معلقة' : 'Orders Held'"
      >
        <Inbox class="w-3.5 h-3.5" />
        <span class="tabular-nums font-mono">{{ cartStore.heldCarts.length }}</span>
      </div>

      <!-- Store Management (products & categories) -->
      <NuxtLink
        to="/admin/products"
        class="flex items-center justify-center h-9 sm:h-auto px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-100 bg-white/10 hover:bg-white/20 rounded-xl transition-colors border border-white/15"
        :title="isRtl ? 'إدارة المنتجات والأصناف' : 'Manage products & categories'"
      >
        <Package class="w-4 h-4 text-emerald-400" />
        <span class="hidden lg:inline ms-1.5">{{ isRtl ? 'إدارة' : 'Manage' }}</span>
      </NuxtLink>

      <!-- Change Password (hidden on small screens; it is in the user card) -->
      <NuxtLink
        to="/change-password"
        class="hidden sm:flex items-center justify-center h-9 sm:h-auto px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-100 bg-white/10 hover:bg-white/20 rounded-xl transition-colors border border-white/15"
        :title="t('changePasswordMenu')"
      >
        <KeyRound class="w-4 h-4 text-emerald-400" />
        <span class="hidden lg:inline ms-1.5">{{ t('changePasswordMenu') }}</span>
      </NuxtLink>

      <!-- Language Switcher -->
      <button
        @click="toggleLanguage"
        class="flex items-center justify-center gap-1.5 h-9 sm:h-auto px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-100 bg-white/10 hover:bg-white/20 rounded-xl transition-colors border border-white/15"
        :title="isRtl ? 'Switch to English' : 'التحويل للعربية'"
      >
        <Languages class="w-4 h-4 text-emerald-400" />
        <span class="sm:hidden font-mono text-[11px]">{{ currentLang === 'ar' ? 'EN' : 'AR' }}</span>
        <span class="hidden sm:inline">{{ t('switchLang') }}</span>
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
      <div
        v-if="authStore.user"
        ref="userMenuRef"
        class="flex items-center gap-1.5 sm:gap-2 ps-1.5 sm:ps-2.5 border-s border-white/15 relative"
      >
        <button
          type="button"
          @click="userMenuOpen = !userMenuOpen"
          :aria-expanded="userMenuOpen"
          :aria-label="isRtl ? 'بيانات المستخدم والمتجر' : 'User and store details'"
          class="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/30 border border-emerald-400/30 flex items-center justify-center text-emerald-200 font-bold text-xs"
        >
          <User class="w-4 h-4" />
        </button>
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
          class="w-9 h-9 flex items-center justify-center shrink-0 text-rose-300 hover:text-white hover:bg-rose-500/25 rounded-xl transition-colors border border-transparent hover:border-rose-400/30"
          :title="t('logout')"
        >
          <LogOut class="w-4 h-4" />
        </button>

        <!-- Compact info card for < lg, where the inline name/role is hidden -->
        <div
          v-if="userMenuOpen"
          class="lg:hidden absolute top-full end-0 mt-2 w-60 rounded-2xl bg-slate-900 border border-white/15 shadow-2xl p-3 z-50 text-start"
        >
          <div class="font-bold text-white text-sm truncate">
            {{ authStore.user.name }}
          </div>
          <div class="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mt-0.5">
            {{ authStore.user.role === 'company' ? t('companyRole') : t('salesmanRole') }}
            ·
            <span class="font-mono">{{ authStore.user.role === 'company' ? authStore.user.login_id : authStore.user.code }}</span>
          </div>

          <div class="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5 text-[11px] text-slate-300">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                {{ t('register') }}
              </span>
              <span v-if="brandSubtitle" class="text-slate-400 flex-1 min-w-0 truncate">
                {{ brandSubtitle }}
              </span>
            </div>
            <div class="flex items-center gap-1.5 text-emerald-300 font-bold">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              {{ t('online') }}
            </div>

            <NuxtLink
              to="/change-password"
              class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold text-slate-200 bg-white/10 hover:bg-white/20 transition-colors"
            >
              <KeyRound class="w-3.5 h-3.5 text-emerald-400" />
              <span>{{ t('changePasswordMenu') }}</span>
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>
