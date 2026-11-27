export interface Cashier {
  id: string
  name_en: string
  name_ar: string
  email: string
  role: 'cashier' | 'manager' | 'admin'
  pin: string
  branch_name_en: string
  branch_name_ar: string
  register_no: string
}
