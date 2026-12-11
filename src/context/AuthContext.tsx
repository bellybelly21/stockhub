import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { AuthUser } from '../types/auth';
import type { Role } from '../types/user';
import { isPathAllowed, ROLE_HOME_PATH } from '../demo/demoUsers';
import {
  DEMO_TOKEN,
  getActiveRole,
  getSessionUser,
  resetDB,
  setActiveRole,
} from '../demo/mockStore';

export { API_URL } from '../config/api';
export type { AuthUser as User } from '../types/auth';

interface AuthContextType {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  /** Se conserva por compatibilidad: en la demo no hay login. */
  login: (accessToken: string, userData: AuthUser) => void;
  /** "Cerrar sesión" en la demo = volver al perfil Administrador. */
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  /** Cambia de rol en vivo (RBAC real: rutas y menús cambian al instante). */
  switchRole: (role: Role) => void;
  /** Restaura los datos semilla y vuelve al perfil Administrador. */
  resetDemo: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Sesión demo en memoria, inicializada desde el rol persistido (por defecto ADMIN)
  const [user, setUser] = useState<AuthUser>(() => getSessionUser(getActiveRole()));

  const switchRole = useCallback(
    (role: Role) => {
      setActiveRole(role);
      const next = getSessionUser(role);
      setUser(next);
      if (!isPathAllowed(role, location.pathname)) {
        navigate(ROLE_HOME_PATH[role], { replace: true });
      }
    },
    [location.pathname, navigate]
  );

  const resetDemo = useCallback(() => {
    resetDB();
    setUser(getSessionUser('ADMIN'));
    navigate(ROLE_HOME_PATH.ADMIN, { replace: true });
    // Recarga completa: cada vista vuelve a pedir sus datos al estado inicial limpio
    window.location.reload();
  }, [navigate]);

  const login = useCallback(
    (_token: string, userData: AuthUser) => {
      switchRole(userData.role);
    },
    [switchRole]
  );

  const logout = useCallback(async () => {
    switchRole('ADMIN');
    navigate(ROLE_HOME_PATH.ADMIN, { replace: true });
  }, [navigate, switchRole]);

  const checkAuth = useCallback(async () => {
    /* sin validación remota en modo demo */
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      accessToken: DEMO_TOKEN,
      isLoading: false,
      login,
      logout,
      checkAuth,
      switchRole,
      resetDemo,
    }),
    [user, login, logout, checkAuth, switchRole, resetDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return context;
};
