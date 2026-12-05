/** One row of the chart of accounts as returned by the API. */
export interface Account {
  id: number
  code: string
  account: string
  level: number
}

/**
 * Payload for `POST /accounts`. `level` is never sent: the backend derives it
 * from `parent_id` (no parent means level 1).
 */
export interface AccountInput {
  code: string
  name: string
  parent_id?: number | null
}
