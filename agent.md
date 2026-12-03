# Mobile Responsiveness Fix Specification — POS Screen & Header

This document contains exact, implementation-ready instructions to fix mobile responsiveness issues on the Nuxt 3 POS screen (`pages/index.vue`), the POS top header (`components/HeaderNav.vue`), the default layout (`layouts/default.vue`), and `components/pos/*`.

Target viewport range to support cleanly without horizontal overflow or clipped controls: **360px – 767px** (`< md`, including RTL Arabic and LTR English).

---

## 1. Primary Fix: POS Top Header (`components/HeaderNav.vue`)

### Observed Problems on Mobile (`< 640px` / `< 768px`)
1. **Left branding block overflows and forces wrapping (`lines 54–71`)**:
   - The left container (`<div class="flex items-center space-x-3 rtl:space-x-reverse">`) has no `min-w-0 flex-1`, so long text pushes the right action bar past the viewport edge.
   - The `<h1>` store title (`line 60`) has no `truncate`.
   - The register pill (`line 63`: `{{ t('register') }}`) has no `shrink-0 whitespace-nowrap`, causing it to wrap onto two lines on narrow screens (`360px–390px`).
   - The branch + VAT subtitle (`line 67`: `Sulaimaniyah Branch • VAT: 300078912300003`) is always rendered with no `hidden sm:block` or `truncate`, forcing the header wider than mobile viewports.
2. **Right action cluster crowds the header (`lines 96–148`)**:
   - The right container lacks `shrink-0`.
   - The language toggle button (`lines 108–115`) always displays full text (`English` / `العربية`), consuming ~85–95px on mobile alongside the Manage, Avatar, and Logout controls.
3. **Important status & user info hidden without mobile fallback**:
   - Held-order count (`lines 75–81`) is inside `hidden md:flex`, so mobile cashiers cannot see held orders from the header.
   - Logged-in user name, role, and code/login ID (`lines 131–138`) are inside `hidden lg:block`, leaving a non-interactive `<User>` icon on mobile/tablet.
4. **Spacing & RTL**:
   - Uses `space-x-* rtl:space-x-reverse` instead of Flexbox `gap-*`, and `px-4 py-2.5` is slightly wide on `360px` phones.

### Required Changes in `components/HeaderNav.vue`
1. **Header container (`line 52`)**:
   - Replace `px-4 py-2.5 flex items-center justify-between` with:
     `px-2.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 min-w-0 w-full`
2. **Left brand block (`lines 54–71`)**:
   - Outer flex wrapper: `flex items-center gap-2 sm:gap-3 min-w-0 flex-1`
   - Store icon box: `w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-xl ...` (`w-4 h-4 sm:w-5 sm:h-5` icon).
   - Text column: wrap in `<div class="min-w-0 flex-1">`.
   - Title row (`flex items-center gap-1.5 sm:gap-2 min-w-0`):
     - `<h1>`: `font-extrabold text-white text-sm sm:text-lg leading-tight tracking-tight truncate`
     - Register badge: hide on `< sm` (`hidden sm:inline-flex shrink-0 whitespace-nowrap`) so the store title stays readable on `360px` screens.
   - Branch & VAT subtitle (`<p>`): add `hidden sm:block text-[11px] text-slate-400 truncate` so it does not overflow mobile headers.
3. **Right action cluster (`lines 96–148`)**:
   - Outer container: `flex items-center gap-1.5 sm:gap-2 shrink-0` (remove `space-x-2 rtl:space-x-reverse`).
   - **Mobile Held Orders pill (`md:hidden`)**: when `cartStore.heldCarts.length > 0`, render a compact amber badge (`px-2 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1`) showing `<Inbox class="w-3.5 h-3.5" />` and `{{ cartStore.heldCarts.length }}`.
   - **Manage link (`/admin/products`)**: use `h-9 sm:h-auto px-2.5 sm:px-3 py-1.5` so icon-only touch target is crisp and square on mobile (`< lg`).
   - **Language switcher (`lines 108–115`)**:
     - Use `h-9 sm:h-auto px-2.5 sm:px-3 py-1.5 gap-1.5`.
     - Show compact code on `< sm` and full label on `sm+`:
       - `<span class="sm:hidden font-mono text-[11px]">{{ currentLang === 'ar' ? 'EN' : 'AR' }}</span>`
       - `<span class="hidden sm:inline">{{ t('switchLang') }}</span>`
   - **Fullscreen button (`lines 118–124`)**: keep `hidden sm:flex` (or `hidden md:flex` so `640px` devices also stay roomy).
   - **User profile & popover on `< lg` (`lines 127–148`)**:
     - Replace `ps-2.5 border-s border-white/15` wrapper with `flex items-center gap-1.5 sm:gap-2 ps-1.5 sm:ps-2.5 border-s border-white/15 relative`.
     - Make the avatar trigger a `<button type="button">` on `< lg` (`@click="userMenuOpen = !userMenuOpen"`) with `aria-expanded` and `aria-label` that opens a compact floating card (`lg:hidden absolute top-full end-0 mt-2 w-60 rounded-2xl bg-slate-900 border border-white/15 shadow-2xl p-3 z-50 text-start`) showing:
       - `authStore.user.name`
       - Role (`t('companyRole')` / `t('salesmanRole')`) + identifier (`login_id` or `code`)
       - Store register, branch & VAT summary (`t('register')`, branch/VAT text)
       - Online status (`t('online')`)
     - Close the popover on outside click / Escape / route change so it never gets stuck open.
     - Keep `hidden lg:block` inline name/role on desktop (`lg+`).
     - Logout button: `w-9 h-9 flex items-center justify-center` (or `p-2`) with `shrink-0`.

---

## 2. Viewport Height & Safe-Area Fixes (`layouts/default.vue`, `pages/index.vue`, `assets/css/main.css`)

### Observed Problems on Mobile
- `layouts/default.vue` (`line 15`), `pages/index.vue` (`line 79`), and `assets/css/main.css` (`line 12`) use `h-screen w-screen` (`100vh` / `100vw`).
- On mobile Safari and Android Chrome, `100vh` ignores dynamic browser toolbars, clipping the bottom of `CartSidebar` (`CartTotals` checkout button) and pushing the floating cart bar off-screen. `w-screen` can also introduce horizontal overflow.

### Required Changes
1. **`assets/css/main.css` (`line 12`)**:
   - Change `h-screen` on `body` to `h-screen h-dvh` (Tailwind 3.4 supports `h-dvh`; keeping `h-screen` before `h-dvh` provides fallback).
2. **`layouts/default.vue` (`line 15`)**:
   - Change `h-screen w-screen` to `h-screen h-dvh w-full`.
3. **`pages/index.vue` (`line 79`)**:
   - Change `h-screen w-screen` to `h-screen h-dvh w-full`.
4. **`pages/index.vue` Scanner Toast (`line 145`)**:
   - Change `top-4` to `top-16 sm:top-4` so barcode scan feedback on mobile does not cover the top header buttons.
5. **`pages/index.vue` Mobile Floating Cart Bar (`lines 106–131`)**:
   - Use `bottom-[max(0.75rem,env(safe-area-inset-bottom))]` (or `bottom-3` with safe-area bottom padding on mobile) and ensure `h-14` button text uses `min-w-0 truncate` so long currency/item counts never overflow.

---

## 3. POS Components (`components/pos/*`)

### A. `components/pos/BarcodeScannerInput.vue`
- **Problem (`lines 52–72`)**: On `< md`, `CartSidebar` places the `back-to-products` button (`~44px + gap`) beside `BarcodeScannerInput`. Inside `BarcodeScannerInput`, `ps-11 pe-24` reserves `140px` for icons/button, leaving only `~140px` for text on a `360px` phone.
- **Correction**:
  - Input padding: `ps-9 sm:ps-11 pe-16 sm:pe-24 text-xs sm:text-sm` and `h-10 sm:h-11`.
  - Icon offset: `ps-3 sm:ps-3.5` and `w-4 h-4 sm:w-5 sm:h-5`.
  - Submit `"Enter"` button: `h-7 px-2 sm:px-2.5 text-[11px] sm:text-xs`.

### B. `components/pos/ProductGrid.vue`
- **Problems**:
  - Search + category header (`line 72`) uses `p-3 sm:p-4 space-y-3` and `h-11` search input, taking extra vertical space on small phones.
  - Product grid (`line 150`) uses `gap-3 pb-20 md:pb-4` with `p-3.5 min-h-[172px]` cards (`line 157`), which feels cramped in 2 columns on `360px` screens.
  - Stock pill (`lines 188–198`) can wrap awkwardly onto 2 lines when shifted (`me-7`) by the cart quantity badge.
- **Corrections**:
  - Filter bar (`line 72`): `p-2.5 sm:p-4 space-y-2 sm:space-y-3`; search input `h-10 sm:h-11 text-xs sm:text-sm`.
  - Category pills (`line 97`): `px-3 sm:px-3.5 py-1.5 sm:py-2`.
  - Grid (`line 150`): `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3 pb-24 md:pb-4` (extra bottom padding clears the mobile floating cart bar).
  - Product card (`line 157`): `p-2.5 sm:p-3.5 min-h-[156px] sm:min-h-[172px]`.
  - Stock badge (`line 190`): add `whitespace-nowrap` and compact `px-1.5 sm:px-2` so `"120 In Stock"` / `"120 متوفر"` stays on one line.

### C. `components/pos/CartSidebar.vue` & `components/pos/CartTotals.vue`
- **`CartSidebar.vue`**:
  - Top bar (`line 42`): `p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5`; match `back-to-products` button height to scanner input (`h-10 sm:h-11`).
  - Quantity stepper buttons (`lines 167, 182`): keep at least `w-8 h-8 sm:w-8 sm:h-8` (or `w-9 h-9` on `< sm`) and ensure `CartSidebar` scrolls cleanly between the sticky top bar and `CartTotals`.
  - Add `aria-label` on `holdCart`, `clearCart`, and `removeItem` icon buttons.
- **`CartTotals.vue`**:
  - Outer container (`line 33`): `p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 space-y-2.5 sm:space-y-3`.
  - Grand total card (`line 58`): `p-2.5 sm:p-3` and `text-xl sm:text-3xl` so it fits comfortably above the fold on short mobile viewports.

### D. `components/pos/CheckoutModal.vue`
- **Problems**:
  - `max-h-[95vh]` (`line 242`) should be `max-h-[95dvh]` for mobile browser toolbars.
  - `p-6` on both columns (`lines 288, 439`) and `px-6 py-4` on header (`line 244`) are too wide on `360px` phones.
  - Quick SAR notes (`line 364`: `grid grid-cols-6 gap-1.5`) cram 6 buttons into `~312px` (~45px each) on mobile.
  - Payment method tabs (`line 294`) can wrap unevenly on `360px` screens.
  - On `< md`, the cashier must scroll past the entire numpad to reach the summary and **Complete Sale** button.
- **Corrections**:
  - Modal wrapper (`line 242`): `max-h-[95dvh]` and outer backdrop `p-2 sm:p-6`.
  - Modal header (`line 244`): `px-4 sm:px-6 py-3 sm:py-4`.
  - Column padding (`lines 288, 439`): `p-4 sm:p-6`.
  - Payment method tabs (`line 294`): `p-2.5 sm:p-3`, label `text-[11px] sm:text-xs text-center leading-tight`.
  - Quick SAR notes (`line 364`): change `grid-cols-6` to `grid-cols-3 sm:grid-cols-6`.
  - Add a compact mobile-only amount-due banner at the top of the left column (`md:hidden flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200`) showing `t('netPayable')` and `totalPayable.toFixed(2) t('sar')` so mobile cashiers see the payable total while entering cash on the numpad.

### E. `components/pos/ReceiptModal.vue` & `components/pos/DiscountModal.vue`
- **`ReceiptModal.vue`**:
  - Use `max-h-[95dvh]` (`line 79`) and `p-2 sm:p-6` (`line 77`).
  - Bottom action bar (`line 218`): `p-3 sm:p-4 gap-2 sm:gap-3`; buttons `text-xs sm:text-sm px-3` (and `whitespace-nowrap` or `leading-tight`) so `"Print Receipt (Enter)"` and `"New Order (Esc)"` never clip on `360px` phones.
- **`DiscountModal.vue`**:
  - Use `p-3 sm:p-4` on backdrop (`line 50`) and `p-4 sm:p-5` on body (`line 63`).

---

## 4. Verification Checklist (After Implementing)
1. Test in Chrome/Edge DevTools device toolbar at **360×640**, **375×667**, **390×844**, **768×1024**, and **1280×800** in **both** Arabic (`dir="rtl"`) and English (`dir="ltr"`):
   - Zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
   - Top `HeaderNav` stays on one clean row on `< sm` with no wrapped badges or clipped logout button.
   - Tapping the user avatar on `< lg` opens and closes the user/store info popover cleanly.
   - Held-order indicator appears on mobile when an order is held.
   - Switching between Catalog and Cart tabs keeps the bottom floating cart bar and `CartTotals` checkout button fully visible above mobile browser bars.
   - Opening `CheckoutModal`, `DiscountModal`, and `ReceiptModal` on `360px` shows readable buttons (including 3×2 quick SAR notes) and reachable primary actions.
2. Run `npm run build` and verify there are no build or TypeScript errors.
