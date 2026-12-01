export type CashierRole = 'cashier' | 'manager' | 'admin';

export interface Cashier {
  id: string;
  name_en: string;
  name_ar: string;
  email: string;
  role: CashierRole;
  branch_name_en: string;
  branch_name_ar: string;
  register_no: string;
}
