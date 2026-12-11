/**
 * Generador mínimo de archivos .xlsx (OOXML dentro de un ZIP sin compresión),
 * sin dependencias. Soporta estilos, formatos numéricos, fórmulas con valor
 * cacheado, celdas combinadas, panel inmovilizado y autofiltro: lo necesario
 * para reproducir los reportes "ejecutivos" que genera el backend con ExcelJS.
 */

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------
type HAlign = 'left' | 'center' | 'right';
type BorderKind = 'none' | 'hair' | 'metaBottom' | 'kpiTop' | 'kpiBottom' | 'header' | 'total';

interface StyleDef {
  bold?: boolean;
  italic?: boolean;
  size?: number;
  color?: string;
  fill?: string;
  numFmt?: string;
  align?: HAlign;
  indent?: number;
  wrap?: boolean;
  border?: BorderKind;
}

const C = {
  primary: 'FF1E3A8A',
  dark: 'FF0F172A',
  slate: 'FF475569',
  kpiBg: 'FFF8FAFC',
  kpiBorder: 'FFCBD5E1',
  hair: 'FFE2E8F0',
  totalBg: 'FFF1F5F9',
  totalTop: 'FF94A3B8',
  totalBottom: 'FF1E293B',
  white: 'FFFFFFFF',
};

const FMT = {
  int: '#,##0',
  dec2: '#,##0.##',
  dec3: '#,##0.###',
  clp: '$#,##0',
};

const bodyBase: StyleDef = { size: 10, color: C.dark, border: 'hair' };

const STYLE_DEFS = {
  default: {} as StyleDef,
  title: { bold: true, size: 16, color: C.white, fill: C.primary, align: 'left', indent: 1 },
  subtitle: { italic: true, size: 10, color: C.slate, align: 'left', indent: 1 },
  meta: { size: 9.5, color: C.dark, fill: C.kpiBg, align: 'left', indent: 1, border: 'metaBottom' },
  kpiLabel: { bold: true, size: 9, color: C.slate, fill: C.kpiBg, align: 'center', border: 'kpiTop' },
  kpiInt: { bold: true, size: 13, color: C.primary, fill: C.kpiBg, align: 'center', border: 'kpiBottom', numFmt: FMT.int },
  kpiDec: { bold: true, size: 13, color: C.primary, fill: C.kpiBg, align: 'center', border: 'kpiBottom', numFmt: FMT.dec3 },
  kpiClp: { bold: true, size: 13, color: C.primary, fill: C.kpiBg, align: 'center', border: 'kpiBottom', numFmt: FMT.clp },
  header: { bold: true, size: 10.5, color: C.white, fill: C.primary, align: 'center', wrap: true, border: 'header' },

  text: { ...bodyBase, align: 'left' },
  center: { ...bodyBase, align: 'center' },
  int: { ...bodyBase, align: 'right', numFmt: FMT.int },
  dec2: { ...bodyBase, align: 'right', numFmt: FMT.dec2 },
  dec3: { ...bodyBase, align: 'right', numFmt: FMT.dec3 },
  clp: { ...bodyBase, align: 'right', numFmt: FMT.clp },
  ok: { ...bodyBase, bold: true, color: 'FF166534', fill: 'FFDCFCE7', align: 'center' },
  critical: { ...bodyBase, bold: true, color: 'FF991B1B', fill: 'FFFEE2E2', align: 'center' },

  textZ: { ...bodyBase, fill: C.kpiBg, align: 'left' },
  centerZ: { ...bodyBase, fill: C.kpiBg, align: 'center' },
  intZ: { ...bodyBase, fill: C.kpiBg, align: 'right', numFmt: FMT.int },
  dec2Z: { ...bodyBase, fill: C.kpiBg, align: 'right', numFmt: FMT.dec2 },
  dec3Z: { ...bodyBase, fill: C.kpiBg, align: 'right', numFmt: FMT.dec3 },
  clpZ: { ...bodyBase, fill: C.kpiBg, align: 'right', numFmt: FMT.clp },

  totalText: { bold: true, size: 10.5, color: C.dark, fill: C.totalBg, align: 'left', border: 'total' },
  totalInt: { bold: true, size: 10.5, color: C.dark, fill: C.totalBg, align: 'right', border: 'total', numFmt: FMT.int },
  totalDec2: { bold: true, size: 10.5, color: C.dark, fill: C.totalBg, align: 'right', border: 'total', numFmt: FMT.dec2 },
  totalDec3: { bold: true, size: 10.5, color: C.dark, fill: C.totalBg, align: 'right', border: 'total', numFmt: FMT.dec3 },
  totalClp: { bold: true, size: 10.5, color: C.dark, fill: C.totalBg, align: 'right', border: 'total', numFmt: FMT.clp },
} satisfies Record<string, StyleDef>;

export type StyleName = keyof typeof STYLE_DEFS;

const STYLE_NAMES = Object.keys(STYLE_DEFS) as StyleName[];

// ---------------------------------------------------------------------------
// Modelo de hoja
// ---------------------------------------------------------------------------
export interface Cell {
  /** Valor (o valor cacheado si hay fórmula). */
  v?: string | number | null;
  /** Fórmula sin el signo "=". */
  f?: string;
  s?: StyleName;
}

export interface SheetSpec {
  name: string;
  colWidths: number[];
  /** Filas 1-indexadas por posición del arreglo. `null` = fila vacía. */
  rows: (Cell[] | null)[];
  rowHeights?: Record<number, number>;
  merges?: string[];
  /** Cantidad de filas inmovilizadas arriba. */
  freezeRows?: number;
  autoFilter?: string;
  creator?: string;
}

// ---------------------------------------------------------------------------
// Utilidades XML
// ---------------------------------------------------------------------------
const xmlEscape = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // caracteres de control no permitidos en XML 1.0
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

export function colLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildStylesXml(): { xml: string; index: Record<StyleName, number> } {
  const fonts: string[] = [];
  const fills: string[] = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
  ];
  const borders: string[] = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  const customFmts: string[] = [];
  const fmtId = new Map<string, number>([[FMT.int, 3]]);
  const xfs: string[] = [];
  const index = {} as Record<StyleName, number>;

  const side = (name: string, style: string, color: string) =>
    `<${name} style="${style}"><color rgb="${color}"/></${name}>`;

  const borderXml = (kind: BorderKind): string => {
    switch (kind) {
      case 'hair':
        return `<border>${side('left', 'hair', C.hair)}${side('right', 'hair', C.hair)}${side('top', 'hair', C.hair)}${side('bottom', 'hair', C.hair)}<diagonal/></border>`;
      case 'metaBottom':
        return `<border><left/><right/><top/>${side('bottom', 'thin', C.kpiBorder)}<diagonal/></border>`;
      case 'kpiTop':
        return `<border>${side('left', 'thin', C.kpiBorder)}${side('right', 'thin', C.kpiBorder)}${side('top', 'thin', C.kpiBorder)}<bottom/><diagonal/></border>`;
      case 'kpiBottom':
        return `<border>${side('left', 'thin', C.kpiBorder)}${side('right', 'thin', C.kpiBorder)}<top/>${side('bottom', 'medium', C.primary)}<diagonal/></border>`;
      case 'header':
        return `<border><left/><right/><top/>${side('bottom', 'medium', C.dark)}<diagonal/></border>`;
      case 'total':
        return `<border><left/><right/>${side('top', 'thin', C.totalTop)}${side('bottom', 'double', C.totalBottom)}<diagonal/></border>`;
      default:
        return borders[0];
    }
  };

  const pushUnique = (list: string[], xml: string) => {
    const i = list.indexOf(xml);
    if (i >= 0) return i;
    list.push(xml);
    return list.length - 1;
  };

  for (const name of STYLE_NAMES) {
    const def: StyleDef = STYLE_DEFS[name];

    const font =
      `<font>${def.bold ? '<b/>' : ''}${def.italic ? '<i/>' : ''}` +
      `<sz val="${def.size ?? 11}"/><color rgb="${def.color ?? 'FF000000'}"/><name val="Calibri"/><family val="2"/></font>`;
    const fontIdx = pushUnique(fonts, font);

    let fillIdx = 0;
    if (def.fill) {
      fillIdx = pushUnique(
        fills,
        `<fill><patternFill patternType="solid"><fgColor rgb="${def.fill}"/><bgColor indexed="64"/></patternFill></fill>`
      );
    }

    const borderIdx = def.border && def.border !== 'none' ? pushUnique(borders, borderXml(def.border)) : 0;

    let numFmtId = 0;
    if (def.numFmt) {
      if (!fmtId.has(def.numFmt)) {
        const id = 164 + customFmts.length;
        fmtId.set(def.numFmt, id);
        customFmts.push(`<numFmt numFmtId="${id}" formatCode="${xmlEscape(def.numFmt)}"/>`);
      }
      numFmtId = fmtId.get(def.numFmt)!;
    }

    const alignment =
      def.align || def.wrap || def.indent
        ? `<alignment vertical="center"${def.align ? ` horizontal="${def.align}"` : ''}${
            def.indent ? ` indent="${def.indent}"` : ''
          }${def.wrap ? ' wrapText="1"' : ''}/>`
        : '';

    xfs.push(
      `<xf numFmtId="${numFmtId}" fontId="${fontIdx}" fillId="${fillIdx}" borderId="${borderIdx}" xfId="0"` +
        `${numFmtId ? ' applyNumberFormat="1"' : ''} applyFont="1"${fillIdx ? ' applyFill="1"' : ''}` +
        `${borderIdx ? ' applyBorder="1"' : ''}${alignment ? ' applyAlignment="1">' + alignment + '</xf>' : '/>'}`
    );
    index[name] = xfs.length - 1;
  }

  const xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    (customFmts.length ? `<numFmts count="${customFmts.length}">${customFmts.join('')}</numFmts>` : '') +
    `<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
    `<fills count="${fills.length}">${fills.join('')}</fills>` +
    `<borders count="${borders.length}">${borders.join('')}</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;

  return { xml, index };
}

function buildSheetXml(spec: SheetSpec, styleIndex: Record<StyleName, number>): string {
  const rowsXml: string[] = [];
  let maxCol = 0;

  spec.rows.forEach((row, r) => {
    const rowNum = r + 1;
    const height = spec.rowHeights?.[rowNum];
    const heightAttr = height ? ` ht="${height}" customHeight="1"` : '';

    if (!row || row.length === 0) {
      if (height) rowsXml.push(`<row r="${rowNum}"${heightAttr}/>`);
      return;
    }

    maxCol = Math.max(maxCol, row.length);
    const cells = row
      .map((cell, c) => {
        if (!cell) return '';
        const ref = `${colLetter(c)}${rowNum}`;
        const s = styleIndex[cell.s ?? 'default'];
        const hasValue = cell.v !== undefined && cell.v !== null && cell.v !== '';

        if (cell.f) {
          const cached =
            typeof cell.v === 'number' && Number.isFinite(cell.v) ? `<v>${cell.v}</v>` : '';
          return `<c r="${ref}" s="${s}"><f>${xmlEscape(cell.f)}</f>${cached}</c>`;
        }
        if (!hasValue) return `<c r="${ref}" s="${s}"/>`;
        if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
          return `<c r="${ref}" s="${s}"><v>${cell.v}</v></c>`;
        }
        return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(
          String(cell.v)
        )}</t></is></c>`;
      })
      .join('');

    rowsXml.push(`<row r="${rowNum}"${heightAttr}>${cells}</row>`);
  });

  const lastRef = `${colLetter(Math.max(maxCol, spec.colWidths.length) - 1)}${spec.rows.length}`;
  const freeze = spec.freezeRows
    ? `<pane ySplit="${spec.freezeRows}" topLeftCell="A${spec.freezeRows + 1}" activePane="bottomLeft" state="frozen"/>` +
      `<selection pane="bottomLeft" activeCell="A${spec.freezeRows + 1}" sqref="A${spec.freezeRows + 1}"/>`
    : '';

  const cols = spec.colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="A1:${lastRef}"/>` +
    `<sheetViews><sheetView showGridLines="0" workbookViewId="0">${freeze}</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${cols}</cols>` +
    `<sheetData>${rowsXml.join('')}</sheetData>` +
    (spec.autoFilter ? `<autoFilter ref="${spec.autoFilter}"/>` : '') +
    (spec.merges?.length
      ? `<mergeCells count="${spec.merges.length}">${spec.merges
          .map((m) => `<mergeCell ref="${m}"/>`)
          .join('')}</mergeCells>`
      : '') +
    `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>` +
    `<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>` +
    `</worksheet>`
  );
}

// ---------------------------------------------------------------------------
// ZIP (método "stored")
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(files: { name: string; content: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  const DOS_TIME = 0;
  const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01

  for (const file of files) {
    const name = enc.encode(file.name);
    const data = enc.encode(file.content);
    const crc = crc32(data);

    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // nombres en UTF-8
    lv.setUint16(8, 0, true);
    lv.setUint16(10, DOS_TIME, true);
    lv.setUint16(12, DOS_DATE, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true);
    lv.setUint16(28, 0, true);
    local.set(name, 30);

    const cen = new Uint8Array(46 + name.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, DOS_TIME, true);
    cv.setUint16(14, DOS_DATE, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cen.set(name, 46);

    parts.push(local, data);
    central.push(cen);
    offset += local.length + data.length;
  }

  const centralSize = central.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const all = [...parts, ...central, eocd];
  const out = new Uint8Array(all.reduce((acc, p) => acc + p.length, 0));
  let pos = 0;
  for (const p of all) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function buildXlsxBytes(spec: SheetSpec): Uint8Array {
  const styles = buildStylesXml();
  const sheetName = xmlEscape(spec.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const creator = xmlEscape(spec.creator ?? 'StockHub ERP');
  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  return createZip([
    {
      name: '[Content_Types].xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
        `</Types>`,
    },
    {
      name: '_rels/.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
        `</Relationships>`,
    },
    {
      name: 'docProps/core.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
        `<dc:creator>${creator}</dc:creator>` +
        `<dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>` +
        `</cp:coreProperties>`,
    },
    {
      name: 'xl/workbook.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets>` +
        `<calcPr calcId="191029" fullCalcOnLoad="1"/>` +
        `</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { name: 'xl/styles.xml', content: styles.xml },
    { name: 'xl/worksheets/sheet1.xml', content: buildSheetXml(spec, styles.index) },
  ]);
}

export function buildXlsxBlob(spec: SheetSpec): Blob {
  const bytes = buildXlsxBytes(spec);
  // copia a un ArrayBuffer "puro" para satisfacer BlobPart en TS estricto
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: XLSX_MIME });
}
