<script setup lang="ts">
import {
  Store,
  Package,
  Languages,
  LogOut,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ListOrdered,
  PlusCircle,
  FolderPlus,
  LayoutList,
  ChevronDown,
  ShoppingCart,
  User,
  Building2,
  Users,
  Truck,
  Monitor,
  FileBarChart,
  KeyRound,
  BookOpen,
  Link2,
  Receipt,
  RotateCcw,
  Scale,
  Boxes,
  PackagePlus,
  ShoppingBag,
  ClipboardList,
  LayoutDashboard,
  FileText
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'

const authStore = useAuthStore()
const { t, dir, currentLang, toggleLanguage, isRtl } = useLanguage()
const route = useRoute()

useHead({
  htmlAttrs: {
    dir: computed(() => dir.value),
    lang: computed(() => currentLang.value)
  }
})

onMounted(() => {
  if (!authStore.isAuthenticated) {
    navigateTo('/login')
  }
  syncViewport()
  window.addEventListener('resize', syncViewport)
})

onUnmounted(() => {
  window.removeEventListener('resize', syncViewport)
})

const isMobile = ref(false)
const sidebarOpen = ref(false)
const collapsed = ref(false)
const showSupport = ref(false)
type NavGroup = 'pos' | 'products' | 'business' | 'purchase' | 'accountPayable' | 'accountReceivable' | 'generalLedger' | 'invoiceSale' | 'reports'
const openGroup = ref<NavGroup | null>(null)
const posGroupOpen = computed(() => openGroup.value === 'pos')
const productsGroupOpen = computed(() => openGroup.value === 'products')
const businessGroupOpen = computed(() => openGroup.value === 'business')
const purchaseGroupOpen = computed(() => openGroup.value === 'purchase')
const accountPayableGroupOpen = computed(() => openGroup.value === 'accountPayable')
const accountReceivableGroupOpen = computed(() => openGroup.value === 'accountReceivable')
const generalLedgerGroupOpen = computed(() => openGroup.value === 'generalLedger')
const invoiceSaleGroupOpen = computed(() => openGroup.value === 'invoiceSale')
const reportGroupOpen = computed(() => openGroup.value === 'reports')

function toggleGroup(group: NavGroup) {
  openGroup.value = openGroup.value === group ? null : group
}

function syncViewport() {
  isMobile.value = window.innerWidth < 1024
  if (!isMobile.value) sidebarOpen.value = false
}

function toggleSidebar() {
  if (isMobile.value) {
    sidebarOpen.value = !sidebarOpen.value
  } else {
    collapsed.value = !collapsed.value
  }
}

watch(() => route.fullPath, () => {
  if (isMobile.value) sidebarOpen.value = false
})

const pageTitle = computed(() => {
  if (route.path.startsWith('/admin/dashboard')) {
    return t('dashboard')
  }
  if (route.path.startsWith('/admin/products')) {
    return route.query.new === '1' ? t('addProduct') : t('productsTab')
  }
  if (route.path.startsWith('/admin/categories')) {
    return route.query.new === '1' ? t('addCategory') : t('categoriesTab')
  }
  if (route.path.startsWith('/admin/units')) {
    return route.query.new === '1' ? t('addUnit') : t('unitsTab')
  }
  if (route.path.startsWith('/admin/stock')) {
    return t('stockTab')
  }
  if (route.path.startsWith('/admin/purchase-returns')) {
    return t('purchaseReturnListTitle')
  }
  if (route.path.startsWith('/admin/purchase-return')) {
    return t('purchaseReturnTitle')
  }
  if (route.path.startsWith('/admin/purchases')) {
    return t('purchaseListTitle')
  }
  if (route.path.startsWith('/admin/purchase')) {
    return route.query.edit ? t('editPurchaseTitle') : t('newPurchaseMenu')
  }
  if (route.path.startsWith('/admin/company')) {
    return t('companyTab')
  }
  if (route.path.startsWith('/admin/branches')) {
    return route.query.new === '1' ? t('addBranch') : t('branchesTab')
  }
  if (route.path.startsWith('/admin/salesmen')) {
    return route.query.new === '1' ? t('addSalesman') : t('salesmenTab')
  }
  if (route.path.startsWith('/admin/customers')) {
    return route.query.new === '1' ? t('addCustomer') : t('customersTab')
  }
  if (route.path.startsWith('/admin/suppliers')) {
    return route.query.new === '1' ? t('addSupplier') : t('suppliersTab')
  }
  if (route.path.startsWith('/admin/accounts')) {
    return route.query.new === '1' ? t('addAccount') : t('accountsTab')
  }
  if (route.path.startsWith('/admin/account-link')) {
    return t('accountLinkTab')
  }
  if (route.path.startsWith('/admin/receipt-voucher')) {
    return t('receiptVoucherTab')
  }
  if (route.path.startsWith('/admin/payment-voucher')) {
    return t('paymentVoucherTab')
  }
  if (route.path.startsWith('/admin/customer-opening-balance')) {
    return t('customerOpeningBalanceTab')
  }
  if (route.path.startsWith('/admin/supplier-opening-balance')) {
    return t('supplierOpeningBalanceTab')
  }
  if (route.path.startsWith('/admin/zatca')) {
    return t('zatcaTab')
  }
  if (route.path.startsWith('/admin/pos-report')) {
    return t('dailyPosReportTitle')
  }
  if (route.path.startsWith('/admin/day-wise-report')) {
    return t('dayWiseReportTitle')
  }
  if (route.path.startsWith('/admin/sales-with-vat-report')) {
    return t('salesVatReportTitle')
  }
  if (route.path.startsWith('/admin/pos-return-invoices')) {
    return t('posReturnInvoiceListTitle')
  }
  if (route.path.startsWith('/admin/pos-return-invoice')) {
    return t('posReturnInvoiceMenu')
  }
  if (route.path.startsWith('/admin/quotations')) {
    return t('quotationListTitle') || 'Quotations'
  }
  if (route.path.startsWith('/admin/quotation')) {
    return t('quotationTab')
  }
  if (route.path.startsWith('/admin/erp-invoices')) {
    return t('erpInvoiceListTitle') || 'ERP Invoices'
  }
  if (route.path.startsWith('/admin/return-invoices')) {
    return t('returnInvoiceListTitle')
  }
  if (route.path.startsWith('/admin/return-invoice')) {
    return t('returnInvoiceTab')
  }
  if (route.path.startsWith('/admin/erp-invoice')) {
    return t('erpInvoiceTab')
  }
  return t('manage')
})

const catalogItems = computed(() => [
  { to: '/admin/products?new=1', label: t('addProductMenu'), icon: PlusCircle, view: 'new', target: 'products' },
  { to: '/admin/products', label: t('productListMenu'), icon: ListOrdered, view: 'list', target: 'products' },
  { to: '/admin/categories?new=1', label: t('addCategoryMenu'), icon: FolderPlus, view: 'new', target: 'categories' },
  { to: '/admin/categories', label: t('categoryListMenu'), icon: LayoutList, view: 'list', target: 'categories' },
  { to: '/admin/units?new=1', label: t('addUnitMenu'), icon: PlusCircle, view: 'new', target: 'units' },
  { to: '/admin/units', label: t('unitListMenu'), icon: Scale, view: 'list', target: 'units' },
  { to: '/admin/stock', label: t('stockMenu'), icon: Boxes, view: 'list', target: 'stock' }
])

const purchaseItems = computed(() => [
  { to: '/admin/purchase', label: t('newPurchaseMenu'), icon: PackagePlus, path: '/admin/purchase' },
  { to: '/admin/purchases', label: t('purchaseListMenu'), icon: ClipboardList, path: '/admin/purchases' },
  { to: '/admin/purchase-return', label: t('purchaseReturnMenu'), icon: RotateCcw, path: '/admin/purchase-return' },
  { to: '/admin/purchase-returns', label: t('purchaseReturnListMenu'), icon: FileBarChart, path: '/admin/purchase-returns' }
])

const businessItems = computed(() => [
  { to: '/admin/company', label: t('companyMenu'), icon: Building2, view: 'list', target: 'company' },
  { to: '/admin/branches', label: t('branchListMenu'), icon: LayoutList, view: 'list', target: 'branches' },
  { to: '/admin/branches?new=1', label: t('addBranchMenu'), icon: PlusCircle, view: 'new', target: 'branches' },
  //{ to: '/admin/salesmen', label: t('salesmanListMenu'), icon: LayoutList, view: 'list', target: 'salesmen' },
  //{ to: '/admin/salesmen?new=1', label: t('addSalesmanMenu'), icon: PlusCircle, view: 'new', target: 'salesmen' },
])

const generalLedgerItems = computed(() => [
  { to: '/admin/accounts', label: t('accountListMenu'), icon: BookOpen, view: 'list', target: 'accounts' },
  { to: '/admin/accounts?new=1', label: t('addAccountMenu'), icon: PlusCircle, view: 'new', target: 'accounts' },
  { to: '/admin/account-link', label: t('accountLinkMenu'), icon: Link2, view: 'list', target: 'account-link' },
  { to: '/admin/receipt-voucher', label: t('receiptVoucherMenu'), icon: Receipt, view: 'list', target: 'receipt-voucher' },
  { to: '/admin/payment-voucher', label: t('paymentVoucherMenu'), icon: Receipt, view: 'list', target: 'payment-voucher' },
  { to: '/admin/customer-statement', label: t('customerStatementMenu'), icon: FileBarChart, view: 'list', target: 'customer-statement' },
  { to: '/admin/customer-opening-balance', label: t('customerOpeningBalanceMenu'), icon: PlusCircle, view: 'list', target: 'customer-opening-balance' },
  { to: '/admin/supplier-opening-balance', label: t('supplierOpeningBalanceMenu'), icon: PlusCircle, view: 'list', target: 'supplier-opening-balance' }
])

const accountPayableItems = computed(() => [
  { to: '/admin/suppliers', label: t('supplierListMenu'), icon: Truck, view: 'list', target: 'suppliers' },
  { to: '/admin/suppliers?new=1', label: t('addSupplierMenu'), icon: PlusCircle, view: 'new', target: 'suppliers' }
])

const accountReceivableItems = computed(() => [
  { to: '/admin/customers', label: t('customersTab'), icon: Users, view: 'list', target: 'customers' },
  { to: '/admin/customers?new=1', label: t('addCustomerMenu'), icon: PlusCircle, view: 'new', target: 'customers' }
])

const posItems = computed(() => [
  { to: '/', label: t('posOnScreenMenu'), icon: Monitor, path: '/' },
  { to: '/admin/pos-report', label: t('dailyPosReportMenu'), icon: FileBarChart, path: '/admin/pos-report' },
  { to: '/admin/pos-return-invoice', label: t('posReturnInvoiceMenu'), icon: RotateCcw, path: '/admin/pos-return-invoice' },
  { to: '/admin/pos-return-invoices', label: t('posReturnInvoiceListMenu'), icon: FileBarChart, path: '/admin/pos-return-invoices' }
])

const invoiceSaleItems = computed(() => [
  { to: '/admin/erp-invoice', label: t('erpInvoiceMenu'), icon: Receipt, path: '/admin/erp-invoice' },
  { to: '/admin/erp-invoices', label: t('erpInvoiceListMenu') || 'ERP Invoices', icon: FileBarChart, path: '/admin/erp-invoices' },
  { to: '/admin/quotation', label: t('quotationMenu'), icon: FileText, path: '/admin/quotation' },
  { to: '/admin/quotations', label: t('quotationListMenu'), icon: FileBarChart, path: '/admin/quotations' },
  { to: '/admin/return-invoice', label: t('returnInvoiceMenu'), icon: RotateCcw, path: '/admin/return-invoice' },
  { to: '/admin/return-invoices', label: t('returnInvoiceListMenu'), icon: FileBarChart, path: '/admin/return-invoices' }
])

const reportItems = computed(() => [
  { to: '/admin/day-wise-report', label: t('dayWiseReportMenu'), icon: FileBarChart, path: '/admin/day-wise-report' },
  { to: '/admin/sales-with-vat-report', label: t('salesVatReportMenu'), icon: FileBarChart, path: '/admin/sales-with-vat-report' }
])

const inReports = computed(() =>
  route.path.startsWith('/admin/day-wise-report') ||
  route.path.startsWith('/admin/sales-with-vat-report')
)

const inCatalog = computed(() =>
  route.path.startsWith('/admin/products') ||
  route.path.startsWith('/admin/categories') ||
  route.path.startsWith('/admin/units') ||
  route.path.startsWith('/admin/stock')
)

const inPurchase = computed(() =>
  route.path.startsWith('/admin/purchase')
)

const inAccountPayable = computed(() =>
  route.path.startsWith('/admin/suppliers')
)

const inAccountReceivable = computed(() =>
  route.path.startsWith('/admin/customers')
)

const inGeneralLedger = computed(() =>
  route.path.startsWith('/admin/accounts') ||
  route.path.startsWith('/admin/account-link') ||
  route.path.startsWith('/admin/receipt-voucher') ||
  route.path.startsWith('/admin/payment-voucher') ||
  route.path.startsWith('/admin/customer-statement') ||
  route.path.startsWith('/admin/customer-opening-balance') ||
  route.path.startsWith('/admin/supplier-opening-balance')
)

const inBusiness = computed(() =>
  route.path.startsWith('/admin/company') ||
  route.path.startsWith('/admin/branches') ||
  route.path.startsWith('/admin/salesmen') ||
  route.path.startsWith('/admin/zatca')
)

const inPos = computed(() =>
  route.path.startsWith('/admin/pos-report') ||
  route.path.startsWith('/admin/pos-return-invoice')
)

const inInvoiceSale = computed(() =>
  route.path.startsWith('/admin/erp-invoice') ||
  route.path.startsWith('/admin/return-invoice') ||
  route.path.startsWith('/admin/quotation')
)



function isNavActive(item: { view: string, target: string }) {
  if (route.path !== `/admin/${item.target}`) return false
  const isNew = route.query.new === '1'
  return item.view === 'new' ? isNew : !isNew
}

function handleLogout() {
  authStore.logout()
  navigateTo('/login')
}
</script>

<template>
  <div class="h-[var(--app-h)] w-full flex overflow-hidden bg-slate-100">
    <!-- Mobile backdrop -->
    <div
      v-if="sidebarOpen"
      class="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
      @click="sidebarOpen = false"
    />

    <!-- Sidebar -->
    <aside
      class="fixed inset-y-0 start-0 z-50 flex w-72 shrink-0 flex-col h-full overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-emerald-950 border-e border-white/10 shadow-2xl shadow-slate-950/40 transition-all duration-300 ease-in-out lg:static lg:z-auto lg:translate-x-0 lg:shadow-none"
      :class="[
        sidebarOpen ? 'visible translate-x-0' : (isRtl ? 'invisible translate-x-full' : 'invisible -translate-x-full'),
        collapsed ? 'lg:invisible lg:w-0 lg:border-e-0 lg:opacity-0 lg:pointer-events-none' : 'lg:visible lg:w-72 lg:opacity-100'
      ]"
    >
      <!-- Brand -->
      <div class="h-14 sm:h-16 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 border-b border-white/10">
        <NuxtLink to="/admin/products" class="flex items-center gap-2.5 min-w-0 group">
          <div class="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/30 ring-1 ring-white/20">
            <Store class="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <p class="font-extrabold text-white text-xs leading-tight truncate">{{ t('manage') }}</p>
            <p class="text-[9px] font-bold uppercase tracking-widest text-emerald-300/80 truncate">{{ t('appName') }}</p>
          </div>
        </NuxtLink>

        <button
          class="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          :title="t('closeMenu')"
          @click="sidebarOpen = false"
        >
          <X class="w-4 h-4" />
        </button>
        <button
          class="hidden lg:inline-flex p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          :title="t('toggleSidebar')"
          @click="collapsed = true"
        >
          <PanelLeftClose class="w-4 h-4" />
        </button>
      </div>

      <!-- Navigation -->
      <nav class="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        <p class="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          {{ t('catalog') }}
        </p>

        <!-- Dashboard menu -->
        <div class="pt-1">
          <NuxtLink
            to="/admin/dashboard"
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="route.path.startsWith('/admin/dashboard')
              ? 'text-white bg-white/10'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'"
          >
            <LayoutDashboard class="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{{ t('dashboard') }}</span>
          </NuxtLink>
        </div>

        <!-- Business setup group (company, branches, salesmen) -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inBusiness ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('business')"
            :aria-expanded="businessGroupOpen"
          >
            <Building2 class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('business') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="businessGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="businessGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in businessItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="isNavActive(item)
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <!-- Invoice Sale group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inInvoiceSale ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('invoiceSale')"
            :aria-expanded="invoiceSaleGroupOpen"
          >
            <Receipt class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('invoiceSale') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="invoiceSaleGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="invoiceSaleGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in invoiceSaleItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="route.path === item.path
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <!-- POS group: hidden for ClientNaifSetup - uncomment this block to show the POS menu again
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inPos ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('pos')"
            :aria-expanded="posGroupOpen"
          >
            <ShoppingCart class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('navPos') }}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/25 font-bold">
              {{ t('online') }}
            </span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="posGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="posGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in posItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="route.path === item.path
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>
        -->

        <!-- Products group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inCatalog ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('products')"
            :aria-expanded="productsGroupOpen"
          >
            <Package class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('productsTab') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="productsGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="productsGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in catalogItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="isNavActive(item)
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <!-- Purchase group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inPurchase ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('purchase')"
            :aria-expanded="purchaseGroupOpen"
          >
            <ShoppingBag class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('purchaseMenu') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="purchaseGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="purchaseGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in purchaseItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="route.path === item.path
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <!-- Account Payable group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inAccountPayable ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('accountPayable')"
            :aria-expanded="accountPayableGroupOpen"
          >
            <Truck class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('accountPayableMenu') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="accountPayableGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="accountPayableGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in accountPayableItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="isNavActive(item)
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <!-- Account Receivable group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inAccountReceivable ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('accountReceivable')"
            :aria-expanded="accountReceivableGroupOpen"
          >
            <Users class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('accountReceivableMenu') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="accountReceivableGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="accountReceivableGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in accountReceivableItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="isNavActive(item)
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <!-- General Ledger group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inGeneralLedger ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('generalLedger')"
            :aria-expanded="generalLedgerGroupOpen"
          >
            <BookOpen class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('generalLedgerMenu') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="generalLedgerGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="generalLedgerGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in generalLedgerItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="isNavActive(item)
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        

        <!-- Reports group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-colors"
            :class="inReports ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="toggleGroup('reports')"
            :aria-expanded="reportGroupOpen"
          >
            <FileBarChart class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('reportsMenu') }}</span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="reportGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="reportGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in reportItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border"
                  :class="route.path === item.path
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

      </nav>

      <!-- Footer -->
      <div class="shrink-0 p-2.5 border-t border-white/10 space-y-2">
        <!-- Back to POS: hidden for ClientNaifSetup - uncomment this block to show it again
        <NuxtLink
          to="/"
          class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/25 transition-colors"
        >
          <component :is="isRtl ? ArrowRight : ArrowLeft" class="w-4 h-4 shrink-0" />
          <span>{{ t('backToPos') }}</span>
        </NuxtLink>
        -->

        <NuxtLink
          to="/change-password"
          class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
        >
          <KeyRound class="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{{ t('changePasswordMenu') }}</span>
        </NuxtLink>

        <div v-if="authStore.user" class="flex items-center gap-2.5 px-2 py-1.5">
          <div class="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/30 border border-emerald-400/30 flex items-center justify-center text-emerald-200">
            <User class="w-4 h-4" />
          </div>
          <div class="min-w-0 text-start">
            <p class="text-xs font-bold text-white leading-tight truncate">
              {{ authStore.user.name }}
            </p>
            <p class="text-[10px] text-emerald-400 font-bold uppercase tracking-wider truncate">
              {{ authStore.user.role === 'company' ? t('companyRole') : t('salesmanRole') }}
              ·
              <span class="font-mono">{{ authStore.user.role === 'company' ? authStore.user.login_id : authStore.user.code }}</span>
            </p>
          </div>
        </div>
      </div>
    </aside>

    <!-- Content column -->
    <div class="flex-1 flex flex-col min-w-0 h-full">
      <header class="shrink-0 h-14 sm:h-16 bg-white border-b border-slate-200 px-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 shadow-sm">
        <div class="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            class="p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 transition-colors shrink-0"
            :title="t('toggleSidebar')"
            :aria-label="t('toggleSidebar')"
            @click="toggleSidebar"
          >
            <Menu v-if="isMobile" class="w-4 h-4" />
            <component v-else :is="collapsed ? PanelLeftOpen : PanelLeftClose" class="w-4 h-4" />
          </button>

          <div class="min-w-0">
            <h1 class="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">{{ pageTitle }}</h1>
            <p class="hidden sm:block text-[11px] text-slate-400 truncate">{{ t('manageSubtitle') }}</p>
          </div>

          <span class="hidden md:inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            <ShieldCheck class="w-3 h-3" />
            {{ t('appName') }}
          </span>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            class="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors"
            @click="toggleLanguage"
          >
            <Languages class="w-4 h-4 text-emerald-600" />
            <span class="hidden sm:inline">{{ t('switchLang') }}</span>
          </button>

          <button
            class="p-2 text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl border border-slate-200 hover:border-rose-500 transition-colors"
            :title="t('logout')"
            :aria-label="t('logout')"
            @click="handleLogout"
          >
            <LogOut class="w-4 h-4" />
          </button>
        </div>
      </header>

      <main class="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 lg:p-5">
        <slot />
      </main>

      <!-- Copyright footer -->
      <footer class="shrink-0 border-t border-slate-200 bg-white px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-center sm:justify-between gap-x-2 gap-y-1 text-[11px] text-slate-500 print:hidden">
        <span>
          All rights reserved by
          <a
            href="https://makssoft.net"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-slate-700 hover:text-emerald-600 transition-colors"
          >makssoft.net</a>
        </span>
        <span>
          Develop by
          <button
            type="button"
            class="font-semibold text-emerald-600 hover:text-emerald-700 underline decoration-dotted underline-offset-2 cursor-pointer"
            @click="showSupport = true"
          >Fuad</button>
        </span>
      </footer>
    </div>

    <!-- Technical support modal -->
    <div
      v-if="showSupport"
      class="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      @click.self="showSupport = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white shadow-2xl border border-slate-200 p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-sm font-black text-slate-900">Technical Support</h2>
            <p class="text-[11px] text-slate-500 mt-0.5">Developed by Fuad</p>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close"
            @click="showSupport = false"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="mt-4 space-y-2.5">
          <a
            href="tel:0557946880"
            class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 transition-colors"
          >
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-14 shrink-0">Phone</span>
            <span class="text-xs font-bold text-slate-800" dir="ltr">055 794 6880</span>
          </a>
          <a
            href="mailto:forkadulislam@gmail.com"
            class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 transition-colors"
          >
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-14 shrink-0">Email</span>
            <span class="text-xs font-bold text-slate-800 break-all">forkadulislam@gmail.com</span>
          </a>
        </div>
      </div>
    </div>
  </div>
</template>
