# ZATCA POS Frontend (Advance POS)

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

Start the development server on `http://localhost:3001` (the NestJS API uses 3000):

```bash
npm run dev
```

### Test on a real phone (same Wi-Fi)

1. Keep the PC and the phone on the same Wi-Fi.
2. Start the API in `backend/`: `npm run start:dev`. It listens on all interfaces (port 3000).
3. Start the frontend with `npm run dev:lan`. It listens on all interfaces (port 3001).
4. Open the address that Nuxt prints for the network, for example `http://192.168.1.10:3001`.

The frontend calls the API on the same host with port 3000, so no `.env` is needed for LAN use.
Set `NUXT_PUBLIC_API_BASE` only when the API is on another machine.
The API allows requests from localhost and private Wi-Fi addresses. Add more origins with
`CORS_ORIGIN` in `backend/.env` (comma-separated).

If the phone cannot connect, allow Node.js through the Windows firewall for private networks.

### Backend API (NestJS)

The API lives in [`backend/`](backend) and follows Nest's module/controller/service layout.
It serves the catalog, cashier login and invoice creation (VAT breakdown + ZATCA Phase 1 QR).

```bash
cd backend
npm install
cp .env.example .env      # PORT=3000, CORS_ORIGIN=http://localhost:3001, DB_*
npm run start:dev         # http://localhost:3000/api
```

The catalog is stored in MySQL (database `zatca_pos`, user `root` with no password by
default). Create it once, then start the API: tables are created on first boot and the
demo catalog in `backend/data/` is seeded only while the tables are empty.

```sql
CREATE DATABASE zatca_pos CHARACTER SET utf8mb4;
```

Connection settings live in `backend/.env` (`DB_HOST`, `DB_PORT`, `DB_USER`,
`DB_PASSWORD`, `DB_NAME`); `DB_SYNC=false` hands schema changes over to migrations.

Main endpoints:

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health |
| `GET` | `/api/categories` | Product categories |
| `GET` | `/api/products` | Products, filterable by `?category_id=` and `?q=` |
| `GET` | `/api/products/barcode/:code` | Lookup by barcode or SKU |
| `POST` | `/api/products` | Create a product |
| `PATCH` | `/api/products/:id` | Update a product (prices, stock, category, ...) |
| `DELETE` | `/api/products/:id` | Delete a product |
| `POST` | `/api/categories` | Create a category |
| `PATCH` | `/api/categories/:id` | Update a category |
| `DELETE` | `/api/categories/:id` | Delete a category that has no products |
| `POST` | `/api/auth/login/company` | Company admin login with `{ login_id, password }` |
| `POST` | `/api/auth/login/salesman` | Salesman login with `{ code, password }` |
| `POST` | `/api/auth/change-password` | Bearer-authenticated password change with `{ current_password, new_password }` |
| `GET` | `/api/accounts` | Chart of accounts, ordered by `code` |
| `POST` | `/api/accounts` | Create an account with `{ code, name, parent_id? }` |
| `GET` | `/api/invoices` | Sales history |
| `POST` | `/api/invoices` | Complete a sale |
| `PUT` | `/api/invoices/:id` | Edit a POS sale (same body as create, without `invoice_type`) |

Copy the root `.env.example` to `.env` if the API is not on `http://localhost:3000/api`; the frontend reads
`NUXT_PUBLIC_API_BASE`. With the API down, the POS falls back to the bundled demo catalog in `data/`.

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
