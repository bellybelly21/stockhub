import type { Role } from '../types/user';
import { delay, getDB, saveDB } from '../demo/mockStore';
import type { DbUser } from '../demo/types';

export interface CreateUserPayload {
  name: string;
  email: string;
  role: Role;
  rut?: string;
  assignedWarehouseId?: number | string | null;
  password?: string;
}

export interface UpdateUserPayload {
  name: string;
  email: string;
  role: Role;
  assignedWarehouseId?: number | string | null;
  password?: string;
}

const ROLES: Role[] = ['ADMIN', 'VENDEDOR', 'BODEGUERO'];

function serializeUser(u: DbUser) {
  const db = getDB();
  const wh = u.assignedWarehouseId
    ? db.warehouses.find((w) => w.id === u.assignedWarehouseId)
    : undefined;
  return {
    id: u.id,
    rut: u.rut,
    run: u.rut,
    email: u.email,
    name: u.name,
    role: u.role,
    isActive: u.isActive,
    assignedWarehouseId: u.assignedWarehouseId,
    assignedWarehouse: wh ? { id: wh.id, name: wh.name } : null,
    createdAt: u.createdAt,
  };
}

function parseWarehouseId(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export class UserService {
  static async create(_token: string, payload: CreateUserPayload) {
    await delay(260);
    const db = getDB();

    const rut = (payload.rut ?? '').trim().toUpperCase();
    const email = payload.email.trim().toLowerCase();
    const name = payload.name.trim();
    const warehouseId = parseWarehouseId(payload.assignedWarehouseId);

    if (!/^[0-9]+-[0-9K]$/.test(rut)) throw new Error('Formato de RUT inválido (ej: 12345678-9)');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Correo electrónico inválido');
    if (name.length < 2) throw new Error('El nombre debe tener al menos 2 caracteres');
    if (!payload.password || payload.password.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres');
    }
    if (!ROLES.includes(payload.role)) throw new Error('Rol inválido');
    if (!warehouseId) throw new Error('Todos los usuarios deben tener una bodega asignada');

    if (db.users.some((u) => u.email === email)) {
      throw new Error('El correo electrónico ya se encuentra registrado');
    }
    if (db.users.some((u) => u.rut === rut)) throw new Error('El RUT ya se encuentra registrado');

    const user: DbUser = {
      id: crypto.randomUUID(),
      rut,
      email,
      name,
      role: payload.role,
      isActive: true,
      assignedWarehouseId: warehouseId,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    saveDB();

    return { success: true, message: 'Usuario creado exitosamente', data: serializeUser(user) };
  }

  static async update(_token: string, id: string, payload: UpdateUserPayload) {
    await delay(260);
    const db = getDB();
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error('Usuario no encontrado');

    const warehouseId = parseWarehouseId(payload.assignedWarehouseId);
    if (!warehouseId) throw new Error('Todos los usuarios deben tener una bodega asignada');
    if (payload.name !== undefined && payload.name.trim().length < 2) {
      throw new Error('El nombre debe tener al menos 2 caracteres');
    }
    if (payload.password && payload.password.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres');
    }
    if (payload.role !== undefined && !ROLES.includes(payload.role)) throw new Error('Rol inválido');

    // El correo y el RUT no se editan (igual que el backend real)
    if (payload.name !== undefined) user.name = payload.name.trim();
    if (payload.role !== undefined) user.role = payload.role;
    user.assignedWarehouseId = warehouseId;
    saveDB();

    return {
      success: true,
      message: 'Usuario actualizado correctamente',
      data: serializeUser(user),
    };
  }

  static async getAll<T = any>(_token: string): Promise<T[]> {
    await delay(100);
    return [...getDB().users]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(serializeUser) as T[];
  }

  static async toggleStatus<T = any>(_token: string, id: string): Promise<T> {
    await delay(150);
    const user = getDB().users.find((u) => u.id === id);
    if (!user) throw new Error('Usuario no encontrado');
    user.isActive = !user.isActive;
    saveDB();
    return serializeUser(user) as T;
  }
}
