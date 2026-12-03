/** Authentication contracts matching `backend/src/auth/auth.types.ts` and DTOs. */

export type AuthRole = 'company' | 'salesman'

interface AuthUserBase {
  id: number
  name: string
  company_id: number
}

/** Company administrator signing in with `login_id` and password. */
export interface CompanyAuthUser extends AuthUserBase {
  role: 'company'
  login_id: string
}

/** Salesman signing in with `code` and password. */
export interface SalesmanAuthUser extends AuthUserBase {
  role: 'salesman'
  code: string
  branch_id: number
}

export type AuthUser = CompanyAuthUser | SalesmanAuthUser

/** Claims returned by `GET /api/auth/me`. */
export interface JwtPayload {
  sub: number
  role: AuthRole
  company_id: number
  branch_id?: number
}

export interface LoginResponse {
  access_token: string
  token_type: 'Bearer'
  expires_in: number
  user: AuthUser
}

export interface CompanyLoginPayload {
  login_id: string
  password: string
}

export interface SalesmanLoginPayload {
  code: string
  password: string
}
