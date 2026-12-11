import {
  delay,
  emitStockChanged,
  getActiveUserRecord,
  getDB,
  incrementStock,
  pushMovement,
  saveDB,
  getStockQty,
} from '../demo/mockStore';

export interface RegisterStockEntryPayload {
  productId: number;
  warehouseId: number;
  quantity: number;
}

export interface StockEntryApiResponse {
  previousStock?: number;
  newStock?: number;
  data?: {
    previousStock?: number;
    newStock?: number;
  };
}

export interface CriticalStockItem {
  stockId: string;
  productId: number;
  sku: string;
  productName: string;
  brand: string;
  unitOfMeasure: string;
  warehouseId: number;
  warehouseName: string;
  currentStock: number;
  criticalStock: number;
  deficit: number;
  relativeDeficit: number;
  urgency: 'ALTA' | 'MEDIA';
}

export interface CriticalStockResult {
  summary: {
    totalCriticalProducts: number;
    totalDeficitUnits: number;
    topDeficitWarehouse: {
      warehouseId: number;
      warehouseName: string;
      criticalCount: number;
      deficitUnits: number;
    } | null;
  };
  items: CriticalStockItem[];
}

export class StockService {
  static async registerEntry(
    _token: string,
    payload: RegisterStockEntryPayload
  ): Promise<StockEntryApiResponse> {
    await delay(220);
    const db = getDB();
    const productId = Number(payload.productId);
    const warehouseId = Number(payload.warehouseId);
    const quantity = Number(payload.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Datos de entrada inválidos');
    }
    if (!db.products.some((p) => p.id === productId)) {
      throw new Error('Producto no encontrado en el catálogo');
    }
    if (!db.warehouses.some((w) => w.id === warehouseId && w.isActive)) {
      throw new Error('La bodega seleccionada no existe o está inactiva');
    }

    const previousStock = getStockQty(db, productId, warehouseId);
    const newStock = incrementStock(db, productId, warehouseId, quantity);
    pushMovement(db, {
      type: 'INGRESO',
      quantity,
      productId,
      toWarehouseId: warehouseId,
      userId: getActiveUserRecord().id,
    });

    saveDB();
    emitStockChanged(productId, warehouseId, quantity);

    return { previousStock, newStock, data: { previousStock, newStock } };
  }

  /** Equivalente a GET /api/stock/critical (stock actual <= stock crítico, bodegas y productos activos). */
  static async getCritical(_token: string, warehouseId?: number): Promise<CriticalStockResult> {
    await delay(120);
    const db = getDB();

    const items: CriticalStockItem[] = db.stocks
      .map((s) => {
        const product = db.products.find((p) => p.id === s.productId);
        const warehouse = db.warehouses.find((w) => w.id === s.warehouseId);
        if (!product || !warehouse || !warehouse.isActive || product.status === 'INACTIVO') {
          return null;
        }
        if (warehouseId && warehouse.id !== warehouseId) return null;

        const currentStock = s.quantity;
        const criticalStock = product.criticalStock;
        const deficit = Number((currentStock - criticalStock).toFixed(3));
        const relativeDeficit =
          criticalStock > 0 ? deficit / criticalStock : currentStock === 0 ? -1 : 0;
        const urgency: 'ALTA' | 'MEDIA' =
          currentStock === 0 || relativeDeficit <= -0.5 ? 'ALTA' : 'MEDIA';

        return {
          stockId: String(s.id),
          productId: product.id,
          sku: product.sku,
          productName: product.name,
          brand: product.brand,
          unitOfMeasure: product.unitOfMeasure,
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          currentStock,
          criticalStock,
          deficit,
          relativeDeficit: Number(relativeDeficit.toFixed(4)),
          urgency,
        };
      })
      .filter((i): i is CriticalStockItem => i !== null && i.currentStock <= i.criticalStock)
      .sort((a, b) => a.relativeDeficit - b.relativeDeficit || a.deficit - b.deficit);

    const stats = new Map<
      number,
      { warehouseId: number; warehouseName: string; criticalCount: number; deficitUnits: number }
    >();
    for (const item of items) {
      const prev = stats.get(item.warehouseId) ?? {
        warehouseId: item.warehouseId,
        warehouseName: item.warehouseName,
        criticalCount: 0,
        deficitUnits: 0,
      };
      prev.criticalCount += 1;
      prev.deficitUnits += Math.abs(item.deficit);
      stats.set(item.warehouseId, prev);
    }

    const topDeficitWarehouse =
      Array.from(stats.values()).sort(
        (a, b) => b.deficitUnits - a.deficitUnits || b.criticalCount - a.criticalCount
      )[0] ?? null;

    return {
      summary: {
        totalCriticalProducts: items.length,
        totalDeficitUnits: Number(
          items.reduce((acc, i) => acc + Math.abs(i.deficit), 0).toFixed(3)
        ),
        topDeficitWarehouse,
      },
      items,
    };
  }
}
