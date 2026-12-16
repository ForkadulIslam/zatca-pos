/** API contracts for the company, branch and salesman modules (NestJS backend). */

export interface Company {
  id: number
  name: string
  vat_number: string
  crn: string
  phone: string | null
  custom_id: string
  model: string
  industry: string
  city: string
  city_subdivision: string
  street: string
  building: string
  postal: string
  plot: string
  created_at: string
  updated_at: string
}

export interface Branch {
  id: number
  company_id: number
  code: string
  name: string
  location: string
  /** ZATCA engine unit id of this branch device. Null until linked. */
  zatca_unit_id: number | null
  zatca_product_key: string | null
  zatca_matched_at: string | null
  created_at: string
  updated_at: string
}

export interface Salesman {
  id: number
  company_id: number
  branch_id: number
  code: string
  name: string
  phone: string
  created_at: string
  updated_at: string
}

/** Payload accepted by POST /api/branches (id and timestamps are API generated). */
export type BranchInput = Omit<
  Branch,
  'id' | 'created_at' | 'updated_at' | 'zatca_unit_id' | 'zatca_product_key' | 'zatca_matched_at'
>

/** Payload accepted by POST /api/salesmen (id and timestamps are API generated). */
export type SalesmanInput = Omit<Salesman, 'id' | 'created_at' | 'updated_at'>

/** Payload accepted by PATCH /api/companies/:id (the company id is not editable). */
export type CompanyInput = Omit<Company, 'id' | 'created_at' | 'updated_at'>
