import type { ProductStatus } from '../types/inventory';
import {
  delay,
  emitStockChanged,
  findStock,
  getActiveUserRecord,
  getDB,
  saveDB,
  serializeProduct,
} from '../demo/mockStore';

export interface ProductPayload {
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  supplier: string;
  unitOfMeasure: string;
  status: string;
  basePrice: number;
  criticalStock: number;
  weight?: number;
  volume?: number;
}

const VALID_STATUS: ProductStatus[] = ['ACTIVO', 'EN_OFERTA', 'INACTIVO'];

function assertValidStatus(status: string | undefined): asserts status is ProductStatus | undefined {
  if (status !== undefined && !VALID_STATUS.includes(status as ProductStatus)) {
    throw new Error('Datos inválidos: status: Estado de producto inválido');
  }
}

export class ProductService {
  static async getById(_token: string, id: number | string) {
    await delay(80);
    const product = serializeProduct(getDB(), Number(id));
    if (!product) throw new Error('Producto no encontrado');
    return product;
  }

  static async create(_token: string, payload: ProductPayload) {
    await delay(220);
    const db = getDB();

    const sku = payload.sku.trim();
    const barcode = payload.barcode.trim();
    const name = payload.name.trim();
    const brand = payload.brand.trim();
    const supplier = payload.supplier.trim();

    const errors: string[] = [];
    if (sku.length < 3) errors.push('sku: El SKU debe tener al menos 3 caracteres');
    if (!barcode) errors.push('barcode: El código de barras es obligatorio');
    if (name.length < 3) errors.push('name: El nombre debe tener al menos 3 caracteres');
    if (!brand) errors.push('brand: La marca es obligatoria');
    if (!supplier) errors.push('supplier: El proveedor es obligatorio');
    if (!(payload.basePrice >= 0)) errors.push('basePrice: El precio base no puede ser negativo');
    if (!(payload.criticalStock >= 0)) {
      errors.push('criticalStock: El stock crítico no puede ser negativo');
    }
    if (payload.weight !== undefined && !(payload.weight > 0)) {
      errors.push('weight: El peso debe ser estrictamente mayor a 0');
    }
    if (payload.volume !== undefined && !(payload.volume > 0)) {
      errors.push('volume: El volumen debe ser estrictamente mayor a 0');
    }
    if (errors.length > 0) throw new Error(`Datos inválidos: ${errors.join(' | ')}`);
    assertValidStatus(payload.status);

    if (db.products.some((p) => p.sku === sku)) throw new Error('El SKU ya existe en el catálogo');
    if (db.products.some((p) => p.barcode === barcode)) {
      throw new Error('El código de barras ya está registrado');
    }

    const product = {
      id: db.nextIds.product++,
      sku,
      barcode,
      name,
      brand,
      supplier,
      unitOfMeasure: payload.unitOfMeasure,
      weight: payload.weight ?? null,
      volume: payload.volume ?? null,
      basePrice: Number(payload.basePrice),
      criticalStock: Number(payload.criticalStock),
      status: (payload.status as ProductStatus) || 'ACTIVO',
      createdAt: new Date().toISOString(),
    };
    db.products.push(product);

    // Demo: el producto nace con una fila de stock en 0 en la bodega de quien lo crea,
    // así aparece de inmediato en Inventario / Stock crítico / Entradas.
    const warehouseId = getActiveUserRecord().assignedWarehouseId ?? db.warehouses[0]?.id;
    if (warehouseId && !findStock(db, product.id, warehouseId)) {
      db.stocks.push({
        id: db.nextIds.stock++,
        productId: product.id,
        warehouseId,
        quantity: 0,
      });
    }

    saveDB();
    emitStockChanged(product.id, warehouseId ?? 0, 0);
    return { success: true, data: serializeProduct(db, product.id) };
  }

  static async update(_token: string, id: number | string, payload: Partial<ProductPayload>) {
    await delay(220);
    const db = getDB();
    const product = db.products.find((p) => p.id === Number(id));
    if (!product) throw new Error('Producto no encontrado');

    const errors: string[] = [];
    if (payload.name !== undefined && payload.name.trim().length < 3) {
      errors.push('name: El nombre debe tener al menos 3 caracteres');
    }
    if (payload.brand !== undefined && !payload.brand.trim()) {
      errors.push('brand: La marca no puede estar vacía');
    }
    if (payload.supplier !== undefined && !payload.supplier.trim()) {
      errors.push('supplier: El proveedor no puede estar vacío');
    }
    if (payload.basePrice !== undefined && !(payload.basePrice >= 0)) {
      errors.push('basePrice: El precio base no puede ser negativo');
    }
    if (payload.criticalStock !== undefined && !(payload.criticalStock >= 0)) {
      errors.push('criticalStock: El stock crítico no puede ser negativo');
    }
    if (errors.length > 0) throw new Error(`Datos inválidos: ${errors.join(' | ')}`);
    assertValidStatus(payload.status);

    // Igual que el backend: SKU y código de barras no se modifican en la edición.
    if (payload.name !== undefined) product.name = payload.name.trim();
    if (payload.brand !== undefined) product.brand = payload.brand.trim();
    if (payload.supplier !== undefined) product.supplier = payload.supplier.trim();
    if (payload.unitOfMeasure !== undefined) product.unitOfMeasure = payload.unitOfMeasure;
    if (payload.weight !== undefined) product.weight = payload.weight;
    if (payload.volume !== undefined) product.volume = payload.volume;
    if (payload.basePrice !== undefined) product.basePrice = Number(payload.basePrice);
    if (payload.criticalStock !== undefined) product.criticalStock = Number(payload.criticalStock);
    if (payload.status !== undefined) product.status = payload.status as ProductStatus;

    saveDB();
    emitStockChanged(product.id, 0, 0);
    return { success: true, data: serializeProduct(db, product.id) };
  }

  static async getAll<T = any>(_token: string): Promise<T[]> {
    await delay(100);
    const db = getDB();
    return [...db.products]
      .sort((a, b) => b.id - a.id)
      .map((p) => serializeProduct(db, p.id)) as T[];
  }

  static async searchByCode<T = any>(
    _token: string,
    code: string,
    warehouseId?: number | string
  ): Promise<T> {
    await delay(150);
    const db = getDB();
    const needle = code.trim().toLowerCase();
    const product = db.products.find(
      (p) => p.barcode.toLowerCase() === needle || p.sku.toLowerCase() === needle
    );
    if (!product) throw new Error('Producto no encontrado en el catálogo');

    const serialized = serializeProduct(db, product.id)!;
    const hasWarehouse = warehouseId !== undefined && warehouseId !== null && warehouseId !== '';
    const stock = hasWarehouse
      ? (findStock(db, product.id, Number(warehouseId))?.quantity ?? 0)
      : db.stocks.filter((s) => s.productId === product.id).reduce((acc, s) => acc + s.quantity, 0);

    return { ...serialized, stock } as T;
  }

  static async updateStatus(_token: string, id: number | string, status: string) {
    await delay(150);
    assertValidStatus(status);
    const db = getDB();
    const product = db.products.find((p) => p.id === Number(id));
    if (!product) throw new Error('Producto no encontrado');

    product.status = status as ProductStatus;
    saveDB();
    emitStockChanged(product.id, 0, 0);
    return { success: true, data: serializeProduct(db, product.id) };
  }

  static async getByWarehouse<T = any>(
    _token: string,
    warehouseId: number | string,
    limit = 100
  ): Promise<T[]> {
    await delay(100);
    const db = getDB();
    const wid = Number(warehouseId);
    return db.products
      .filter((p) => db.stocks.some((s) => s.productId === p.id && s.warehouseId === wid))
      .sort((a, b) => b.id - a.id)
      .slice(0, limit)
      .map((p) => serializeProduct(db, p.id)) as T[];
  }
}
