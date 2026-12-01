/**
 * Business identity used on invoices and ZATCA QR codes.
 * Values mirror the store details shown in the frontend header.
 */
export const BUSINESS = {
  sellerNameEn: 'Al-Reda Grocery',
  sellerNameAr: 'بقالة الرضا والبركة',
  vatNumber: '300078912300003',
  branchNameEn: 'Sulaimaniyah Branch - Riyadh',
  branchNameAr: 'فرع السليمانية - الرياض',
  defaultVatRate: 0.15,
} as const;
