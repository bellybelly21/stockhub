import type { AuthUser } from '../types/auth';
import type { Role } from '../types/user';
import { chileDayKey, DAY_MS } from './dates';
import { DEFAULT_ROLE, DEMO_USER_IDS, FALLBACK_USERS } from './demoUsers';
import { createSeedDB, DB_VERSION } from './seed';
import type { DbMovement, DbUser, DemoDB, MovementType } from './types';

export const DB_STORAGE_KEY = 'stockhub_demo_db_v1';
export const ROLE_STORAGE_KEY = 'stockhub_demo_role_v1';
export const DEMO_TOKEN = 'demo-local-token';

// ---------------------------------------------------------------------------
// Acceso seguro a localStorage (modo privado / cuota → degrada a memoria)
// ---------------------------------------------------------------------------
function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sin persistencia: la demo sigue funcionando en memoria */
  }
}

function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

// ---------------------------------------------------------------------------
// Base de datos en memoria + persistencia
// ---------------------------------------------------------------------------
let cache: DemoDB | null = null;

function isValidDB(value: unknown): value is DemoDB {
  const db = value as DemoDB | null;
  return (
    !!db &&
    db.version === DB_VERSION &&
    Array.isArray(db.warehouses) &&
    Array.isArray(db.users) &&
    Array.isArray(db.products) &&
    Array.isArray(db.stocks) &&
    Array.isArray(db.movements) &&
    Array.isArray(db.sales) &&
    !!db.nextIds
  );
}

/**
 * Si pasaron días desde que se generó el historial, lo corre hacia adelante para
 * que el dashboard siempre muestre "los últimos 7 días" y ventas de "hoy".
 */
function rebaseDates(db: DemoDB, now: Date): void {
  const today = chileDayKey(now);
  if (db.seedDayKey === today) return;

  const diffDays = Math.round(
    (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${db.seedDayKey}T12:00:00Z`)) / DAY_MS
  );
  if (diffDays > 0) {
    const shift = (iso: string) => {
      const t = Math.min(Date.parse(iso) + diffDays * DAY_MS, now.getTime() - 60_000);
      return new Date(t).toISOString();
    };
    for (const m of db.movements) m.createdAt = shift(m.createdAt);
    for (const s of db.sales) s.createdAt = shift(s.createdAt);
  }
  db.seedDayKey = today;
  persist(db);
}

function persist(db: DemoDB): void {
  writeStorage(DB_STORAGE_KEY, JSON.stringify(db));
}

/** Devuelve la BD viva. Quien la mute debe llamar a `saveDB()` después. */
export function getDB(): DemoDB {
  if (cache) return cache;

  const raw = readStorage(DB_STORAGE_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isValidDB(parsed)) {
        cache = parsed;
        rebaseDates(cache, new Date());
        return cache;
      }
    } catch {
      /* JSON corrupto → se regenera la semilla */
    }
  }

  cache = createSeedDB();
  persist(cache);
  return cache;
}

export function saveDB(): void {
  if (cache) persist(cache);
}

/** Restaura la demo al estado inicial limpio (no recarga la página). */
export function resetDB(): void {
  cache = null;
  removeStorage(DB_STORAGE_KEY);
  removeStorage(ROLE_STORAGE_KEY);
  getDB();
}

// Otra pestaña modificó/reinició la demo → descartar la caché.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_STORAGE_KEY || e.key === null) cache = null;
  });
}

// ---------------------------------------------------------------------------
// Sesión demo (rol activo)
// ---------------------------------------------------------------------------
export function getActiveRole(): Role {
  const saved = readStorage(ROLE_STORAGE_KEY);
  if (saved === 'ADMIN' || saved === 'VENDEDOR' || saved === 'BODEGUERO') return saved;
  return DEFAULT_ROLE;
}

export function setActiveRole(role: Role): void {
  writeStorage(ROLE_STORAGE_KEY, role);
}

function toAuthUser(u: DbUser): AuthUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    rut: u.rut,
    assignedWarehouseId: u.assignedWarehouseId !== null ? String(u.assignedWarehouseId) : null,
  };
}

/** Usuario de sesión para un rol, leído de la BD local (refleja ediciones). */
export function getSessionUser(role: Role): AuthUser {
  const record = getDB().users.find((u) => u.id === DEMO_USER_IDS[role]);
  return record ? { ...toAuthUser(record), role } : FALLBACK_USERS[role];
}

/** Registro de BD del usuario que está operando la demo en este momento. */
export function getActiveUserRecord(): DbUser {
  const db = getDB();
  const role = getActiveRole();
  return (
    db.users.find((u) => u.id === DEMO_USER_IDS[role]) ??
    db.users.find((u) => u.role === role) ??
    db.users[0]
  );
}

// ---------------------------------------------------------------------------
// Utilidades de dominio
// ---------------------------------------------------------------------------
/** Pequeña latencia simulada para que loaders y transiciones se vean naturales. */
export const delay = (ms = 120) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function findStock(db: DemoDB, productId: number, warehouseId: number) {
  return db.stocks.find((s) => s.productId === productId && s.warehouseId === warehouseId);
}

export function getStockQty(db: DemoDB, productId: number, warehouseId: number): number {
  return findStock(db, productId, warehouseId)?.quantity ?? 0;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Descuento atómico: lanza INSUFFICIENT_STOCK:<disponible> como el backend real. */
export function decrementStock(
  db: DemoDB,
  productId: number,
  warehouseId: number,
  quantity: number
): void {
  const stock = findStock(db, productId, warehouseId);
  if (!stock || stock.quantity < quantity) {
    throw new Error(`INSUFFICIENT_STOCK:${stock ? stock.quantity : 0}`);
  }
  stock.quantity = round3(stock.quantity - quantity);
}

export function incrementStock(
  db: DemoDB,
  productId: number,
  warehouseId: number,
  quantity: number
): number {
  const existing = findStock(db, productId, warehouseId);
  if (existing) {
    existing.quantity = round3(existing.quantity + quantity);
    return existing.quantity;
  }
  db.stocks.push({
    id: db.nextIds.stock++,
    productId,
    warehouseId,
    quantity: round3(quantity),
  });
  return round3(quantity);
}

export interface NewMovement {
  type: MovementType;
  quantity: number;
  productId: number;
  userId: string;
  fromWarehouseId?: number | null;
  toWarehouseId?: number | null;
  reason?: string | null;
  comment?: string | null;
  saleId?: string | null;
  createdAt?: string;
}

export function pushMovement(db: DemoDB, m: NewMovement): DbMovement {
  const movement: DbMovement = {
    id: db.nextIds.movement++,
    type: m.type,
    quantity: m.quantity,
    reason: m.reason ?? null,
    comment: m.comment ?? null,
    userId: m.userId,
    productId: m.productId,
    fromWarehouseId: m.fromWarehouseId ?? null,
    toWarehouseId: m.toWarehouseId ?? null,
    saleId: m.saleId ?? null,
    createdAt: m.createdAt ?? new Date().toISOString(),
  };
  db.movements.push(movement);
  return movement;
}

/** Avisa a vistas abiertas (Inventario) que el stock cambió. */
export function emitStockChanged(productId = 0, warehouseId = 0, quantityDelta = 0): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('inventory:stock-changed', {
      detail: { productId, warehouseId, quantityDelta },
    })
  );
}

/** Serializa un producto con sus stocks, igual que `include: { stocks: { include: { warehouse } } }`. */
export function serializeProduct(db: DemoDB, productId: number) {
  const product = db.products.find((p) => p.id === productId);
  if (!product) return null;
  return {
    ...product,
    // Prisma serializa Decimal como string; las páginas lo convierten con Number()
    basePrice: String(product.basePrice),
    criticalStock: String(product.criticalStock),
    weight: product.weight !== null ? String(product.weight) : null,
    volume: product.volume !== null ? String(product.volume) : null,
    stocks: db.stocks
      .filter((s) => s.productId === product.id)
      .map((s) => {
        const wh = db.warehouses.find((w) => w.id === s.warehouseId);
        return {
          id: s.id,
          productId: s.productId,
          warehouseId: s.warehouseId,
          quantity: String(s.quantity),
          warehouse: wh ? { id: wh.id, name: wh.name, location: wh.location, isActive: wh.isActive } : undefined,
        };
      }),
  };
}
