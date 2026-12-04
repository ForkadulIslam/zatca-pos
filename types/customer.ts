/** API contract for the customer module (NestJS backend). */

export interface Customer {
  id: number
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

export type CustomerInput = Omit<Customer, 'id' | 'created_at' | 'updated_at'>
