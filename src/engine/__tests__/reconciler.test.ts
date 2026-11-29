import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { NormalizedOrder } from '../../contracts/audit';
import { SettlementFileParser, parseVnCurrency } from '../parser';
import { ProfitLeakageReconciler } from '../reconciler';
import { generateSampleOrders } from '../sampleData';

describe('SettlementFileParser & ProfitLeakageReconciler (Inversion Suite)', () => {
  it('parses Vietnamese currency formats and skips corrupt empty workbooks without NaN', () => {
    expect(parseVnCurrency('1.250.000₫')).toBe(1_250_000);
    expect(parseVnCurrency('(45,000)')).toBe(-45_000);
    expect(parseVnCurrency('-')).toBe(0);
    expect(parseVnCurrency(Number.NaN)).toBe(0);

    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet([
      { 'Mã đơn': 'SPX01', 'Trạng thái': 'Hoàn thành', 'GMV': '500.000 đ', 'Hoa hồng': '75.000', 'Thuế NĐ117': '7.500' },
      { 'Mã đơn': 'SPX_EMPTY', 'GMV': '-' },
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, 'Sheet1');
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parser = new SettlementFileParser();
    const parsed = parser.parseArrayBuffer(out);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].platform).toBe('shopee');
    expect(parsed[0].grossGmvVnd).toBe(500_000);
    expect(parsed[0].taxWithheldVnd).toBe(7_500);
  });

  it('handles zero orders without division by zero', () => {
    const summary = new ProfitLeakageReconciler().analyze([]);
    expect(summary.totalOrders).toBe(0);
    expect(summary.avgTakeRatePct).toBe(0);
    expect(summary.totalRecoverableLeakageVnd).toBe(0);
  });

  it('flags Decree 117 refundable tax, return shipping leak, high take rate, and SLA urgency accurately', () => {
    const nowIso = '2026-11-29T08:00:00.000Z';
    const orders: NormalizedOrder[] = [
      {
        orderId: 'SPX-RET-1',
        platform: 'shopee',
        sku: 'SKU-A',
        productName: 'Test Item',
        status: 'returned',
        orderDateIso: '2026-11-26T00:00:00.000Z',
        deliveredOrReturnDateIso: '2026-11-28T00:00:00.000Z', // 32h ago -> 16h left of 48h SLA
        grossGmvVnd: 1_000_000,
        commissionFeeVnd: 100_000,
        serviceFeeVnd: 50_000,
        paymentFeeVnd: 50_000,
        shippingFeeVnd: 0,
        returnShippingFeeVnd: 45_000,
        taxWithheldVnd: 15_000,
        netPayoutVnd: -60_000,
        hasUnboxingVideo: true,
      },
      {
        orderId: 'TTS-COMP-2',
        platform: 'tiktok_shop',
        sku: 'SKU-B',
        productName: 'High Fee SKU',
        status: 'completed',
        orderDateIso: '2026-11-25T00:00:00.000Z',
        deliveredOrReturnDateIso: '2026-11-27T00:00:00.000Z',
        grossGmvVnd: 200_000,
        commissionFeeVnd: 40_000,
        serviceFeeVnd: 16_000,
        paymentFeeVnd: 10_000, // 66,000 / 200,000 = 33%
        shippingFeeVnd: 0,
        returnShippingFeeVnd: 0,
        taxWithheldVnd: 3_000,
        netPayoutVnd: 131_000,
        hasUnboxingVideo: false,
      },
    ];

    const summary = new ProfitLeakageReconciler().analyze(orders, nowIso);
    expect(summary.totalTaxRecoverableVnd).toBe(15_000);
    expect(summary.totalReturnFeeLeakVnd).toBe(45_000);
    expect(summary.totalRecoverableLeakageVnd).toBe(60_000);
    expect(summary.urgentSlaCount).toBe(1);

    const first = summary.anomalies[0];
    expect(first.orderId).toBe('SPX-RET-1');
    expect(first.codes).toContain('ND117_TAX_REFUNDABLE');
    expect(first.codes).toContain('RETURN_SHIPPING_LEAK');
    expect(first.codes).toContain('NEGATIVE_NET_PAYOUT');
    expect(first.codes).toContain('DISPUTE_SLA_URGENT');
    expect(first.slaHoursRemaining).toBe(16);

    const second = summary.anomalies[1];
    expect(second.codes).toEqual(['HIGH_TAKE_RATE']);
    expect(second.takeRatePct).toBe(33);
  });

  it('generates realistic 120 sample orders with actionable anomalies', () => {
    const sample = generateSampleOrders(120, '2026-11-29T08:00:00.000Z');
    const summary = new ProfitLeakageReconciler().analyze(sample, '2026-11-29T08:00:00.000Z');
    expect(summary.totalOrders).toBe(120);
    expect(summary.totalRecoverableLeakageVnd).toBeGreaterThan(500_000);
    expect(summary.skuBreakdowns).toHaveLength(4);
  });

  it('detects revenue sheet and multi-row Vietnamese header offset in seller exports', () => {
    const wb = XLSX.utils.book_new();
    const overviewSheet = XLSX.utils.aoa_to_sheet([['Báo cáo tổng hợp'], ['Kỳ: 11/2026']]);
    const incomeSheet = XLSX.utils.aoa_to_sheet([
      ['Shopee Seller Center Export'],
      ['Shop ID', '998877'],
      ['Từ ngày', '2026-11-01'],
      ['Đến ngày', '2026-11-28'],
      [],
      ['Mã đơn hàng', 'Trạng thái đơn', 'SKU', 'Tổng giá trị đơn (GMV)', 'Phí hoa hồng', 'Thuế khấu trừ NĐ117', 'Phí hoàn hàng'],
      ['SPX-MULTI-01', 'Đã hoàn tiền', 'SKU-Z', '800.000 ₫', '64.000', '12.000', '35.000'],
      ['', '', '', '', '', '', ''],
    ]);
    XLSX.utils.book_append_sheet(wb, overviewSheet, 'Tong quan');
    XLSX.utils.book_append_sheet(wb, incomeSheet, 'Doanh thu');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = new SettlementFileParser().parseArrayBuffer(buf);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].orderId).toBe('SPX-MULTI-01');
    expect(parsed[0].status).toBe('returned');
    expect(parsed[0].grossGmvVnd).toBe(800_000);
    expect(parsed[0].taxWithheldVnd).toBe(12_000);
    expect(parsed[0].returnShippingFeeVnd).toBe(35_000);
  });
});
