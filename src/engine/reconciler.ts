import type {
  AnomalyCode,
  AuditSummary,
  NormalizedOrder,
  OrderAnomaly,
  SkuBreakdown,
  SlaSeverity,
} from '../contracts/audit';

const ND117_RATE = 0.015;
const HIGH_TAKE_RATE_THRESHOLD = 0.25;
const SHOPEE_DISPUTE_WINDOW_HOURS = 48;
const TIKTOK_APPEAL_WINDOW_HOURS = 168;

interface MutableSku {
  sku: string;
  productName: string;
  orderCount: number;
  returnCount: number;
  grossGmvVnd: number;
  totalFeesVnd: number;
  netPayoutVnd: number;
}

export class ProfitLeakageReconciler {
  public analyze(orders: readonly NormalizedOrder[], nowIso?: string): AuditSummary {
    const nowMs = nowIso ? new Date(nowIso).getTime() : Date.now();
    const skuMap = new Map<string, MutableSku>();
    const anomalies: OrderAnomaly[] = [];

    let completedOrders = 0;
    let returnedOrCancelledOrders = 0;
    let totalGrossGmvVnd = 0;
    let totalPlatformFeesVnd = 0;
    let totalTaxWithheldVnd = 0;
    let totalTaxRecoverableVnd = 0;
    let totalReturnFeeLeakVnd = 0;
    let totalNetPayoutVnd = 0;
    let urgentSlaCount = 0;

    for (const order of orders) {
      const fees = this.orderFees(order);
      if (order.status === 'completed') {
        completedOrders += 1;
      } else {
        returnedOrCancelledOrders += 1;
      }

      totalGrossGmvVnd += order.grossGmvVnd;
      totalPlatformFeesVnd += fees;
      totalTaxWithheldVnd += order.taxWithheldVnd;
      totalNetPayoutVnd += order.netPayoutVnd;

      const anomaly = this.inspectOrder(order, fees, nowMs);
      if (anomaly) {
        anomalies.push(anomaly);
        totalTaxRecoverableVnd += anomaly.taxRecoverableVnd;
        totalReturnFeeLeakVnd += anomaly.returnFeeLeakVnd;
        if (anomaly.slaSeverity === 'urgent') {
          urgentSlaCount += 1;
        }
      }
      this.accumulateSku(skuMap, order, fees);
    }

    const totalRecoverableLeakageVnd = totalTaxRecoverableVnd + totalReturnFeeLeakVnd;
    const avgTakeRatePct = totalGrossGmvVnd > 0 ? round1((totalPlatformFeesVnd / totalGrossGmvVnd) * 100) : 0;

    return {
      totalOrders: orders.length,
      completedOrders,
      returnedOrCancelledOrders,
      totalGrossGmvVnd,
      totalPlatformFeesVnd,
      totalTaxWithheldVnd,
      totalTaxRecoverableVnd,
      totalReturnFeeLeakVnd,
      totalRecoverableLeakageVnd,
      totalNetPayoutVnd,
      avgTakeRatePct,
      urgentSlaCount,
      anomalies: anomalies.sort((a, b) => b.recoverableVnd - a.recoverableVnd),
      skuBreakdowns: this.finalizeSkus(skuMap),
    };
  }

  private orderFees(o: NormalizedOrder): number {
    return o.commissionFeeVnd + o.serviceFeeVnd + o.paymentFeeVnd + o.shippingFeeVnd + o.returnShippingFeeVnd;
  }

  private inspectOrder(o: NormalizedOrder, fees: number, nowMs: number): OrderAnomaly | null {
    const codes: AnomalyCode[] = [];
    const reasons: string[] = [];

    let taxRecoverable = 0;
    if (o.status !== 'completed') {
      const withheld = o.taxWithheldVnd > 0 ? o.taxWithheldVnd : Math.round(o.grossGmvVnd * ND117_RATE);
      if (o.taxWithheldVnd > 0) {
        taxRecoverable = withheld;
        codes.push('ND117_TAX_REFUNDABLE');
        reasons.push('Thuế NĐ 117 (1.5%) đã khấu trừ trên đơn hoàn/hủy — lập Mẫu 03/CNKD-TMĐT');
      }
    }

    const returnLeak = o.status === 'returned' ? o.returnShippingFeeVnd : 0;
    if (returnLeak > 0) {
      codes.push('RETURN_SHIPPING_LEAK');
      reasons.push(`Thất thoát phí vận chuyển hoàn hàng (${formatPlain(returnLeak)}đ)`);
    }

    if (o.netPayoutVnd < 0) {
      codes.push('NEGATIVE_NET_PAYOUT');
      reasons.push(`Đơn âm tiền thực nhận (${formatPlain(o.netPayoutVnd)}đ)`);
    }

    const takeRatePct = o.grossGmvVnd > 0 ? round1((fees / o.grossGmvVnd) * 100) : 0;
    if (o.status === 'completed' && o.grossGmvVnd > 0 && fees / o.grossGmvVnd >= HIGH_TAKE_RATE_THRESHOLD) {
      codes.push('HIGH_TAKE_RATE');
      reasons.push(`Tổng phí sàn ${takeRatePct}% vượt ngưỡng 25%`);
    }

    const { hoursLeft, severity } = this.computeSla(o, nowMs);
    if (severity === 'urgent') {
      codes.push('DISPUTE_SLA_URGENT');
      reasons.push(`Còn ${hoursLeft}h để gửi video khiếu nại lên sàn`);
    }

    if (codes.length === 0) {
      return null;
    }

    return {
      orderId: o.orderId,
      platform: o.platform,
      sku: o.sku,
      status: o.status,
      codes,
      recoverableVnd: taxRecoverable + returnLeak,
      taxRecoverableVnd: taxRecoverable,
      returnFeeLeakVnd: returnLeak,
      takeRatePct,
      slaHoursRemaining: hoursLeft,
      slaSeverity: severity,
      reasonSummary: reasons.join(' · '),
    };
  }

  private computeSla(o: NormalizedOrder, nowMs: number): { hoursLeft: number | null; severity: SlaSeverity } {
    if (o.status !== 'returned') {
      return { hoursLeft: null, severity: 'ok' };
    }
    const eventMs = new Date(o.deliveredOrReturnDateIso).getTime();
    if (Number.isNaN(eventMs)) {
      return { hoursLeft: null, severity: 'ok' };
    }
    const maxHours = o.platform === 'tiktok_shop' ? TIKTOK_APPEAL_WINDOW_HOURS : SHOPEE_DISPUTE_WINDOW_HOURS;
    const elapsedHours = (nowMs - eventMs) / 3_600_000;
    const left = Math.round(maxHours - elapsedHours);
    if (left <= 0) {
      return { hoursLeft: 0, severity: 'expired' };
    }
    if (left <= 36) {
      return { hoursLeft: left, severity: 'urgent' };
    }
    return { hoursLeft: left, severity: 'ok' };
  }

  private accumulateSku(map: Map<string, MutableSku>, o: NormalizedOrder, fees: number): void {
    const existing = map.get(o.sku) ?? {
      sku: o.sku,
      productName: o.productName,
      orderCount: 0,
      returnCount: 0,
      grossGmvVnd: 0,
      totalFeesVnd: 0,
      netPayoutVnd: 0,
    };
    existing.orderCount += 1;
    if (o.status !== 'completed') {
      existing.returnCount += 1;
    }
    existing.grossGmvVnd += o.grossGmvVnd;
    existing.totalFeesVnd += fees;
    existing.netPayoutVnd += o.netPayoutVnd;
    map.set(o.sku, existing);
  }

  private finalizeSkus(map: Map<string, MutableSku>): SkuBreakdown[] {
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        effectiveTakeRatePct: item.grossGmvVnd > 0 ? round1((item.totalFeesVnd / item.grossGmvVnd) * 100) : 0,
      }))
      .sort((a, b) => b.totalFeesVnd - a.totalFeesVnd);
  }
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatPlain(val: number): string {
  return Math.round(val).toLocaleString('vi-VN');
}
