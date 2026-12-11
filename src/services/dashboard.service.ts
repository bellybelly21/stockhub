import { chileDayKey, chileDayLabel, DAY_MS } from '../demo/dates';
import { delay, getDB } from '../demo/mockStore';

export interface DashboardData {
  kpis: {
    salesToday: number;
    salesChangePercent: number | null;
    transactionsToday: number;
    averageTicket: number;
    criticalProductsCount: number;
    inventoryValue: number;
    activeWarehousesCount: number;
  };
  salesLast7Days: { date: string; label: string; total: number }[];
  topProducts: { name: string; unitsSold: number }[];
  inventoryByWarehouse?: {
    warehouseName: string;
    totalValue: number;
    totalUnits?: number;
  }[];
  criticalAlerts: {
    stockId: string;
    productName: string;
    warehouseName: string;
    currentStock: number;
    criticalStock: number;
    deficit: number;
  }[];
  recentMovements: {
    id: string;
    type: string;
    productName: string;
    warehouseName: string;
    quantity: number;
    createdAt: string;
  }[];
}

export class DashboardService {
  /** Mismo cálculo que `DashboardService.getAdminSummary` del backend, sobre la BD local. */
  static async getSummary(_token: string): Promise<DashboardData> {
    await delay(160);
    const db = getDB();
    const now = new Date();
    const todayKey = chileDayKey(now);
    const yesterdayKey = chileDayKey(new Date(now.getTime() - DAY_MS));
    const thirtyDaysAgo = now.getTime() - 30 * DAY_MS;

    const validSales = db.sales.filter((s) => s.taxStatus !== 'ANULADO');

    // Ventas por día (hora Chile)
    const byDay = new Map<string, { total: number; count: number }>();
    for (const sale of validSales) {
      const key = chileDayKey(new Date(sale.createdAt));
      const prev = byDay.get(key) ?? { total: 0, count: 0 };
      prev.total += sale.total;
      prev.count += 1;
      byDay.set(key, prev);
    }

    const today = byDay.get(todayKey) ?? { total: 0, count: 0 };
    const yesterday = byDay.get(yesterdayKey) ?? { total: 0, count: 0 };

    let salesChangePercent: number | null = null;
    if (yesterday.total > 0) {
      salesChangePercent = Math.round(((today.total - yesterday.total) / yesterday.total) * 100);
    } else if (today.total > 0) {
      salesChangePercent = 100;
    }

    const salesLast7Days: DashboardData['salesLast7Days'] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * DAY_MS);
      const key = chileDayKey(d);
      salesLast7Days.push({
        date: key,
        label: chileDayLabel(d),
        total: Math.round(byDay.get(key)?.total ?? 0),
      });
    }

    // Top 5 productos (últimos 30 días, unidades netas)
    const units = new Map<number, number>();
    for (const sale of validSales) {
      if (Date.parse(sale.createdAt) < thirtyDaysAgo) continue;
      for (const d of sale.details) {
        const net = d.quantity - d.returnedQuantity;
        if (net > 0) units.set(d.productId, (units.get(d.productId) ?? 0) + net);
      }
    }
    const topProducts = Array.from(units.entries())
      .map(([productId, unitsSold]) => ({
        name: db.products.find((p) => p.id === productId)?.name ?? 'Producto',
        unitsSold: Number(unitsSold.toFixed(3)),
      }))
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 5);

    // Inventario valorizado, distribución por bodega y alertas críticas
    let inventoryValue = 0;
    const byWarehouse = new Map<number, { warehouseName: string; totalValue: number; totalUnits: number }>();
    const critical: (DashboardData['criticalAlerts'][number] & { relativeDeficit: number })[] = [];

    for (const s of db.stocks) {
      const product = db.products.find((p) => p.id === s.productId);
      const warehouse = db.warehouses.find((w) => w.id === s.warehouseId);
      if (!product || !warehouse || !warehouse.isActive || product.status === 'INACTIVO') continue;

      if (s.quantity > 0) {
        const value = s.quantity * product.basePrice;
        inventoryValue += value;
        const prev = byWarehouse.get(warehouse.id) ?? {
          warehouseName: warehouse.name,
          totalValue: 0,
          totalUnits: 0,
        };
        prev.totalValue += value;
        prev.totalUnits += s.quantity;
        byWarehouse.set(warehouse.id, prev);
      }

      if (s.quantity <= product.criticalStock) {
        const deficit = Number((s.quantity - product.criticalStock).toFixed(3));
        critical.push({
          stockId: String(s.id),
          productName: product.name,
          warehouseName: warehouse.name,
          currentStock: s.quantity,
          criticalStock: product.criticalStock,
          deficit,
          relativeDeficit:
            product.criticalStock > 0 ? deficit / product.criticalStock : s.quantity === 0 ? -1 : 0,
        });
      }
    }
    critical.sort((a, b) => a.relativeDeficit - b.relativeDeficit || a.deficit - b.deficit);

    const inventoryByWarehouse = Array.from(byWarehouse.values())
      .map((w) => ({
        warehouseName: w.warehouseName,
        totalValue: Math.round(w.totalValue),
        totalUnits: Number(w.totalUnits.toFixed(3)),
      }))
      .sort((a, b) => b.totalValue - a.totalValue);

    const recentMovements = [...db.movements]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
      .slice(0, 5)
      .map((m) => {
        const whId = m.toWarehouseId ?? m.fromWarehouseId;
        return {
          id: String(m.id),
          type: m.type,
          productName: db.products.find((p) => p.id === m.productId)?.name ?? 'Producto',
          warehouseName: db.warehouses.find((w) => w.id === whId)?.name ?? 'Sin bodega',
          quantity: m.quantity,
          createdAt: m.createdAt,
        };
      });

    return {
      kpis: {
        salesToday: Math.round(today.total),
        salesChangePercent,
        transactionsToday: today.count,
        averageTicket: today.count > 0 ? Math.round(today.total / today.count) : 0,
        criticalProductsCount: critical.length,
        inventoryValue: Math.round(inventoryValue),
        activeWarehousesCount: db.warehouses.filter((w) => w.isActive).length,
      },
      salesLast7Days,
      topProducts,
      inventoryByWarehouse,
      criticalAlerts: critical.slice(0, 4).map((c) => ({
        stockId: c.stockId,
        productName: c.productName,
        warehouseName: c.warehouseName,
        currentStock: c.currentStock,
        criticalStock: c.criticalStock,
        deficit: c.deficit,
      })),
      recentMovements,
    };
  }
}
