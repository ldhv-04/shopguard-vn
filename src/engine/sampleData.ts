import type { NormalizedOrder, OrderStatus, PlatformType } from '../contracts/audit';

const SAMPLE_SKUS = [
  { sku: 'AO-POLO-01', name: 'Áo Polo Nam Cotton Lạnh', price: 249_000 },
  { sku: 'TAI-NGHE-TWS', name: 'Tai Nghe Bluetooth Pro', price: 389_000 },
  { sku: 'KEM-CHONG-NANG', name: 'Kem Chống Nắng Kiềm Dầu 50ml', price: 315_000 },
  { sku: 'NOI-CHIEN-5L', name: 'Nồi Chiên Không Dầu 5L (Cồng Kềnh)', price: 1_190_000 },
];

export function generateSampleOrders(count = 120, nowIso?: string): NormalizedOrder[] {
  const baseMs = nowIso ? new Date(nowIso).getTime() : Date.now();
  const orders: NormalizedOrder[] = [];

  for (let i = 0; i < count; i += 1) {
    const skuSpec = SAMPLE_SKUS[i % SAMPLE_SKUS.length];
    const platform: PlatformType = i % 2 === 0 ? 'shopee' : 'tiktok_shop';
    const isReturned = i % 9 === 0;
    const isCancelled = !isReturned && i % 15 === 0;
    const status: OrderStatus = isReturned ? 'returned' : isCancelled ? 'cancelled' : 'completed';

    const hoursAgo = isReturned ? 18 + (i % 5) * 8 : 72 + (i % 120);
    const eventIso = new Date(baseMs - hoursAgo * 3_600_000).toISOString();
    const orderIso = new Date(baseMs - (hoursAgo + 48) * 3_600_000).toISOString();

    const gmv = skuSpec.price;
    const highFeeSku = skuSpec.sku === 'NOI-CHIEN-5L' || i % 7 === 0;
    const comm = Math.round(gmv * (highFeeSku ? 0.14 : 0.11));
    const svc = Math.round(gmv * (highFeeSku ? 0.08 : 0.055));
    const pay = Math.round(gmv * 0.05);
    const ship = status === 'completed' ? 0 : Math.round(gmv * 0.02);
    const retShip = status === 'returned' ? (skuSpec.sku === 'NOI-CHIEN-5L' ? 68_000 : 32_000) : 0;
    const taxWithheld = status === 'cancelled' && i % 2 === 0 ? 0 : Math.round(gmv * 0.015);

    const net =
      status === 'completed'
        ? gmv - comm - svc - pay - taxWithheld
        : -(retShip + ship + taxWithheld);

    orders.push({
      orderId: `${platform === 'shopee' ? 'SPX' : 'TTS'}${261100 + i}`,
      platform,
      sku: skuSpec.sku,
      productName: skuSpec.name,
      status,
      orderDateIso: orderIso,
      deliveredOrReturnDateIso: eventIso,
      grossGmvVnd: gmv,
      commissionFeeVnd: comm,
      serviceFeeVnd: svc,
      paymentFeeVnd: pay,
      shippingFeeVnd: ship,
      returnShippingFeeVnd: retShip,
      taxWithheldVnd: taxWithheld,
      netPayoutVnd: net,
      hasUnboxingVideo: i % 3 === 0,
    });
  }
  return orders;
}
