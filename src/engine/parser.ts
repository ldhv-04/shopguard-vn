import * as XLSX from 'xlsx';
import type { NormalizedOrder, OrderStatus, PlatformType } from '../contracts/audit';

type RawRow = Record<string, unknown>;

const STATUS_RETURN_HINTS = ['hoàn', 'trả', 'return', 'refund', 'bồi hoàn'];
const STATUS_CANCEL_HINTS = ['hủy', 'huỷ', 'cancel'];

export function parseVnCurrency(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const text = String(raw ?? '').trim();
  if (!text || text === '-' || text === '--') {
    return 0;
  }
  const isParenNegative = text.startsWith('(') && text.endsWith(')');
  const stripped = text.replace(/[^\d.,-]/g, '');
  if (!stripped || stripped === '-') {
    return 0;
  }
  const normalized = normalizeSeparators(stripped);
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return isParenNegative ? -Math.abs(parsed) : parsed;
}

function normalizeSeparators(numText: string): string {
  const dots = (numText.match(/\./g) ?? []).length;
  const commas = (numText.match(/,/g) ?? []).length;
  if (dots > 1 && commas === 0) {
    return numText.replace(/\./g, '');
  }
  if (commas > 1 && dots === 0) {
    return numText.replace(/,/g, '');
  }
  if (dots === 1 && /\.\d{3}$/.test(numText)) {
    return numText.replace('.', '');
  }
  if (commas === 1 && /,\d{3}$/.test(numText)) {
    return numText.replace(',', '');
  }
  return numText.replace(/,/g, '.');
}

function normalizeStatus(raw: unknown): OrderStatus {
  const low = String(raw ?? '').toLowerCase();
  if (STATUS_RETURN_HINTS.some((h) => low.includes(h))) {
    return 'returned';
  }
  if (STATUS_CANCEL_HINTS.some((h) => low.includes(h))) {
    return 'cancelled';
  }
  return 'completed';
}

function pickField(row: RawRow, candidates: readonly string[]): unknown {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find((k) => k.toLowerCase().includes(cand));
    if (found !== undefined && row[found] !== undefined && row[found] !== '') {
      return row[found];
    }
  }
  return undefined;
}

function detectPlatform(row: RawRow, hint?: PlatformType): PlatformType {
  if (hint) {
    return hint;
  }
  const joined = Object.keys(row).join(' ').toLowerCase();
  if (joined.includes('tiktok') || joined.includes('settlement') || joined.includes('sfr')) {
    return 'tiktok_shop';
  }
  return 'shopee';
}

function normalizeIsoDate(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) {
    return new Date().toISOString();
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

const HEADER_TOKENS = [
  'mã đơn',
  'order id',
  'order_id',
  'ma_don',
  'gmv',
  'doanh thu',
  'settlement',
  'trạng thái',
  'thuế',
  'hoa hồng',
  'thực nhận',
];
const TARGET_SHEET_HINTS = ['income', 'doanh thu', 'settlement', 'order', 'đơn'];

function pickTargetSheetName(sheetNames: readonly string[]): string | undefined {
  const matched = sheetNames.find((name) => {
    const low = name.toLowerCase();
    return TARGET_SHEET_HINTS.some((hint) => low.includes(hint));
  });
  return matched ?? sheetNames[0];
}

function findHeaderRowIndex(matrix: readonly (readonly unknown[])[]): number {
  const limit = Math.min(matrix.length, 15);
  for (let i = 0; i < limit; i++) {
    const cells = matrix[i].map((c) => String(c ?? '').trim().toLowerCase());
    const hits = HEADER_TOKENS.filter((tok) => cells.some((cell) => cell.includes(tok))).length;
    if (hits >= 2) {
      return i;
    }
  }
  return 0;
}

function rowsFromMatrix(matrix: readonly (readonly unknown[])[], headerIdx: number): RawRow[] {
  const headerCells = matrix[headerIdx] ?? [];
  const headers = headerCells.map((cell, idx) => String(cell ?? '').trim() || `col_${idx}`);
  const out: RawRow[] = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const rowCells = matrix[r];
    if (!rowCells || rowCells.every((c) => String(c ?? '').trim() === '')) {
      continue;
    }
    const obj: RawRow = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = rowCells[c] ?? '';
    }
    out.push(obj);
  }
  return out;
}

export class SettlementFileParser {
  public parseArrayBuffer(buffer: ArrayBuffer, platformHint?: PlatformType): NormalizedOrder[] {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const targetSheet = pickTargetSheetName(workbook.SheetNames);
    if (!targetSheet) {
      return [];
    }
    const sheet = workbook.Sheets[targetSheet];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matrix.length === 0) {
      return [];
    }
    const headerIdx = findHeaderRowIndex(matrix);
    const rows = rowsFromMatrix(matrix, headerIdx);
    return this.parseRows(rows, platformHint);
  }

  public parseRows(rows: readonly RawRow[], platformHint?: PlatformType): NormalizedOrder[] {
    return rows
      .map((row, index) => this.mapRow(row, index, platformHint))
      .filter((item): item is NormalizedOrder => item !== null);
  }

  private mapRow(row: RawRow, index: number, hint?: PlatformType): NormalizedOrder | null {
    const orderId = String(
      pickField(row, ['mã đơn', 'order id', 'order_id', 'ma_don']) ?? `ORD-${index + 1}`
    ).trim();
    const gmv = Math.max(0, parseVnCurrency(pickField(row, ['tổng giá', 'gmv', 'doanh thu', 'order amount', 'gross'])));
    const netRaw = pickField(row, ['thực nhận', 'net payout', 'settlement', 'net_payout']);
    const comm = Math.abs(parseVnCurrency(pickField(row, ['hoa hồng', 'commission', 'cố định', 'fixed fee'])));
    const svc = Math.abs(parseVnCurrency(pickField(row, ['dịch vụ', 'service fee', 'voucher xtra', 'freeship'])));
    const pay = Math.abs(parseVnCurrency(pickField(row, ['thanh toán', 'payment fee', 'giao dịch'])));
    const ship = Math.abs(parseVnCurrency(pickField(row, ['phí vận chuyển', 'shipping fee', 'ship_fee'])));
    const retShip = Math.abs(parseVnCurrency(pickField(row, ['phí hoàn', 'return shipping', 'phí trả hàng', 'return_fee'])));
    const tax = Math.abs(parseVnCurrency(pickField(row, ['thuế', 'nd117', 'tax withheld', 'khấu trừ thuế'])));

    if (gmv === 0 && netRaw === undefined && comm === 0 && tax === 0) {
      return null;
    }
    const totalFees = comm + svc + pay + ship + retShip;
    const net = netRaw !== undefined ? parseVnCurrency(netRaw) : gmv - totalFees - tax;
    const orderDate = normalizeIsoDate(pickField(row, ['ngày tạo', 'order date', 'created', 'order_date']));
    const eventDate = normalizeIsoDate(pickField(row, ['ngày hoàn', 'ngày giao', 'return date', 'delivered', 'event_date']) ?? orderDate);
    const vidRaw = String(pickField(row, ['video', 'unboxing', 'bằng chứng']) ?? '').toLowerCase();

    return {
      orderId,
      platform: detectPlatform(row, hint),
      sku: String(pickField(row, ['sku', 'mã sản phẩm']) ?? 'UNKNOWN-SKU').trim() || 'UNKNOWN-SKU',
      productName: String(pickField(row, ['tên sản phẩm', 'product', 'san_pham']) ?? 'Sản phẩm TMĐT').trim(),
      status: normalizeStatus(pickField(row, ['trạng thái', 'status', 'tình trạng'])),
      orderDateIso: orderDate,
      deliveredOrReturnDateIso: eventDate,
      grossGmvVnd: gmv,
      commissionFeeVnd: comm,
      serviceFeeVnd: svc,
      paymentFeeVnd: pay,
      shippingFeeVnd: ship,
      returnShippingFeeVnd: retShip,
      taxWithheldVnd: tax,
      netPayoutVnd: net,
      hasUnboxingVideo: vidRaw === 'true' || vidRaw === '1' || vidRaw === 'có' || vidRaw === 'yes',
    };
  }
}
