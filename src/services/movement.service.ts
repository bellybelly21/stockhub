import {
  decrementStock,
  delay,
  emitStockChanged,
  getActiveUserRecord,
  getDB,
  incrementStock,
  pushMovement,
  saveDB,
} from '../demo/mockStore';
import type { MovementType } from '../demo/types';

export type OutboundMovementType = 'MERMA' | 'DONACION' | 'AJUSTE';
export type MovementReason =
  | 'DANADO_RECEPCION'
  | 'MERMA_FISICA'
  | 'VENCIMIENTO'
  | 'DONACION'
  | 'OTRO';

const SELLER_ALLOWED_REASONS: readonly MovementReason[] = [
  'DANADO_RECEPCION',
  'MERMA_FISICA',
];

export interface CreateMovementPayload {
  productId: number;
  fromWarehouseId: number;
  quantity: number;
  type: string;
  reason?: string;
  comment?: string;
}

export interface CreateOutboundInput {
  productId: number;
  fromWarehouseId: number;
  rawQuantity: number;
  type: string;
  reason: string;
  comment?: string;
  isSeller?: boolean;
}

export interface CreateTransferPayload {
  productId: number;
  fromWarehouseId: number;
  toWarehouseId: number;
  quantity: number;
}

export interface StockChangedDetail {
  productId: number;
  warehouseId: number;
  quantityDelta: number;
}

/** Traduce los errores internos de stock a los mensajes del backend real. */
function humanizeStockError(err: unknown): Error {
  const message = err instanceof Error ? err.message : String(err);
  if (message.startsWith('INSUFFICIENT_STOCK')) {
    return new Error(
      `Stock insuficiente en la bodega de origen. Disponible: ${message.split(':')[1]}`
    );
  }
  return err instanceof Error ? err : new Error(message);
}

export class MovementService {
  private static notifyStockChanged(detail: StockChangedDetail) {
    emitStockChanged(detail.productId, detail.warehouseId, detail.quantityDelta);
  }

  static async createOutbound(_token: string, payload: CreateOutboundInput) {
    // HU-06B: Los vendedores solo pueden registrar mermas por daño en recepción o merma física
    if (payload.isSeller && !SELLER_ALLOWED_REASONS.includes(payload.reason as MovementReason)) {
      throw new Error(
        'Los vendedores solo pueden registrar mermas por daño en recepción o merma física.'
      );
    }

    await delay(220);
    const db = getDB();
    const actor = getActiveUserRecord();
    const effectiveType = (payload.isSeller ? 'MERMA' : payload.type) as OutboundMovementType;

    const productId = Number(payload.productId);
    const fromWarehouseId = Number(payload.fromWarehouseId);
    const quantity = Math.abs(Number(payload.rawQuantity));

    if (actor.role === 'VENDEDOR' && fromWarehouseId !== actor.assignedWarehouseId) {
      throw new Error('Solo puedes descontar stock de tu bodega asignada.');
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('La cantidad no puede ser 0');
    }
    if (!db.products.some((p) => p.id === productId)) {
      throw new Error('Producto no encontrado en el catálogo');
    }
    if (!db.warehouses.some((w) => w.id === fromWarehouseId)) {
      throw new Error('ID de bodega origen inválido');
    }
    if (payload.comment !== undefined && payload.comment.trim().length < 5) {
      throw new Error('El comentario debe tener al menos 5 caracteres');
    }

    try {
      decrementStock(db, productId, fromWarehouseId, quantity);
    } catch (err) {
      throw humanizeStockError(err);
    }

    const movement = pushMovement(db, {
      type: effectiveType as MovementType,
      quantity,
      productId,
      fromWarehouseId,
      reason: payload.reason ?? null,
      comment: payload.comment?.trim() || null,
      userId: actor.id,
    });

    saveDB();
    this.notifyStockChanged({ productId, warehouseId: fromWarehouseId, quantityDelta: -quantity });
    return { success: true, data: movement };
  }

  static async createTransfer(_token: string, payload: CreateTransferPayload) {
    await delay(260);
    const db = getDB();
    const actor = getActiveUserRecord();

    const productId = Number(payload.productId);
    const fromWarehouseId = Number(payload.fromWarehouseId);
    const toWarehouseId = Number(payload.toWarehouseId);
    const quantity = Math.abs(Number(payload.quantity));

    if (fromWarehouseId === toWarehouseId) {
      throw new Error('La bodega de origen y destino no pueden ser la misma');
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('La cantidad no puede ser 0');
    }
    if (actor.role === 'BODEGUERO' && fromWarehouseId !== actor.assignedWarehouseId) {
      throw new Error('Solo puedes transferir stock desde tu bodega asignada.');
    }
    if (!db.products.some((p) => p.id === productId)) {
      throw new Error('Producto no encontrado en el catálogo');
    }
    if (
      !db.warehouses.some((w) => w.id === fromWarehouseId) ||
      !db.warehouses.some((w) => w.id === toWarehouseId)
    ) {
      throw new Error('ID de bodega inválido');
    }

    try {
      decrementStock(db, productId, fromWarehouseId, quantity);
    } catch (err) {
      throw humanizeStockError(err);
    }
    incrementStock(db, productId, toWarehouseId, quantity);

    const comment = `Ref: TX-${Date.now()}`;
    const createdAt = new Date().toISOString();
    const salida = pushMovement(db, {
      type: 'TRANSFERENCIA_SALIDA',
      quantity,
      productId,
      fromWarehouseId,
      userId: actor.id,
      comment,
      createdAt,
    });
    const entrada = pushMovement(db, {
      type: 'TRANSFERENCIA_ENTRADA',
      quantity,
      productId,
      toWarehouseId,
      userId: actor.id,
      comment,
      createdAt,
    });

    saveDB();
    this.notifyStockChanged({ productId, warehouseId: fromWarehouseId, quantityDelta: -quantity });
    return { success: true, data: { salida, entrada } };
  }
}
