import type { ProductStatus } from '../types/inventory';
import type { Role } from '../types/user';

/**
 * Modelo de datos de la demo. Replica el esquema Prisma del backend real
 * (Warehouse, User, Product, Stock, Movement, Sale, SaleDetail) para que los
 * servicios puedan devolver exactamente los mismos contratos que la API.
 */

export type MovementType =
  | 'INGRESO'
  | 'VENTA'
  | 'TRANSFERENCIA_SALIDA'
  | 'TRANSFERENCIA_ENTRADA'
  | 'MERMA'
  | 'AJUSTE'
  | 'ANULACION'
  | 'DONACION';

export interface DbWarehouse {
  id: number;
  name: string;
  location: string | null;
  isActive: boolean;
}

export interface DbUser {
  id: string;
  rut: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  assignedWarehouseId: number | null;
  createdAt: string;
}

export interface DbProduct {
  id: number;
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  supplier: string;
  unitOfMeasure: string;
  weight: number | null;
  volume: number | null;
  basePrice: number;
  criticalStock: number;
  status: ProductStatus;
  createdAt: string;
}

export interface DbStock {
  id: number;
  productId: number;
  warehouseId: number;
  quantity: number;
}

export interface DbMovement {
  id: number;
  type: MovementType;
  quantity: number;
  reason: string | null;
  comment: string | null;
  userId: string;
  productId: number;
  fromWarehouseId: number | null;
  toWarehouseId: number | null;
  saleId: string | null;
  createdAt: string;
}

export interface DbSaleDetail {
  productId: number;
  quantity: number;
  returnedQuantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface DbSale {
  id: string;
  total: number;
  taxStatus: 'EMITIDO' | 'ANULADO';
  sellerId: string;
  warehouseId: number;
  idempotencyKey: string;
  payloadHash: string;
  createdAt: string;
  details: DbSaleDetail[];
}

export interface DemoDB {
  version: number;
  /** Día (America/Santiago) en que se generó/rebasó el historial. */
  seedDayKey: string;
  nextIds: {
    product: number;
    warehouse: number;
    stock: number;
    movement: number;
  };
  warehouses: DbWarehouse[];
  users: DbUser[];
  products: DbProduct[];
  stocks: DbStock[];
  movements: DbMovement[];
  sales: DbSale[];
}
