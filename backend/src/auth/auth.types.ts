/** Authentication contracts shared by the auth service, guard and clients. */

export type AuthRole = 'company' | 'salesman';

interface AuthUserBase {
  id: number;
  name: string;
  company_id: number;
}

/** Company administrator signing in with the company login ID. */
export interface CompanyAuthUser extends AuthUserBase {
  role: 'company';
  login_id: string;
}

/** Salesman signing in with the company-unique salesman code. */
export interface SalesmanAuthUser extends AuthUserBase {
  role: 'salesman';
  code: string;
  branch_id: number;
}

export type AuthUser = CompanyAuthUser | SalesmanAuthUser;

/** Claims encoded in the access token. */
export interface JwtPayload {
  sub: number;
  role: AuthRole;
  company_id: number;
  branch_id?: number;
}

export interface LoginResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: AuthUser;
}
