import type { WarehouseOption, WarehousesApiResponse } from '../types/inventory';
import { delay, emitStockChanged, getActiveUserRecord, getDB, saveDB } from '../demo/mockStore';

export interface CreateWarehousePayload {
  name: string;
  location?: string;
}

export class WarehouseService {
  static async getActive(_token: string): Promise<WarehousesApiResponse> {
    await delay(100);
    const db = getDB();
    const actor = getActiveUserRecord();

    const visible = db.warehouses.filter(
      (w) => w.isActive && (actor.role !== 'VENDEDOR' || w.id === actor.assignedWarehouseId)
    );

    const data = visible
      .map((w) => {
        const stocks = db.stocks.filter((s) => s.warehouseId === w.id && s.quantity > 0);
        let totalUnits = 0;
        let totalValue = 0;
        for (const s of stocks) {
          const price = db.products.find((p) => p.id === s.productId)?.basePrice ?? 0;
          totalUnits += s.quantity;
          totalValue += s.quantity * price;
        }
        return {
          // El backend real devuelve ids enteros; las páginas los comparan con Number()/String().
          id: w.id,
          name: w.name,
          location: w.location,
          totalProducts: stocks.length,
          totalUnits: Number(totalUnits.toFixed(3)),
          totalValue: Math.round(totalValue),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es-CL'));

    return { success: true, data: data as unknown as WarehouseOption[] };
  }

  static async create(_token: string, payload: CreateWarehousePayload) {
    await delay(200);
    const db = getDB();
    const name = payload.name.trim();
    const location = payload.location?.trim() || null;

    if (name.length < 2) {
      throw new Error('El nombre de la bodega debe tener al menos 2 caracteres');
    }
    if (location !== null && location.length < 2) {
      throw new Error('La ubicación debe tener al menos 2 caracteres');
    }

    const existing = db.warehouses.find((w) => w.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      throw new Error(
        existing.isActive
          ? 'Ya existe una bodega activa registrada con ese nombre.'
          : 'Ya existe una bodega desactivada con ese nombre. Reactívela en lugar de crear una nueva.'
      );
    }

    const created = { id: db.nextIds.warehouse++, name, location, isActive: true };
    db.warehouses.push(created);
    saveDB();
    emitStockChanged();

    return { success: true, data: created };
  }
}
