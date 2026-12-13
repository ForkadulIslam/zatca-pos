# ZATCA API Integration Reference

This file documents the two ZATCA API endpoints used by the ZATCA Invoice Processor desktop app.

The source of truth for this document is the current app code:

- `config.js` — endpoint resolution
- `main.js` — HTTP calls (`sendZatcaInvoice`, `matchBranchProductKey`)
- `src/App.vue` — payload building (`verifySingleInvoice`, `handleBranchConnect`) and response display

> **Note on response bodies:** The response examples below are built from the fields that the app reads. The backend is an external service (default `http://10.172.105.65:8000`). Confirm the exact response shape with the backend team or with a live call before using these examples as a contract.

---

## Endpoint resolution

The user sets one URL in Settings (default `http://10.172.105.65:8000/api/zatca/issue-invoice`).
The app trims any known ZATCA route and then adds the correct path:

| Document type | Method | Path |
|---|---|---|
| Invoice (all types except `RET`) | `POST` | `/api/zatca/issue-invoice` |
| Credit note (`RET`) | `POST` | `/api/zatca/issue-credit-note` |
| Branch match | `POST` | `/api/zatca/match-branch` |

So with the default base, the full URLs are:

```
POST http://10.172.105.65:8000/api/zatca/issue-invoice
POST http://10.172.105.65:8000/api/zatca/issue-credit-note
POST http://10.172.105.65:8000/api/zatca/match-branch
```

Common headers for all calls:

```http
Content-Type: application/json
Accept: application/json
```

Timeouts:

- Branch match: 15 seconds
- Invoice / credit note: 20 seconds

---

## 1. Verify Branch Product ID — `POST /api/zatca/match-branch`

Purpose: exchange the branch product key for a numeric `unit_id`. The app saves `unit_id` and the branch info, and uses `unit_id` in every invoice and credit note payload.

### Request payload

```json
{
  "branch_product_key": "BR-TEST-0001"
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `branch_product_key` | string | Yes | Value typed in the Branch Product Key box. Trimmed before sending. |

### Success response

The app reads the fields at the top level first, then as a fallback inside `data`:

- `id` or `data.id`, or `unit_id` or `data.unit_id` — the matched unit ID (required for success)
- `custom_id` or `data.custom_id` — branch custom ID
- `branch_name` or `data.branch_name`
- `vat_number` or `data.vat_number`
- `message`

```json
{
  "success": true,
  "message": "Branch product key matched successfully",
  "id": 42,
  "custom_id": "BR-001",
  "branch_name": "Main Branch",
  "vat_number": "311111111111113"
}
```

Nested variant (also supported):

```json
{
  "success": true,
  "message": "Branch product key matched successfully",
  "data": {
    "id": 42,
    "custom_id": "BR-001",
    "branch_name": "Main Branch",
    "vat_number": "311111111111113"
  }
}
```

### Error response

The app shows `error`, then `message`. A failure is any non-2xx status, or a body with `success: false`, or a missing unit ID.

```json
{
  "success": false,
  "message": "Branch product key not found"
}
```

Network or timeout errors come from the app, not the server:

- `Request timed out connecting to ZATCA server (15s).`
- `Network Error: <message>`

---

## 2. Send Invoice — `POST /api/zatca/issue-invoice`

Purpose: create and sign a simplified tax invoice. On success the app writes `invoice_hash` and `qr_code` to `INVOICE_HASHKEY` and `INVOICE_QRCODE` in the target SQL table.

### Request payload

```json
{
  "unit_id": 42,
  "invoice": {
    "number": "INV-2026-00042",
    "date": "2026-12-13",
    "time": "14:35:00"
  },
  "items": [
    {
      "name": "Steel Plate 5mm",
      "quantity": 2,
      "price": 130.4348,
      "vat_percent": 0.15
    },
    {
      "name": "Service Charge",
      "quantity": 1,
      "price": 50,
      "vat_percent": 0.15
    }
  ]
}
```

| Field | Type | Notes |
|---|---|---|
| `unit_id` | number or string | Matched branch unit ID. Falls back to the branch product key text if no unit ID is saved. Sent as a number when it is all digits. |
| `invoice.number` | string | Format `INV-<year>-<docnum>`. The document number is zero-padded to 5 digits when shorter. |
| `invoice.date` | string | `YYYY-MM-DD`, from the invoice row `TrxDate`. |
| `invoice.time` | string | `HH:MM:SS`, from the invoice row `TrxTime`. |
| `items[].name` | string | Item name, trimmed. |
| `items[].quantity` | number | Sale quantity (or return quantity when required). Defaults to `1` when zero. |
| `items[].price` | number | Unit price before VAT. When "VAT included" is on, the app divides the DB price by 1.15 and keeps 4 decimals. |
| `items[].vat_percent` | number | Always `0.15`. |

### Success response

Fields the app uses:

- `success` — boolean (`true` means success)
- `message` — shown as the main message
- `invoice_id` — invoice ID
- `invoice_counter` — invoice counter
- `invoice_hash` — SHA-256 invoice hash (saved to `INVOICE_HASHKEY`)
- `previous_invoice_hash` — hash of the previous invoice in the chain
- `qr_code` — TLV base64 QR string (saved to `INVOICE_QRCODE`)
- `qr_url` — URL of a QR image (pre-fetched and embedded by the app)
- `unit.status` — unit status, e.g. `active`
- `compliance.warning` — optional warning text (see below)

```json
{
  "success": true,
  "message": "Invoice issued and signed successfully",
  "invoice_id": 1001,
  "invoice_counter": 57,
  "invoice_hash": "6f8a1e0b9b6a4e2a9f1c3d7e5a2b8c4d1e3f5a7b9c0d2e4f6a8b0c2d4e6f8a0b",
  "previous_invoice_hash": "aa11bb22cc33dd44ee55ff66aa77bb88cc99dd00ee11ff22aa33bb44cc55dd66",
  "qr_code": "AQZNYWluIEJyYW5jaAYPMzExMTExMTExMTExMTEzCQ4yMDI2LTEyLTEzVAkxNDozNTowMA==",
  "qr_url": "/api/zatca/qr/1001.png",
  "unit": {
    "id": 42,
    "status": "active"
  }
}
```

### Success with warning response

A warning does not stop processing. The app still saves the hash and QR code, and shows an amber notice.

```json
{
  "success": true,
  "message": "Invoice issued with compliance warning",
  "invoice_id": 1002,
  "invoice_counter": 58,
  "invoice_hash": "7a9b2f1c0c7b5f3b0a2d4e8f6b3c9d5e2f4a6b8c0d1e3f5a7b9c1d3e5f7a9b1c",
  "previous_invoice_hash": "6f8a1e0b9b6a4e2a9f1c3d7e5a2b8c4d1e3f5a7b9c0d2e4f6a8b0c2d4e6f8a0b",
  "qr_code": "AQZNYWluIEJyYW5jaAYPMzExMTExMTExMTExMTEzCQ4yMDI2LTEyLTEzVAsxNDozNjowMAAAAA==",
  "qr_url": "/api/zatca/qr/1002.png",
  "unit": {
    "id": 42,
    "status": "active"
  },
  "compliance": {
    "warning": "Buyer VAT number is missing; invoice treated as simplified."
  }
}
```

### Error response

The app shows `message`, or `HTTP <status>: <statusText>` when `message` is absent. The error body is also written to the `E_INVOICE_ERROR` table.

```json
{
  "success": false,
  "message": "Unit 42 is not active. Cannot issue invoice."
}
```

Example with HTTP status 400 and per-field details (extra fields are kept in the raw response, which is also stored in the error log):

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "invoice.number": ["Invoice number already exists"],
    "items[0].price": ["Price must be greater than zero"]
  }
}
```

App-side errors (no server response):

- `Request timed out connecting to ZATCA server (20s).`
- `Network Error: <message>`

---

## 3. Send Credit Note — `POST /api/zatca/issue-credit-note`

Purpose: create and sign a credit note for a return (`Mdoctype = RET`). Same success handling as the invoice. The app saves `credit_note_hash` and `qr_code`.

### Request payload

```json
{
  "unit_id": 42,
  "reference_invoice_number": "INV-2026-00042",
  "reason": "Customer returned goods",
  "payment_method_code": "10",
  "credit_note": {
    "number": "CN-2026-00043",
    "date": "2026-12-13",
    "time": "15:10:00"
  },
  "items": [
    {
      "name": "Steel Plate 5mm",
      "quantity": 1,
      "price": 130.4348,
      "vat_percent": 0.15
    }
  ]
}
```

| Field | Type | Notes |
|---|---|---|
| `unit_id` | number or string | Same rule as the invoice. |
| `reference_invoice_number` | string | `INV-<year>-<Mrefnumber>`. Uses the stored reference as-is if it already starts with `INV-`. Defaults to the credit note's own document number when no reference exists. |
| `reason` | string | From the row `Des` or `remarks`. Defaults to `Customer returned goods`. |
| `payment_method_code` | string | Always `10`. |
| `credit_note.number` | string | Format `CN-<year>-<docnum>`. |
| `credit_note.date` / `credit_note.time` | string | Same source as the invoice. |
| `items` | array | Same item structure; quantity uses the return quantity first. |

### Success response

```json
{
  "success": true,
  "message": "Credit note issued and signed successfully",
  "credit_note_id": 501,
  "credit_note_counter": 12,
  "credit_note_hash": "9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d",
  "previous_invoice_hash": "7a9b2f1c0c7b5f3b0a2d4e8f6b3c9d5e2f4a6b8c0d1e3f5a7b9c1d3e5f7a9b1c",
  "reference_invoice_number": "INV-2026-00042",
  "reason": "Customer returned goods",
  "qr_code": "AQZNYWluIEJyYW5jaAYPMzExMTExMTExMTExMTEzCQ4yMDI2LTEyLTEzVgkxNToxMDowMAAAAA==",
  "qr_url": "/api/zatca/qr/501.png",
  "unit": {
    "id": 42,
    "status": "active"
  }
}
```

The same `compliance.warning` object can appear here too.

### Error response

```json
{
  "success": false,
  "message": "Reference invoice INV-2026-00042 was not found for this unit."
}
```

---

## How the app decides success, warning, or error

| Result | Condition in `main.js` | What the app does |
|---|---|---|
| Success | HTTP 2xx and `success` is not `false` | Saves hash and QR code to the SQL table, shows green modal |
| Warning | HTTP 2xx, `success` is not `false`, body has `compliance.warning` | Same as success, plus an amber "ZATCA Compliance Notice" block |
| Error | Non-2xx status, or `success: false` | Writes the error to `E_INVOICE_ERROR`, shows red modal |
| Network error | Fetch rejects or timeout aborts | Writes the error to `E_INVOICE_ERROR`, shows red modal |

Content types: the app reads the body as text first. If it is not valid JSON, the app keeps it as `{ "raw": "<body>" }`. Always return JSON.

---

## Minimal test examples with curl

Branch match:

```bash
curl -X POST http://10.172.105.65:8000/api/zatca/match-branch \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{"branch_product_key":"BR-TEST-0001"}'
```

Invoice:

```bash
curl -X POST http://10.172.105.65:8000/api/zatca/issue-invoice \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{"unit_id":42,"invoice":{"number":"INV-2026-00042","date":"2026-12-13","time":"14:35:00"},"items":[{"name":"Steel Plate 5mm","quantity":2,"price":130.4348,"vat_percent":0.15}]}'
```

Credit note:

```bash
curl -X POST http://10.172.105.65:8000/api/zatca/issue-credit-note \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{"unit_id":42,"reference_invoice_number":"INV-2026-00042","reason":"Customer returned goods","payment_method_code":"10","credit_note":{"number":"CN-2026-00043","date":"2026-12-13","time":"15:10:00"},"items":[{"name":"Steel Plate 5mm","quantity":1,"price":130.4348,"vat_percent":0.15}]}'
```
