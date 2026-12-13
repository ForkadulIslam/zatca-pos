Get the device unit id that has been onboarded
GET Endpoint : http://127.0.0.1:8000/api/zatca/match-branch
Payload:
{
    "branch_product_key": "2a1c18c7-68fd-4687-90a9-a711127280dd"
}
Sample Response:
{
    "success": true,
    "message": "Branch product key matched successfully.",
    "id": 23,
    "custom_id": "POS-BRANCH-Ryad",
    "branch_name": "Huda Shalian Khalifa Al-Mabadi Trd. Est Branch",
    "vat_number": "310990101300003",
    "data": {
        "id": 23,
        "custom_id": "POS-BRANCH-Ryad",
        "branch_name": "Huda Shalian Khalifa Al-Mabadi Trd. Est Branch",
        "vat_number": "310990101300003"
    }
}

Issue simplified invoice:-
POST Endpoint: http://127.0.0.1:8000/api/zatca/issue-invoice
Payload:
{
  "unit_id":1,
  "invoice": {
    "number": "INV-2026-0000006",
    "date": "2026-11-28",
    "time": "13:30:00"
  },
  "items": [
    {
      "name": "IT Consulting Service",
      "quantity": 1,
      "price": 5.00,// Vat excluded
      "vat_percent": 0.15
    },
    {
      "name": "Software License",
      "quantity": 2,
      "price": 5.00, // Vat excluded
      "vat_percent": 0.15
    }
  ]
}
Sample Response:
{
    "success": true,
    "message": "Invoice issued, signed with stored certificate, and chained successfully!",
    "invoice_id": 231,
    "invoice_number": "INV-2026-0000006",
    "invoice_counter": 15,
    "previous_invoice_hash": "/fn3h8cR8nvlCAScBiVOcMGfraG1pMZ6GfQxIvDqmjE=",
    "invoice_hash": "QYYKKZPtGAsF8eCEmECeyZfdol2Boclndd0nckbPQiQ=",
    "qr_url": "http://127.0.0.1:8000/assets/phase-2-1797157930-15.png",
    "qr_code": "ASdIdWRhIFNoYWxpYW4gS2hhbGlmYSBBbC1NYWJhZGkgVHJkLiBFc3QCDzMxMDk5MDEwMTMwMDAwMwMTMjAyNi0xMS0yOFQxMzozMDowMAQFMTcuMjUFBDIuMjUGLFFZWUtLWlB0R0FzRjhlQ0VtRUNleVpmZG9sMkJvY2xuZGQwbmNrYlBRaVE9B2BNRVFDSUNsYWREdmlobjZYWEdXaXRSTHNwazFsVVZuR2p2SzFYK2FoejRaeGNMOC9BaUIvUGpraUx4dVZTYmwrLytCY3RSMU1tWmFoVmdVMHdFSEsvU1JBMW9hbkVnPT0IWDBWMBAGByqGSM49AgEGBSuBBAAKA0IABHG1cRDPInHQlDHCryqtpf+s/ZQ/MryBWTY4qHz+MEY+7iSsSJqyuGR98dNaBbIliEe5Csd1hhGW2hZDLFV617AJRzBFAiEAp80c7jBuQcET0B5aEWYHllJNn/kQhJDjtE8xV0+bJn8CIEEbWdtnm6VwgSrqQpnEnvAAoqERkqcu4O0d7qiplFYB",
    "compliance": {
        "warning": "ZATCA API note: Error in reporting invoice. HTTP: 401 Response: {\"validationResults\":{\"infoMessages\":[],\"warningMessages\":[],\"errorMessages\":[{\"type\":\"ERROR\",\"code\":\"Authentication-Errors\",\"category\":\"Invalid-Authentication-Certificate\",\"message\":\"ZATCA Certificate \\/ CSID status is REVOKED\",\"status\":\"ERROR\"}],\"status\":\"ERROR\"},\"reportingStatus\":\"NOT_REPORTED\"}"
    },
    "unit": {
        "id": 23,
        "uuid": "2a1c18c7-68fd-4687-90a9-a711127280dd",
        "status": "onboarded"
    }
}


Issue simplified Credit Note:-
POST Endpoint: http://127.0.0.1:8000/api/zatca/issue-credit-note
Payload:
{
  "unit_id": 4,
  "reference_invoice_number": "INV-2026-0000006",
  "reason": "Customer returned 1 license due to cancellation",
  "payment_method_code": "10",
  "credit_note": {
    "number": "CN-2026-000006",
    "date": "2026-11-25",
    "time": "17:15:00"
  },
  "items": [
    {
      "name": "Software License",
      "quantity": 1,
      "price": 1.00,
      "vat_percent": 0.15
    }
  ]
}
Sample Response
{
    "success": true,
    "message": "Credit note issued, signed with stored certificate, and chained successfully!",
    "credit_note_id": 232,
    "credit_note_number": "CN-2026-000006",
    "credit_note_counter": 16,
    "reference_invoice_number": "INV-2026-0000006",
    "reason": "Customer returned 1 license due to cancellation",
    "previous_invoice_hash": "QYYKKZPtGAsF8eCEmECeyZfdol2Boclndd0nckbPQiQ=",
    "credit_note_hash": "hb+byj5OpArkvkPe0cbj/utzXve/FqzcnE7YRtejSNA=",
    "qr_url": "http://127.0.0.1:8000/assets/credit-note-1797158036-16.png",
    "qr_code": "ASdIdWRhIFNoYWxpYW4gS2hhbGlmYSBBbC1NYWJhZGkgVHJkLiBFc3QCDzMxMDk5MDEwMTMwMDAwMwMTMjAyNi0xMS0yNVQxNzoxNTowMAQEMS4xNQUEMC4xNQYsaGIrYnlqNU9wQXJrdmtQZTBjYmovdXR6WHZlL0ZxemNuRTdZUnRlalNOQT0HYE1FUUNJRFZxSVRjTWhnWlpqRzlrZlR4UGJsUXIwSnBYYTVTTVJuaWlDMFdlM0UwK0FpQVEwaHBtcWJud21JWmRMWUd4aUxnOS8xb0hnUGFmWHdEQkNZUkx3a2tyaGc9PQhYMFYwEAYHKoZIzj0CAQYFK4EEAAoDQgAEcbVxEM8icdCUMcKvKq2l/6z9lD8yvIFZNjiofP4wRj7uJKxImrK4ZH3x01oFsiWIR7kKx3WGEZbaFkMsVXrXsAlHMEUCIQCnzRzuMG5BwRPQHloRZgeWUk2f+RCEkOO0TzFXT5smfwIgQRtZ22ebpXCBKupCmcSe8ACioRGSpy7g7R3uqKmUVgE=",
    "compliance": {
        "warning": "ZATCA API note: Error in reporting invoice. HTTP: 401 Response: {\"validationResults\":{\"infoMessages\":[],\"warningMessages\":[],\"errorMessages\":[{\"type\":\"ERROR\",\"code\":\"Authentication-Errors\",\"category\":\"Invalid-Authentication-Certificate\",\"message\":\"ZATCA Certificate \\/ CSID status is REVOKED\",\"status\":\"ERROR\"}],\"status\":\"ERROR\"},\"reportingStatus\":\"NOT_REPORTED\"}"
    },
    "unit": {
        "id": 23,
        "uuid": "2a1c18c7-68fd-4687-90a9-a711127280dd",
        "status": "onboarded"
    }
}