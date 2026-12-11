import type { AuthUser } from '../types/auth';
import type { Role } from '../types/user';

/** IDs fijos de los 3 perfiles demo (el rol activo se resuelve contra la BD local). */
export const DEMO_USER_IDS: Record<Role, string> = {
  ADMIN: '0192a000-0000-7000-8000-000000000001',
  VENDEDOR: '0192a000-0000-7000-8000-000000000002',
  BODEGUERO: '0192a000-0000-7000-8000-000000000003',
};

export const DEFAULT_ROLE: Role = 'ADMIN';

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrador',
  VENDEDOR: 'Vendedor',
  BODEGUERO: 'Bodeguero',
};

/** Etiqueta corta para botones compactos. */
export const ROLE_SHORT_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  VENDEDOR: 'Vendedor',
  BODEGUERO: 'Bodega',
};

export const ROLE_HOME_PATH: Record<Role, string> = {
  ADMIN: '/dashboard',
  VENDEDOR: '/sales',
  BODEGUERO: '/inventory',
};

/** Prefijos de ruta permitidos por rol (espejo de los <ProtectedRoute> de App.tsx). */
export const ROLE_ALLOWED_PREFIXES: Record<Role, string[]> = {
  ADMIN: [
    '/dashboard',
    '/inventory',
    '/products',
    '/movements',
    '/transfers',
    '/sales',
    '/warehouses',
    '/critical-stock',
    '/reports',
    '/users',
  ],
  BODEGUERO: ['/inventory', '/products', '/movements', '/transfers'],
  VENDEDOR: ['/sales'],
};

export function isPathAllowed(role: Role, pathname: string): boolean {
  return ROLE_ALLOWED_PREFIXES[role].some((prefix) => pathname.startsWith(prefix));
}

/** Perfil de respaldo si la BD local no pudiera leerse. */
export const FALLBACK_USERS: Record<Role, AuthUser> = {
  ADMIN: {
    id: DEMO_USER_IDS.ADMIN,
    name: 'Luis Miguel Gallego Basteri',
    email: 'admin@stockhub.cl',
    role: 'ADMIN',
    rut: '11111111-1',
    assignedWarehouseId: '1',
  },
  VENDEDOR: {
    id: DEMO_USER_IDS.VENDEDOR,
    name: 'Juan Pérez',
    email: 'vendedor@stockhub.cl',
    role: 'VENDEDOR',
    rut: '22222222-2',
    assignedWarehouseId: '1',
  },
  BODEGUERO: {
    id: DEMO_USER_IDS.BODEGUERO,
    name: 'María Gonzalez',
    email: 'bodeguero@stockhub.cl',
    role: 'BODEGUERO',
    rut: '3333333-1',
    assignedWarehouseId: '2',
  },
};
