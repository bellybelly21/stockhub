import type { RefreshAuthResponse } from '../types/auth';
import { DEMO_TOKEN, getActiveRole, getSessionUser } from '../demo/mockStore';

/**
 * Demo sin autenticación: no existe /api/auth/*. La "sesión" es el rol demo
 * activo, guardado en localStorage.
 */
export class AuthService {
  static async refresh(): Promise<RefreshAuthResponse> {
    return {
      success: true,
      accessToken: DEMO_TOKEN,
      user: getSessionUser(getActiveRole()),
    };
  }

  static async logout(): Promise<void> {
    /* sin llamada remota en modo demo */
  }
}
