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
    vatRate: 'ضريبة القيمة المضافة',
    vatIncluded: 'شامل ضريبة القيمة المضافة',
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
    thanksCustomer: 'شكراً لزيارتكم ونرجو تكرارها!',

    // Admin (products & categories)
    manage: 'إدارة المتجر',
    manageSubtitle: 'أضف وعدّل المنتجات والأصناف المتاحة في نقطة البيع',
    productsTab: 'المنتجات',
    categoriesTab: 'الأصناف',
    backToPos: 'العودة لنقطة البيع',
    catalog: 'الكتالوج',
    loadingCatalog: 'جارٍ تحميل المنتجات من قاعدة البيانات...',
    catalogLoadError: 'تعذر تحميل المنتجات والأصناف',
    retry: 'إعادة المحاولة',
    navPos: 'نقطة البيع',
    closeMenu: 'إغلاق القائمة',
    toggleSidebar: 'إظهار أو إخفاء القائمة',
    addCategoryMenu: 'إضافة تصنيف',
    categoryListMenu: 'قائمة التصنيفات',
    productListMenu: 'قائمة المنتجات',
    addProductMenu: 'إضافة منتج',
    addProduct: 'منتج جديد',
    editProduct: 'تعديل المنتج',
    addCategory: 'تصنيف جديد',
    editCategory: 'تعديل التصنيف',
    save: 'حفظ',
    saving: 'جاري الحفظ...',
    refresh: 'تحديث',
    editBtn: 'تعديل',
    deleteBtn: 'حذف',
    confirmDeleteProduct: 'هل تريد حذف هذا المنتج نهائياً؟',
    confirmDeleteCategory: 'هل تريد حذف هذا التصنيف؟',
    nameEn: 'الاسم بالإنجليزية',
    nameAr: 'الاسم بالعربية',
    categoryLabel: 'التصنيف',
    selectCategory: 'اختر التصنيف',
    costPrice: 'سعر التكلفة',
    barcode: 'الباركود',
    sku: 'رمز المنتج (SKU)',
    imageUrl: 'رابط الصورة (اختياري)',
    colorBadge: 'لون البطاقة (اختياري)',
    iconLabel: 'الأيقونة (اختياري)',
    productsCount: 'عدد المنتجات',
    allProducts: 'كل المنتجات',
    searchProducts: 'ابحث بالاسم أو الباركود أو الرمز...',
    apiOffline: 'تعذر الاتصال بالخادم. تحتاج تشغيل الـ API لإجراء التعديلات.',
    emptyProducts: 'لا توجد منتجات بعد',
    emptyProductsDesc: 'أضف أول منتج ليظهر في نقطة البيع',
    emptyCategories: 'لا توجد تصنيفات بعد',
    emptyCategoriesDesc: 'أضف تصنيفاً ثم اربط به المنتجات'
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
    vatRate: 'VAT',
    vatIncluded: 'VAT included',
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
    thanksCustomer: 'Thank you for shopping with us!',

    // Admin (products & categories)
    manage: 'Store Management',
    manageSubtitle: 'Add and edit the products and categories sold at the register',
    productsTab: 'Products',
    categoriesTab: 'Categories',
    backToPos: 'Back to POS',
    catalog: 'Catalog',
    loadingCatalog: 'Loading products from the database...',
    catalogLoadError: 'Could not load products and categories',
    retry: 'Retry',
    navPos: 'Point of Sale',
    closeMenu: 'Close menu',
    toggleSidebar: 'Toggle sidebar',
    addCategoryMenu: 'Add Category',
    categoryListMenu: 'Category List',
    productListMenu: 'Product List',
    addProductMenu: 'Add Product',
    addProduct: 'New Product',
    editProduct: 'Edit Product',
    addCategory: 'New Category',
    editCategory: 'Edit Category',
    save: 'Save',
    saving: 'Saving...',
    refresh: 'Refresh',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    confirmDeleteProduct: 'Delete this product permanently?',
    confirmDeleteCategory: 'Delete this category?',
    nameEn: 'English name',
    nameAr: 'Arabic name',
    categoryLabel: 'Category',
    selectCategory: 'Select category',
    costPrice: 'Cost price',
    barcode: 'Barcode',
    sku: 'SKU',
    imageUrl: 'Image URL (optional)',
    colorBadge: 'Badge color (optional)',
    iconLabel: 'Icon (optional)',
    productsCount: 'Products',
    allProducts: 'All products',
    searchProducts: 'Search by name, barcode, or SKU...',
    apiOffline: 'API unreachable. Start the backend to edit the catalog.',
    emptyProducts: 'No products yet',
    emptyProductsDesc: 'Add your first product to show it at the register',
    emptyCategories: 'No categories yet',
    emptyCategoriesDesc: 'Add a category, then assign products to it'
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
