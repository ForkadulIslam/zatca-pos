# ZATCA POS Frontend (Bakala POS)

A modern, fast, and responsive Point of Sale (POS) frontend application built with **Nuxt 3**, **Vue 3**, **Tailwind CSS**, and **Pinia**, tailored for retail/bakala operations and integrated with **ZATCA (Fatoora)** electronic invoicing & QR code generation.

---

## ✨ Features

- **⚡ Fast POS Interface**: Intuitive touch- and desktop-friendly cashier interface.
- **🏷️ Product Catalog & Search**: Categorized product grid with real-time search.
- **📦 Barcode Scanner Ready**: Dedicated barcode scanner input support for rapid checkout.
- **🛒 Cart & Order Management**: Real-time cart updates, item quantities, subtotal, and tax calculations.
- **💸 Discounts & Taxes**: Flexible discount application and VAT calculation.
- **📜 ZATCA e-Invoicing & QR Code**: Built-in QR code generation compliant with ZATCA Phase 1 / Phase 2 e-invoicing standards.
- **🖨️ Thermal Receipt Printing**: Clean printable receipts optimized for standard POS thermal receipt printers.
- **🔐 State & Auth Management**: Robust state management powered by Pinia for authentication, cart, and product caching.

---

## 🛠️ Tech Stack

- **Framework**: [Nuxt 3](https://nuxt.com/) (Vue 3, Composition API)
- **State Management**: [Pinia](https://pinia.vuejs.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Lucide Vue Next](https://lucide.dev/)
- **QR Code Generation**: [qrcode](https://www.npmjs.com/package/qrcode)
- **Language**: TypeScript

---

## 📂 Project Structure

```text
├── assets/          # Global styles, fonts, and static assets
├── components/      # UI & POS components (ProductGrid, CartSidebar, ReceiptModal, etc.)
├── composables/     # Shared Vue composables
├── layouts/         # Application layout templates
├── pages/           # Application views/routes (POS terminal, checkout, login)
├── stores/          # Pinia stores (auth, cart, products)
├── types/           # TypeScript type definitions and interfaces
└── public/          # Public static assets
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (version `18.x` or later recommended)
- `npm`, `pnpm`, or `yarn`

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/ForkadulIslam/zatca-pos-frontend.git
   cd zatca-pos-frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Development Server

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

### Production Build

Build the application for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).
