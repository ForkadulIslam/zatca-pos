/** API contract for the supplier module (NestJS backend). */

export interface Supplier {
  id: number
  supplier_code: string
  name: string
  vat_number: string
  street: string
  building: string
  city: string
  postal: string
  city_subdivision: string
  plot: string
  crn: string
  phone: string | null
  email: string | null
  created_at?: string
  updated_at?: string
}

export type SupplierInput = Omit<Supplier, 'id' | 'created_at' | 'updated_at'>
