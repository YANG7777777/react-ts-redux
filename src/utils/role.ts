export const ROLE_SUPER_ADMIN = 0;
export const ROLE_ADMIN = 1;
export const ROLE_EMPLOYEE = 2;

export const ADMIN_ROLE_CODES = [ROLE_SUPER_ADMIN, ROLE_ADMIN];

export const isAdminRole = (role?: number | null): boolean =>
  role !== undefined && role !== null && ADMIN_ROLE_CODES.includes(Number(role));

export const isSuperAdminRole = (role?: number | null): boolean =>
  role !== undefined && role !== null && Number(role) === ROLE_SUPER_ADMIN;

export const canAccessRoute = (
  allowedRoles: number[] | undefined,
  role?: number | null
): boolean => !allowedRoles || allowedRoles.includes(Number(role));
