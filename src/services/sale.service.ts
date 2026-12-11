import {
  decrementStock,
  delay,
  emitStockChanged,
  getActiveUserRecord,
  getDB,
  getStockQty,
  pushMovement,
  saveDB,
} from '../demo/mockStore';
import type { DbSale, DbSaleDetail } from '../demo/types';

export interface SaleItemPayload {
  productId: number;
  quantity: number;
  expectedPrice: number;
}

export interface CreateSalePayload {
  items: SaleItemPayload[];
}

export class SaleService {
  static async createSale(
    _token: string,
    payload: CreateSalePayload,
    idempotencyKey: string
  ) {
    await delay(280);
    const db = getDB();
    const seller = getActiveUserRecord();
    const warehouseId = seller.assignedWarehouseId;

    if (!warehouseId) {
      throw new Error('Operación denegada: El vendedor no tiene una bodega asignada.');
    }
    if (!idempotencyKey || idempotencyKey.trim() === '') {
      throw new Error('Header Idempotency-Key es obligatorio');
    }
    if (!payload.items || payload.items.length === 0) {
      throw new Error('La venta debe incluir al menos un producto');
    }

    const sortedItems = [...payload.items].sort((a, b) => a.productId - b.productId);
    const payloadHash = JSON.stringify({ warehouseId, items: sortedItems });

    // Idempotencia: misma clave + mismo detalle → devuelve la venta original
    const existing = db.sales.find(
      (s) => s.sellerId === seller.id && s.idempotencyKey === idempotencyKey.trim()
    );
    if (existing) {
      if (existing.payloadHash !== payloadHash) {
        throw new Error(
          'Conflicto de idempotencia: La clave ya fue utilizada con un detalle de productos diferente.'
        );
      }
      return { success: true, message: 'Venta recuperada por idempotencia', data: existing };
    }

    if (new Set(sortedItems.map((i) => i.productId)).size !== sortedItems.length) {
      throw new Error('No puedes repetir el mismo producto en la venta; suma sus cantidades');
    }

    // 1) Validar TODO antes de mutar (todo o nada, como la transacción real)
    const details: DbSaleDetail[] = [];
    for (const item of sortedItems) {
      const product = db.products.find((p) => p.id === Number(item.productId));
      if (!product) throw new Error(`Producto no encontrado: ${item.productId}`);
      if (product.status === 'INACTIVO') throw new Error(`El producto ${product.name} no está activo.`);
      if (Number(product.basePrice) !== Number(item.expectedPrice)) {
        throw new Error(
          `Mapeo de precio fallido para ${product.name}. Precio actual: ${product.basePrice}`
        );
      }
      if (!(item.quantity > 0)) throw new Error('La cantidad debe ser mayor a cero');

      const available = getStockQty(db, product.id, warehouseId);
      if (available < item.quantity) {
        throw new Error(`Stock insuficiente para completar la venta. Disponible: ${available}`);
      }

      details.push({
        productId: product.id,
        quantity: item.quantity,
        returnedQuantity: 0,
        unitPrice: product.basePrice,
        subtotal: product.basePrice * item.quantity,
      });
    }

    // 2) Aplicar: descuenta stock, registra la venta y su Kardex
    const createdAt = new Date().toISOString();
    const saleId = crypto.randomUUID();
    for (const d of details) {
      decrementStock(db, d.productId, warehouseId, d.quantity);
      pushMovement(db, {
        type: 'VENTA',
        quantity: d.quantity,
        productId: d.productId,
        fromWarehouseId: warehouseId,
        userId: seller.id,
        saleId,
        createdAt,
      });
    }

    const sale: DbSale = {
      id: saleId,
      total: details.reduce((acc, d) => acc + d.subtotal, 0),
      taxStatus: 'EMITIDO',
      sellerId: seller.id,
      warehouseId,
      idempotencyKey: idempotencyKey.trim(),
      payloadHash,
      createdAt,
      details,
    };
    db.sales.push(sale);

    saveDB();
    for (const d of details) emitStockChanged(d.productId, warehouseId, -d.quantity);

    return { success: true, message: 'Venta registrada exitosamente', data: sale };
  }
}
