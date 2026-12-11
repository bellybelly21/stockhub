import { DEMO_USER_IDS } from './demoUsers';
import { chileDayKey, DAY_MS } from './dates';
import type {
  DbMovement,
  DbProduct,
  DbSale,
  DbStock,
  DbUser,
  DbWarehouse,
  DemoDB,
} from './types';

export const DB_VERSION = 2;

/** PRNG determinista (mulberry32): cada "Reiniciar demo" produce la misma historia. */
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const uuid = (n: number) => `0192a000-0000-7000-8000-${String(n).padStart(12, '0')}`;

/**
 * Genera la BD inicial. Catálogo, bodegas, usuarios y stock base replican
 * `server/prisma/seed.ts`; se enriquecen con stock adicional por bodega,
 * ventas de los últimos 7 días y movimientos de Kardex coherentes.
 */
export function createSeedDB(now: Date = new Date()): DemoDB {
  const rng = createRng(20260610);
  const todayKey = chileDayKey(now);

  const isoAt = (daysAgo: number, hour: number, minute: number): string => {
    const d = new Date(now.getTime() - daysAgo * DAY_MS);
    d.setHours(hour, minute, 0, 0);
    // Nunca en el futuro y, si es "hoy", que siga siendo hoy en hora Chile.
    if (d.getTime() > now.getTime() - 60_000 || (daysAgo === 0 && chileDayKey(d) !== todayKey)) {
      return new Date(now.getTime() - (5 + Math.floor(rng() * 20)) * 60_000).toISOString();
    }
    return d.toISOString();
  };

  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();

  // ================= BODEGAS =================
  const warehouses: DbWarehouse[] = [
    { id: 1, name: 'Bodega Central', location: 'Casa Matriz - Sector A', isActive: true },
    { id: 2, name: 'Bodega Norte', location: 'Sucursal Norte', isActive: true },
    { id: 3, name: 'Bodega Sur', location: 'Sucursal Sur', isActive: true },
  ];

  // ================= USUARIOS =================
  const users: DbUser[] = [
    {
      id: DEMO_USER_IDS.ADMIN,
      rut: '11111111-1',
      email: 'admin@stockhub.cl',
      name: 'Luis Miguel Gallego Basteri',
      role: 'ADMIN',
      isActive: true,
      assignedWarehouseId: 1,
      createdAt: isoAt(45, 9, 0),
    },
    {
      id: DEMO_USER_IDS.VENDEDOR,
      rut: '22222222-2',
      email: 'vendedor@stockhub.cl',
      name: 'Juan Pérez',
      role: 'VENDEDOR',
      isActive: true,
      assignedWarehouseId: 1,
      createdAt: isoAt(40, 9, 30),
    },
    {
      id: DEMO_USER_IDS.BODEGUERO,
      rut: '3333333-1',
      email: 'bodeguero@stockhub.cl',
      name: 'María Gonzalez',
      role: 'BODEGUERO',
      isActive: true,
      assignedWarehouseId: 2,
      createdAt: isoAt(38, 10, 0),
    },
    {
      id: uuid(4),
      rut: '18452910-4',
      email: 'camila.rojas@stockhub.cl',
      name: 'Camila Rojas',
      role: 'VENDEDOR',
      isActive: true,
      assignedWarehouseId: 3,
      createdAt: isoAt(21, 11, 15),
    },
    {
      id: uuid(5),
      rut: '19310844-K',
      email: 'diego.munoz@stockhub.cl',
      name: 'Diego Muñoz',
      role: 'BODEGUERO',
      isActive: false,
      assignedWarehouseId: 1,
      createdAt: isoAt(60, 8, 45),
    },
  ];

  // ================= PRODUCTOS (SKU-001 a SKU-008, igual que el seed real) =================
  const mkProduct = (
    id: number,
    sku: string,
    name: string,
    brand: string,
    basePrice: number,
    criticalStock: number,
    status: DbProduct['status'],
    daysAgo: number
  ): DbProduct => ({
    id,
    sku,
    barcode: `78012345600${String(id).padStart(2, '0')}`,
    name,
    brand,
    supplier: 'Distribuidor Nacional',
    unitOfMeasure: 'UNIDAD',
    weight: null,
    volume: null,
    basePrice,
    criticalStock,
    status,
    createdAt: isoAt(daysAgo, 9, 0),
  });

  const products: DbProduct[] = [
    mkProduct(1, 'SKU-001', 'Monitor Samsung 24"', 'Samsung', 120000, 10, 'ACTIVO', 44),
    mkProduct(2, 'SKU-002', 'Teclado Logitech K400', 'Logitech', 25000, 10, 'ACTIVO', 44),
    mkProduct(3, 'SKU-003', 'Mouse Inalámbrico HP', 'HP', 15000, 15, 'ACTIVO', 43),
    mkProduct(4, 'SKU-004', 'Silla Ergonómica Mesh', 'OfficePro', 85000, 5, 'EN_OFERTA', 43),
    mkProduct(5, 'SKU-005', 'Cinta de Embalaje 50mm', 'Genérico', 1500, 20, 'ACTIVO', 42),
    mkProduct(6, 'SKU-006', 'Notebook Lenovo V15', 'Lenovo', 350000, 8, 'ACTIVO', 42),
    mkProduct(7, 'SKU-007', 'Papel Carta 75g Resma', 'Navigator', 4500, 30, 'ACTIVO', 41),
    mkProduct(8, 'SKU-008', 'Proyector Optoma HD', 'Optoma', 280000, 3, 'INACTIVO', 41),
  ];

  // ================= STOCK =================
  // [productId, warehouseId, quantity]. Las 9 primeras filas son las del seed real;
  // el resto enriquece la demo (venta en Central, traspasos entre bodegas, alertas).
  const stockRows: [number, number, number][] = [
    [1, 1, 3],
    [1, 3, 100],
    [2, 1, 6],
    [3, 2, 18],
    [4, 1, 4],
    [5, 3, 42],
    [6, 1, 2],
    [7, 2, 85],
    [8, 1, 0],
    // --- enriquecimiento ---
    [3, 1, 16],
    [5, 1, 60],
    [7, 1, 120],
    [2, 2, 14],
    [1, 2, 22],
    [5, 2, 8],
    [3, 3, 40],
    [4, 3, 9],
    [6, 3, 6],
  ];
  const stocks: DbStock[] = stockRows.map(([productId, warehouseId, quantity], i) => ({
    id: i + 1,
    productId,
    warehouseId,
    quantity,
  }));

  // ================= VENTAS (últimos 7 días) =================
  const sellers: { id: string; warehouseId: number; weight: number }[] = [
    { id: DEMO_USER_IDS.VENDEDOR, warehouseId: 1, weight: 0.62 },
    { id: DEMO_USER_IDS.ADMIN, warehouseId: 1, weight: 0.16 },
    { id: uuid(4), warehouseId: 3, weight: 0.22 },
  ];

  const pickSeller = () => {
    const r = rng();
    let acc = 0;
    for (const s of sellers) {
      acc += s.weight;
      if (r <= acc) return s;
    }
    return sellers[0];
  };

  const sellableIn = (warehouseId: number) =>
    products.filter(
      (p) =>
        p.status !== 'INACTIVO' &&
        stocks.some((s) => s.productId === p.id && s.warehouseId === warehouseId)
    );

  const pickQty = (price: number) => {
    if (price >= 250000) return 1;
    if (price >= 80000) return rng() < 0.3 ? 2 : 1;
    if (price >= 10000) return 1 + Math.floor(rng() * 3);
    return 2 + Math.floor(rng() * 6);
  };

  const sales: DbSale[] = [];
  const movements: Omit<DbMovement, 'id'>[] = [];
  let saleSeq = 1;

  // [díasAtrás, cantidad de ventas, horas disponibles]
  const plan: [number, number][] = [
    [6, 3],
    [5, 4],
    [4, 3],
    [3, 5],
    [2, 4],
    [1, 5],
    [0, 3],
  ];

  for (const [daysAgo, count] of plan) {
    for (let n = 0; n < count; n++) {
      const seller = pickSeller();
      const catalog = sellableIn(seller.warehouseId);
      const itemCount = 1 + Math.floor(rng() * 3);
      const chosen = [...catalog].sort(() => rng() - 0.5).slice(0, itemCount);

      const details = chosen.map((p) => {
        const quantity = pickQty(p.basePrice);
        return {
          productId: p.id,
          quantity,
          returnedQuantity: 0,
          unitPrice: p.basePrice,
          subtotal: p.basePrice * quantity,
        };
      });
      const total = details.reduce((acc, d) => acc + d.subtotal, 0);

      const createdAt =
        daysAgo === 0 ? minutesAgo(35 + n * 70 + Math.floor(rng() * 20)) : isoAt(daysAgo, 10 + n * 2 + Math.floor(rng() * 2), Math.floor(rng() * 59));
      const saleId = uuid(1000 + saleSeq);
      saleSeq++;

      sales.push({
        id: saleId,
        total,
        taxStatus: 'EMITIDO',
        sellerId: seller.id,
        warehouseId: seller.warehouseId,
        idempotencyKey: `seed-${saleId}`,
        payloadHash: `seed-${saleId}`,
        createdAt,
        details,
      });

      for (const d of details) {
        movements.push({
          type: 'VENTA',
          quantity: d.quantity,
          reason: null,
          comment: null,
          userId: seller.id,
          productId: d.productId,
          fromWarehouseId: seller.warehouseId,
          toWarehouseId: null,
          saleId,
          createdAt,
        });
      }
    }
  }

  // ================= OTROS MOVIMIENTOS DE KARDEX =================
  const bodeguero = DEMO_USER_IDS.BODEGUERO;
  const admin = DEMO_USER_IDS.ADMIN;

  const extra = (m: Partial<DbMovement> & Pick<DbMovement, 'type' | 'quantity' | 'productId' | 'userId' | 'createdAt'>) =>
    movements.push({
      reason: null,
      comment: null,
      fromWarehouseId: null,
      toWarehouseId: null,
      saleId: null,
      ...m,
    });

  extra({ type: 'INGRESO', quantity: 50, productId: 1, toWarehouseId: 3, userId: bodeguero, createdAt: isoAt(6, 8, 40) });
  extra({ type: 'INGRESO', quantity: 60, productId: 5, toWarehouseId: 1, userId: bodeguero, createdAt: isoAt(5, 9, 10) });
  extra({ type: 'INGRESO', quantity: 40, productId: 7, toWarehouseId: 2, userId: bodeguero, createdAt: isoAt(3, 8, 55) });
  extra({ type: 'INGRESO', quantity: 24, productId: 3, toWarehouseId: 1, userId: bodeguero, createdAt: isoAt(2, 9, 20) });

  const trfRef = `Ref: TX-${now.getTime() - 4 * DAY_MS}`;
  const trfAt = isoAt(4, 15, 5);
  extra({ type: 'TRANSFERENCIA_SALIDA', quantity: 8, productId: 1, fromWarehouseId: 3, userId: admin, createdAt: trfAt, comment: trfRef });
  extra({ type: 'TRANSFERENCIA_ENTRADA', quantity: 8, productId: 1, toWarehouseId: 1, userId: admin, createdAt: trfAt, comment: trfRef });

  const trf2Ref = `Ref: TX-${now.getTime() - 1 * DAY_MS} - Reposición sucursal norte`;
  const trf2At = isoAt(1, 16, 30);
  extra({ type: 'TRANSFERENCIA_SALIDA', quantity: 20, productId: 3, fromWarehouseId: 3, userId: bodeguero, createdAt: trf2At, comment: trf2Ref });
  extra({ type: 'TRANSFERENCIA_ENTRADA', quantity: 20, productId: 3, toWarehouseId: 2, userId: bodeguero, createdAt: trf2At, comment: trf2Ref });

  extra({ type: 'MERMA', quantity: 1, productId: 2, fromWarehouseId: 1, userId: bodeguero, reason: 'DANADO_RECEPCION', comment: 'Caja golpeada durante recepción', createdAt: isoAt(2, 12, 10) });
  extra({ type: 'DONACION', quantity: 4, productId: 5, fromWarehouseId: 3, userId: admin, reason: 'DONACION', comment: 'Donación a fundación local', createdAt: isoAt(1, 11, 45) });
  extra({ type: 'AJUSTE', quantity: 1, productId: 4, fromWarehouseId: 1, userId: admin, reason: 'OTRO', comment: 'Ajuste por conteo cíclico', createdAt: minutesAgo(180) });

  movements.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const movementsWithIds: DbMovement[] = movements.map((m, i) => ({ ...m, id: i + 1 }));

  sales.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return {
    version: DB_VERSION,
    seedDayKey: todayKey,
    nextIds: {
      product: products.length + 1,
      warehouse: warehouses.length + 1,
      stock: stocks.length + 1,
      movement: movementsWithIds.length + 1,
    },
    warehouses,
    users,
    products,
    stocks,
    movements: movementsWithIds,
    sales,
  };
}
