export interface CustomerStatementRow {
  date: string | null;
  doc_number: string | null;
  doc_type: string;
  description: string | null;
  debit: number;
  credit: number;
  balance: number;
}

export interface CustomerStatementSummary {
  beginning_balance: number;
  total_debit: number;
  total_credit: number;
  final_balance: number;
}

export interface CustomerStatementResult {
  customer_id: number;
  customer_name: string | null;
  from: string | null;
  to: string | null;
  rows: CustomerStatementRow[];
  summary: CustomerStatementSummary;
}
