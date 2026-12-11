import type {
  GlobalInventoryApiResponse,
  InventoryItem,
  WarehousesApiResponse,
} from '../types/inventory';
import { delay, getDB } from '../demo/mockStore';
import { WarehouseService } from './warehouse.service';

export class InventoryService {
  static async getGlobalInventory(
    _token: string,
    params?: {
      warehouseId?: string;
      status?: string;
      search?: string;
    }
  ): Promise<GlobalInventoryApiResponse> {
    await delay(100);
    const db = getDB();
    const term = params?.search?.trim().toLowerCase() ?? '';
    const wantedWarehouse =
      params?.warehouseId && params.warehouseId !== 'Todas' ? Number(params.warehouseId) : null;
    const wantedStatus = params?.status && params.status !== 'Todos' ? params.status : null;

    const items: (InventoryItem & { warehouseId: number })[] = [];

    for (const s of db.stocks) {
      const product = db.products.find((p) => p.id === s.productId);
      const warehouse = db.warehouses.find((w) => w.id === s.warehouseId);
      if (!product || !warehouse || !warehouse.isActive) continue;
      if (wantedWarehouse !== null && warehouse.id !== wantedWarehouse) continue;
      if (wantedStatus && product.status !== wantedStatus) continue;
      if (
        term &&
        !product.name.toLowerCase().includes(term) &&
        !product.sku.toLowerCase().includes(term) &&
        !product.barcode.toLowerCase().includes(term)
      ) {
        continue;
      }

      items.push({
        sku: product.sku,
        barcode: product.barcode,
        name: product.name,
        brand: product.brand,
        warehouse: warehouse.name,
        warehouseId: warehouse.id,
        stock: s.quantity,
        criticalStock: product.criticalStock,
        status: product.status,
      });
    }

    items.sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'es-CL') || a.warehouse.localeCompare(b.warehouse, 'es-CL')
    );

    return { success: true, data: items };
  }

  static async getActiveWarehouses(token: string): Promise<WarehousesApiResponse> {
    return WarehouseService.getActive(token);
  }
}
