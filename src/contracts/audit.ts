export type PlatformType = 'shopee' | 'tiktok_shop';

export type OrderStatus = 'completed' | 'returned' | 'cancelled';

export type AnomalyCode =
  | 'ND117_TAX_REFUNDABLE'
  | 'RETURN_SHIPPING_LEAK'
  | 'NEGATIVE_NET_PAYOUT'
  | 'HIGH_TAKE_RATE'
  | 'DISPUTE_SLA_URGENT';

export type SlaSeverity = 'ok' | 'urgent' | 'expired';

export interface NormalizedOrder {
  readonly orderId: string;
  readonly platform: PlatformType;
  readonly sku: string;
  readonly productName: string;
  readonly status: OrderStatus;
  readonly orderDateIso: string;
  readonly deliveredOrReturnDateIso: string;
  readonly grossGmvVnd: number;
  readonly commissionFeeVnd: number;
  readonly serviceFeeVnd: number;
  readonly paymentFeeVnd: number;
  readonly shippingFeeVnd: number;
  readonly returnShippingFeeVnd: number;
  readonly taxWithheldVnd: number;
  readonly netPayoutVnd: number;
  readonly hasUnboxingVideo: boolean;
}

export interface OrderAnomaly {
  readonly orderId: string;
  readonly platform: PlatformType;
  readonly sku: string;
  readonly status: OrderStatus;
  readonly codes: readonly AnomalyCode[];
  readonly recoverableVnd: number;
  readonly taxRecoverableVnd: number;
  readonly returnFeeLeakVnd: number;
  readonly takeRatePct: number;
  readonly slaHoursRemaining: number | null;
  readonly slaSeverity: SlaSeverity;
  readonly reasonSummary: string;
}

export interface SkuBreakdown {
  readonly sku: string;
  readonly productName: string;
  readonly orderCount: number;
  readonly returnCount: number;
  readonly grossGmvVnd: number;
  readonly totalFeesVnd: number;
  readonly netPayoutVnd: number;
  readonly effectiveTakeRatePct: number;
}

export interface AuditSummary {
  readonly totalOrders: number;
  readonly completedOrders: number;
  readonly returnedOrCancelledOrders: number;
  readonly totalGrossGmvVnd: number;
  readonly totalPlatformFeesVnd: number;
  readonly totalTaxWithheldVnd: number;
  readonly totalTaxRecoverableVnd: number;
  readonly totalReturnFeeLeakVnd: number;
  readonly totalRecoverableLeakageVnd: number;
  readonly totalNetPayoutVnd: number;
  readonly avgTakeRatePct: number;
  readonly urgentSlaCount: number;
  readonly anomalies: readonly OrderAnomaly[];
  readonly skuBreakdowns: readonly SkuBreakdown[];
}
