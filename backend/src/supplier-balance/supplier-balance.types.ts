export interface SupplierStatementRow {
  date: string | null;
  doc_number: string | null;
  doc_type: string;
  description: string | null;
  debit: number;
  credit: number;
  balance: number;
}

export interface SupplierStatementSummary {
  beginning_balance: number;
  total_debit: number;
  total_credit: number;
  final_balance: number;
}

export interface SupplierStatementResult {
  supplier_id: number;
  supplier_name: string | null;
  from: string | null;
  to: string | null;
  rows: SupplierStatementRow[];
  summary: SupplierStatementSummary;
}
