export type Locale = 'ar' | 'en'

const translations = {
  ar: {
    // App & Header
    appName: 'بقالة POS',
    appSubtitle: 'نظام نقاط البيع السحابي',
    register: 'نقطة بيع #01',
    branch: 'فرع الرياض - السليمانية',
    cashier: 'الكاشير',
    switchLang: 'English',
    logout: 'تسجيل خروج',
    online: 'متصل بالشبكة',

    // Authentication
    loginTitle: 'تسجيل دخول الكاشير',
    loginSubtitle: 'اختر طريقة الدخول للبدء في الوردية',
    pinTab: 'الدخول بالرمز السريع (PIN)',
    emailTab: 'البريد الإلكتروني',
    enterPin: 'أدخل رمز PIN المكون من 4 أرقام',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    loginBtn: 'دخول إلى نقطة البيع',
    invalidPin: 'رمز PIN غير صحيح. جرب 1234',
    invalidCreds: 'بيانات الاعتماد غير صحيحة',
    demoPinHint: 'رمز الكاشير التجريبي: 1234 أو 9999 (مشرف)',
    demoEmailHint: 'كاشير: cashier@bakala.sa / 123456',

    // POS Main
    searchPlaceholder: 'ابحث بالاسم، الباركود، أو الرمز (F2)...',
    scanBarcodePlaceholder: 'امسح الباركود بجهاز المسح أو اضغط Enter...',
    allCategories: 'جميع الأصناف',
    outOfStock: 'نفد المخزون',
    inStock: 'متوفر',
    stockQty: 'المخزون',
    sar: 'ر.س',
    item: 'صنف',
    items: 'أصناف',
    unit: 'الوحدة',

    // Cart
    cartTitle: 'سلة المشتريات',
    cartEmpty: 'السلة فارغة حالياً',
    cartEmptyDesc: 'امسح الباركود أو انقر على صنف من القائمة لإضافته',
    qty: 'الكمية',
    price: 'السعر',
    total: 'الإجمالي',
    discount: 'خصم',
    applyDiscount: 'تطبيق خصم',
    clearCart: 'تفريغ السلة (F8)',
    holdCart: 'تعليق الفاتورة',
    recallCart: 'استرجاع الفاتورة',
    cartHeldMsg: 'تم تعليق الفاتورة بنجاح',
    confirmClearCart: 'هل أنت متأكد من مسح جميع الأصناف؟',

    // Totals
    subtotalExclTax: 'المجموع قبل الضريبة',
    vatRate: 'ضريبة القيمة المضافة (15%)',
    discountTotal: 'إجمالي الخصم',
    netPayable: 'المبلغ الإجمالي المستحق',
    checkoutBtn: 'الدفع والتحصيل (F9)',

    // Checkout Modal
    checkoutTitle: 'إتمام عملية البيع',
    selectPaymentMethod: 'اختر طريقة الدفع',
    cash: 'نقداً (Cash)',
    card: 'شبكة / مدى (Mada / Card)',
    split: 'تقسيم الدفع (Split)',
    tenderedAmount: 'المبلغ المستلم',
    exactAmount: 'المبلغ المضبوط',
    changeDue: 'المبلغ المتبقي للعميل (الباقي)',
    remainingToPay: 'المتبقي للسداد',
    cardPaymentRecorded: 'تم تسجيل دفع البطاقة بنجاح',
    completeSale: 'تأكيد البيع وطباعة الفاتورة',
    cancel: 'إلغاء / رجوع',
    cashPart: 'المبلغ النقدي',
    cardPart: 'مبلغ البطاقة',

    // Receipt
    receiptTitle: 'فاتورة ضريبية مبسطة',
    receiptSubtitle: 'Simplified Tax Invoice',
    invoiceNo: 'رقم الفاتورة',
    date: 'التاريخ والوقت',
    vatNumber: 'الرقم الضريبي',
    seller: 'المؤسسة / البقالة',
    zatcaComplianceNotice: 'فاتورة ضريبية مبسطة صادرة طبقاً لتعليمات هيئة الزكاة والضريبة والجمارك',
    printReceipt: 'طباعة الفاتورة (Enter)',
    newSale: 'فاتورة جديدة (Esc)',
    thanksCustomer: 'شكراً لزيارتكم ونرجو تكرارها!'
  },
  en: {
    // App & Header
    appName: 'Bakala POS',
    appSubtitle: 'SaaS Cloud POS System',
    register: 'Register #01',
    branch: 'Riyadh Branch - Sulaimaniyah',
    cashier: 'Cashier',
    switchLang: 'العربية',
    logout: 'Logout',
    online: 'Online',

    // Authentication
    loginTitle: 'Cashier Sign In',
    loginSubtitle: 'Select sign-in method to start your shift',
    pinTab: 'Quick PIN',
    emailTab: 'Email & Password',
    enterPin: 'Enter 4-digit PIN',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    loginBtn: 'Sign In to Register',
    invalidPin: 'Invalid PIN. Try 1234',
    invalidCreds: 'Invalid credentials',
    demoPinHint: 'Demo PIN: 1234 or 9999 (Manager)',
    demoEmailHint: 'Cashier: cashier@bakala.sa / 123456',

    // POS Main
    searchPlaceholder: 'Search by name, barcode, or SKU (F2)...',
    scanBarcodePlaceholder: 'Scan barcode or press Enter...',
    allCategories: 'All Categories',
    outOfStock: 'Out of Stock',
    inStock: 'In Stock',
    stockQty: 'Stock',
    sar: 'SAR',
    item: 'item',
    items: 'items',
    unit: 'Unit',

    // Cart
    cartTitle: 'Current Order',
    cartEmpty: 'Cart is empty',
    cartEmptyDesc: 'Scan a barcode or tap an item to add to bill',
    qty: 'Qty',
    price: 'Price',
    total: 'Total',
    discount: 'Discount',
    applyDiscount: 'Apply Discount',
    clearCart: 'Clear (F8)',
    holdCart: 'Hold Order',
    recallCart: 'Recall Order',
    cartHeldMsg: 'Order placed on hold',
    confirmClearCart: 'Are you sure you want to clear all items?',

    // Totals
    subtotalExclTax: 'Subtotal (Excl. VAT)',
    vatRate: 'VAT (15%)',
    discountTotal: 'Discount',
    netPayable: 'Grand Total',
    checkoutBtn: 'Checkout & Pay (F9)',

    // Checkout Modal
    checkoutTitle: 'Payment & Checkout',
    selectPaymentMethod: 'Select Payment Method',
    cash: 'Cash',
    card: 'Mada / Card',
    split: 'Split Payment',
    tenderedAmount: 'Cash Tendered',
    exactAmount: 'Exact Amount',
    changeDue: 'Change Due',
    remainingToPay: 'Remaining',
    cardPaymentRecorded: 'Card payment recorded',
    completeSale: 'Complete Sale & Print',
    cancel: 'Cancel',
    cashPart: 'Cash Amount',
    cardPart: 'Card Amount',

    // Receipt
    receiptTitle: 'Simplified Tax Invoice',
    receiptSubtitle: 'فاتورة ضريبية مبسطة',
    invoiceNo: 'Invoice No',
    date: 'Date & Time',
    vatNumber: 'VAT Number',
    seller: 'Store Name',
    zatcaComplianceNotice: 'Simplified Tax Invoice generated per ZATCA KSA regulations',
    printReceipt: 'Print Receipt (Enter)',
    newSale: 'New Order (Esc)',
    thanksCustomer: 'Thank you for shopping with us!'
  }
}

export function useLanguage() {
  const currentLang = useState<Locale>('current-locale', () => 'ar')

  const isRtl = computed(() => currentLang.value === 'ar')
  const dir = computed(() => (currentLang.value === 'ar' ? 'rtl' : 'ltr'))

  function setLanguage(lang: Locale) {
    currentLang.value = lang
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')
      document.documentElement.setAttribute('lang', lang)
    }
  }

  function toggleLanguage() {
    setLanguage(currentLang.value === 'ar' ? 'en' : 'ar')
  }

  function t(key: keyof typeof translations['ar']): string {
    const lang = currentLang.value
    return translations[lang]?.[key] ?? translations['en'][key] ?? key
  }

  return {
    currentLang,
    isRtl,
    dir,
    setLanguage,
    toggleLanguage,
    t
  }
}
