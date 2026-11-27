import { defineStore } from 'pinia'
import type { Cashier } from '~/types/auth'

export const useAuthStore = defineStore('auth', () => {
  const currentCashier = ref<Cashier | null>({
    id: 'csh-01',
    name_en: 'Ahmed Al-Otaibi',
    name_ar: 'أحمد العتيبي',
    email: 'cashier@bakala.sa',
    role: 'cashier',
    pin: '1234',
    branch_name_en: 'Sulaimaniyah Branch',
    branch_name_ar: 'فرع السليمانية',
    register_no: 'REG-01'
  })

  const isAuthenticated = computed(() => !!currentCashier.value)

  function loginWithPin(pin: string): boolean {
    if (pin === '1234') {
      currentCashier.value = {
        id: 'csh-01',
        name_en: 'Ahmed Al-Otaibi',
        name_ar: 'أحمد العتيبي',
        email: 'cashier@bakala.sa',
        role: 'cashier',
        pin: '1234',
        branch_name_en: 'Sulaimaniyah Branch',
        branch_name_ar: 'فرع السليمانية',
        register_no: 'REG-01'
      }
      return true
    } else if (pin === '9999') {
      currentCashier.value = {
        id: 'mgr-01',
        name_en: 'Sultan Al-Ghamdi (Manager)',
        name_ar: 'سلطان الغامدي (مشرف)',
        email: 'manager@bakala.sa',
        role: 'manager',
        pin: '9999',
        branch_name_en: 'Sulaimaniyah Branch',
        branch_name_ar: 'فرع السليمانية',
        register_no: 'REG-01'
      }
      return true
    }
    return false
  }

  function loginWithEmail(email: string, pass: string): boolean {
    if (email && pass.length >= 4) {
      currentCashier.value = {
        id: 'csh-01',
        name_en: 'Ahmed Al-Otaibi',
        name_ar: 'أحمد العتيبي',
        email: email,
        role: 'cashier',
        pin: '1234',
        branch_name_en: 'Sulaimaniyah Branch',
        branch_name_ar: 'فرع السليمانية',
        register_no: 'REG-01'
      }
      return true
    }
    return false
  }

  function logout() {
    currentCashier.value = null
  }

  return {
    currentCashier,
    isAuthenticated,
    loginWithPin,
    loginWithEmail,
    logout
  }
})
