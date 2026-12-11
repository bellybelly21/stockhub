import { chileDayKey, formatDateTimeChile } from '../demo/dates';
import { delay, getActiveUserRecord, getDB } from '../demo/mockStore';
import { buildXlsxBlob, colLetter, type Cell, type SheetSpec, type StyleName } from '../demo/xlsx';

export type ReportType = 'stock' | 'sales' | 'sellers';

export interface DateRange {
  from: string;
  to: string;
}

const HEADER_ROW = 8;
const DATA_START_ROW = 9;
const COMPANY_NAME = 'Sistema de Gestión e Inventario';

interface Kpi {
  from: number;
  to: number;
  label: string;
  style: 'kpiInt' | 'kpiDec' | 'kpiClp';
  formula?: string;
  value: number;
}

interface ExecutiveSheet {
  name: string;
  period: string;
  generatedBy: string;
  headers: string[];
  widths: number[];
  kpis: Kpi[];
  rows: Cell[][];
  totals?: Cell[];
}

const ZEBRA: Partial<Record<StyleName, StyleName>> = {
  text: 'textZ',
  center: 'centerZ',
  int: 'intZ',
  dec2: 'dec2Z',
  dec3: 'dec3Z',
  clp: 'clpZ',
};

const ddmmyyyy = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** Hoja "ejecutiva": título, metadatos, tarjetas KPI, tabla con filtro y fila de totales. */
function buildExecutiveSheet(sheet: ExecutiveSheet): SheetSpec {
  const colCount = sheet.headers.length;
  const lastCol = colLetter(colCount - 1);
  const lastDataRow = sheet.rows.length > 0 ? DATA_START_ROW + sheet.rows.length - 1 : DATA_START_ROW;

  const fillRow = (style: StyleName, first: Cell): Cell[] =>
    Array.from({ length: colCount }, (_, i) => (i === 0 ? first : { s: style }));

  const rows: (Cell[] | null)[] = [];
  rows[0] = fillRow('title', { v: sheet.name.toUpperCase(), s: 'title' });
  rows[1] = fillRow('subtitle', { v: COMPANY_NAME, s: 'subtitle' });
  rows[2] = fillRow('meta', {
    v: `Período: ${sheet.period}   |   Emitido el: ${formatDateTimeChile(new Date())} (CLT)   |   Emitido por: ${sheet.generatedBy}`,
    s: 'meta',
  });
  rows[3] = null;

  const kpiLabels: Cell[] = Array.from({ length: colCount }, () => ({ s: 'kpiLabel' as StyleName }));
  const kpiValues: Cell[] = Array.from({ length: colCount }, () => ({ s: 'kpiLabel' as StyleName }));
  const merges = [`A1:${lastCol}1`, `A2:${lastCol}2`, `A3:${lastCol}3`];
  for (const k of sheet.kpis) {
    kpiLabels[k.from] = { v: k.label, s: 'kpiLabel' };
    for (let c = k.from + 1; c <= k.to; c++) kpiLabels[c] = { s: 'kpiLabel' };
    kpiValues[k.from] = {
      v: k.value,
      s: k.style,
      ...(k.formula && sheet.rows.length > 0 ? { f: k.formula } : {}),
    };
    for (let c = k.from + 1; c <= k.to; c++) kpiValues[c] = { s: k.style };
    if (k.to > k.from) {
      merges.push(`${colLetter(k.from)}5:${colLetter(k.to)}5`, `${colLetter(k.from)}6:${colLetter(k.to)}6`);
    }
  }
  rows[4] = kpiLabels;
  rows[5] = kpiValues;
  rows[6] = null;
  rows[HEADER_ROW - 1] = sheet.headers.map((h) => ({ v: h, s: 'header' as StyleName }));

  sheet.rows.forEach((row, idx) => {
    const zebra = idx % 2 === 1;
    rows[DATA_START_ROW - 1 + idx] = row.map((cell) => {
      const base = cell.s ?? 'text';
      return { ...cell, s: zebra ? (ZEBRA[base] ?? base) : base };
    });
  });

  if (sheet.totals && sheet.rows.length > 0) {
    rows[lastDataRow] = sheet.totals;
  }

  // Evita huecos `undefined` en el arreglo disperso
  for (let i = 0; i < rows.length; i++) if (rows[i] === undefined) rows[i] = null;

  return {
    name: sheet.name,
    colWidths: sheet.widths,
    rows,
    rowHeights: { 1: 30, 2: 18, 3: 20, 4: 10, 5: 18, 6: 26, 7: 10, [HEADER_ROW]: 24 },
    merges,
    freezeRows: HEADER_ROW,
    autoFilter: `A${HEADER_ROW}:${lastCol}${Math.max(lastDataRow, HEADER_ROW)}`,
    creator: sheet.generatedBy,
  };
}

const sum = (nums: number[]) => nums.reduce((a, b) => a + b, 0);
const rangeOf = (col: string, last: number) => `${col}${DATA_START_ROW}:${col}${last}`;

function stockReport(generatedBy: string): { spec: SheetSpec; filename: string } {
  const db = getDB();
  const now = new Date();

  const lines = db.stocks
    .map((s) => {
      const product = db.products.find((p) => p.id === s.productId);
      const warehouse = db.warehouses.find((w) => w.id === s.warehouseId);
      if (!product || !warehouse || !warehouse.isActive || product.status === 'INACTIVO') return null;
      return { s, product, warehouse };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null)
    .sort(
      (a, b) =>
        a.warehouse.name.localeCompare(b.warehouse.name, 'es-CL') ||
        a.product.name.localeCompare(b.product.name, 'es-CL')
    );

  const last = lines.length > 0 ? DATA_START_ROW + lines.length - 1 : DATA_START_ROW;
  const rows: Cell[][] = lines.map(({ s, product, warehouse }, idx) => {
    const r = DATA_START_ROW + idx;
    const critical = s.quantity <= product.criticalStock;
    return [
      { v: product.sku, s: 'center' },
      { v: product.name, s: 'text' },
      { v: product.brand, s: 'text' },
      { v: warehouse.name, s: 'text' },
      { v: product.unitOfMeasure, s: 'center' },
      { v: s.quantity, s: 'dec2' },
      { v: product.criticalStock, s: 'dec2' },
      { v: critical ? 'CRÍTICO' : 'OK', s: critical ? 'critical' : 'ok' },
      { v: product.basePrice, s: 'clp' },
      { v: s.quantity * product.basePrice, f: `F${r}*I${r}`, s: 'clp' },
    ];
  });

  const totalUnits = sum(lines.map((l) => l.s.quantity));
  const totalValue = sum(lines.map((l) => l.s.quantity * l.product.basePrice));
  const criticalCount = lines.filter((l) => l.s.quantity <= l.product.criticalStock).length;
  const avgPrice = lines.length ? sum(lines.map((l) => l.product.basePrice)) / lines.length : 0;

  const spec = buildExecutiveSheet({
    name: 'Estado Diario de Stock',
    period: `Al ${ddmmyyyy(chileDayKey(now))}`,
    generatedBy,
    headers: ['SKU', 'Producto', 'Marca', 'Bodega', 'Unidad', 'Stock Actual', 'Stock Crítico', 'Estado', 'Precio Base', 'Valorizado'],
    widths: [16, 32, 18, 22, 12, 15, 15, 14, 16, 18],
    kpis: [
      { from: 0, to: 1, label: 'ÍTEMS VISIBLES', style: 'kpiInt', formula: `SUBTOTAL(3, ${rangeOf('A', last)})`, value: lines.length },
      { from: 2, to: 3, label: 'UNIDADES EN STOCK', style: 'kpiDec', formula: `SUBTOTAL(9, ${rangeOf('F', last)})`, value: totalUnits },
      { from: 4, to: 6, label: 'EN STOCK CRÍTICO', style: 'kpiInt', formula: `COUNTIF(${rangeOf('H', last)}, "CRÍTICO")`, value: criticalCount },
      { from: 7, to: 9, label: 'VALORIZACIÓN TOTAL', style: 'kpiClp', formula: `SUBTOTAL(9, ${rangeOf('J', last)})`, value: totalValue },
    ],
    rows,
    totals: [
      { v: 'TOTALES', s: 'totalText' },
      { s: 'totalText' },
      { s: 'totalText' },
      { s: 'totalText' },
      { s: 'totalText' },
      { v: totalUnits, f: `SUBTOTAL(9, ${rangeOf('F', last)})`, s: 'totalDec2' },
      { s: 'totalText' },
      { s: 'totalText' },
      { v: avgPrice, f: `SUBTOTAL(1, ${rangeOf('I', last)})`, s: 'totalClp' },
      { v: totalValue, f: `SUBTOTAL(9, ${rangeOf('J', last)})`, s: 'totalClp' },
    ],
  });

  return { spec, filename: `estado-stock-${chileDayKey(now)}.xlsx` };
}

function salesInRange(range: DateRange | undefined) {
  const db = getDB();
  const today = chileDayKey(new Date());
  const from = range?.from || `${today.slice(0, 8)}01`;
  const to = range?.to || today;
  const sales = db.sales
    .filter((s) => s.taxStatus !== 'ANULADO')
    .filter((s) => {
      const key = chileDayKey(new Date(s.createdAt));
      return key >= from && key <= to;
    });
  return { db, sales, from, to };
}

const netUnits = (details: { quantity: number; returnedQuantity: number }[]) =>
  Number(sum(details.map((d) => d.quantity - d.returnedQuantity)).toFixed(3));

function salesReport(range: DateRange | undefined, generatedBy: string): { spec: SheetSpec; filename: string } {
  const { db, sales, from, to } = salesInRange(range);
  const ordered = [...sales].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const last = ordered.length > 0 ? DATA_START_ROW + ordered.length - 1 : DATA_START_ROW;

  const rows: Cell[][] = ordered.map((sale) => [
    { v: formatDateTimeChile(new Date(sale.createdAt)), s: 'center' },
    { v: db.warehouses.find((w) => w.id === sale.warehouseId)?.name ?? '-', s: 'text' },
    { v: db.users.find((u) => u.id === sale.sellerId)?.name ?? '-', s: 'text' },
    { v: netUnits(sale.details), s: 'dec3' },
    { v: sale.total, s: 'clp' },
  ]);

  const totalUnits = sum(ordered.map((s) => netUnits(s.details)));
  const totalSold = sum(ordered.map((s) => s.total));
  const avg = ordered.length ? totalSold / ordered.length : 0;

  const spec = buildExecutiveSheet({
    name: 'Consolidado de Ventas',
    period: `${ddmmyyyy(from)} al ${ddmmyyyy(to)}`,
    generatedBy,
    headers: ['Fecha', 'Bodega', 'Vendedor', 'Unidades', 'Total'],
    widths: [22, 24, 28, 16, 20],
    kpis: [
      { from: 0, to: 0, label: 'N° DE VENTAS', style: 'kpiInt', formula: `SUBTOTAL(3, ${rangeOf('A', last)})`, value: ordered.length },
      { from: 1, to: 1, label: 'UNIDADES VENDIDAS', style: 'kpiDec', formula: `SUBTOTAL(9, ${rangeOf('D', last)})`, value: totalUnits },
      { from: 2, to: 3, label: 'PROMEDIO POR VENTA', style: 'kpiClp', formula: `SUBTOTAL(1, ${rangeOf('E', last)})`, value: avg },
      { from: 4, to: 4, label: 'TOTAL VENDIDO', style: 'kpiClp', formula: `SUBTOTAL(9, ${rangeOf('E', last)})`, value: totalSold },
    ],
    rows,
    totals: [
      { v: 'TOTALES', s: 'totalText' },
      { s: 'totalText' },
      { s: 'totalText' },
      { v: totalUnits, f: `SUBTOTAL(9, ${rangeOf('D', last)})`, s: 'totalDec3' },
      { v: totalSold, f: `SUBTOTAL(9, ${rangeOf('E', last)})`, s: 'totalClp' },
    ],
  });

  return { spec, filename: `consolidado-ventas-${from}_a_${to}.xlsx` };
}

function sellersReport(range: DateRange | undefined, generatedBy: string): { spec: SheetSpec; filename: string } {
  const { db, sales, from, to } = salesInRange(range);

  const bySeller = new Map<
    string,
    { rut: string; name: string; email: string; transactions: number; units: number; totalSold: number }
  >();
  for (const sale of sales) {
    const seller = db.users.find((u) => u.id === sale.sellerId);
    if (!seller || seller.role === 'ADMIN') continue; // el reporte excluye administradores
    const prev = bySeller.get(seller.id) ?? {
      rut: seller.rut,
      name: seller.name,
      email: seller.email,
      transactions: 0,
      units: 0,
      totalSold: 0,
    };
    prev.transactions += 1;
    prev.units += netUnits(sale.details);
    prev.totalSold += sale.total;
    bySeller.set(seller.id, prev);
  }

  const sellers = Array.from(bySeller.values()).sort((a, b) => b.totalSold - a.totalSold);
  const last = sellers.length > 0 ? DATA_START_ROW + sellers.length - 1 : DATA_START_ROW;

  const rows: Cell[][] = sellers.map((s, idx) => {
    const r = DATA_START_ROW + idx;
    return [
      { v: s.rut, s: 'center' },
      { v: s.name, s: 'text' },
      { v: s.email, s: 'text' },
      { v: s.transactions, s: 'int' },
      { v: Number(s.units.toFixed(3)), s: 'dec3' },
      { v: Math.round(s.totalSold), s: 'clp' },
      { v: s.transactions > 0 ? Math.round(s.totalSold) / s.transactions : 0, f: `IF(D${r}>0, F${r}/D${r}, 0)`, s: 'clp' },
    ];
  });

  const totalTx = sum(sellers.map((s) => s.transactions));
  const totalUnits = sum(sellers.map((s) => s.units));
  const totalSold = sum(sellers.map((s) => Math.round(s.totalSold)));
  const avgTicket = sellers.length
    ? sum(sellers.map((s) => (s.transactions > 0 ? Math.round(s.totalSold) / s.transactions : 0))) / sellers.length
    : 0;

  const spec = buildExecutiveSheet({
    name: 'Desempeño por Vendedor',
    period: `${ddmmyyyy(from)} al ${ddmmyyyy(to)}`,
    generatedBy,
    headers: ['RUT', 'Vendedor', 'Email', 'Transacciones', 'Unidades Vendidas', 'Total Vendido', 'Ticket Promedio'],
    widths: [16, 26, 28, 16, 18, 18, 18],
    kpis: [
      { from: 0, to: 1, label: 'VENDEDORES ACTIVOS', style: 'kpiInt', formula: `SUBTOTAL(3, ${rangeOf('A', last)})`, value: sellers.length },
      { from: 2, to: 3, label: 'TOTAL TRANSACCIONES', style: 'kpiInt', formula: `SUBTOTAL(9, ${rangeOf('D', last)})`, value: totalTx },
      { from: 4, to: 4, label: 'UNIDADES VENDIDAS', style: 'kpiDec', formula: `SUBTOTAL(9, ${rangeOf('E', last)})`, value: totalUnits },
      { from: 5, to: 6, label: 'TOTAL VENDIDO', style: 'kpiClp', formula: `SUBTOTAL(9, ${rangeOf('F', last)})`, value: totalSold },
    ],
    rows,
    totals: [
      { v: 'TOTAL / PROM.', s: 'totalText' },
      { s: 'totalText' },
      { s: 'totalText' },
      { v: totalTx, f: `SUBTOTAL(9, ${rangeOf('D', last)})`, s: 'totalInt' },
      { v: totalUnits, f: `SUBTOTAL(9, ${rangeOf('E', last)})`, s: 'totalDec3' },
      { v: totalSold, f: `SUBTOTAL(9, ${rangeOf('F', last)})`, s: 'totalClp' },
      { v: avgTicket, f: `SUBTOTAL(1, ${rangeOf('G', last)})`, s: 'totalClp' },
    ],
  });

  return { spec, filename: `desempeno-vendedores-${from}_a_${to}.xlsx` };
}

export class ReportService {
  /** Genera el .xlsx en el navegador a partir de los datos actuales de la demo. */
  static async downloadExcel(
    _token: string,
    type: ReportType,
    range?: DateRange
  ): Promise<{ blob: Blob; filename: string }> {
    await delay(450);
    const generatedBy = getActiveUserRecord().name;

    const { spec, filename } =
      type === 'stock'
        ? stockReport(generatedBy)
        : type === 'sales'
          ? salesReport(range, generatedBy)
          : sellersReport(range, generatedBy);

    return { blob: buildXlsxBlob(spec), filename };
  }
}
