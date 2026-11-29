import type { AuditSummary } from '../contracts/audit';

interface KpiCardsProps {
  readonly summary: AuditSummary;
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} ₫`;
}

export function KpiCards({ summary }: KpiCardsProps) {
  const cards = [
    {
      label: 'Tiền Có Thể Thu Hồi / Khiếu Nại',
      value: formatVnd(summary.totalRecoverableLeakageVnd),
      sub: `Thuế NĐ117 hoàn: ${formatVnd(summary.totalTaxRecoverableVnd)} · Phí hoàn: ${formatVnd(summary.totalReturnFeeLeakVnd)}`,
      tone: 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300',
    },
    {
      label: 'Tổng Phí Sàn Đã Trừ',
      value: formatVnd(summary.totalPlatformFeesVnd),
      sub: `Chiếm ${summary.avgTakeRatePct}% trên GMV ${formatVnd(summary.totalGrossGmvVnd)}`,
      tone: 'border-amber-500/40 bg-amber-950/25 text-amber-300',
    },
    {
      label: 'Thuế Nghị Định 117 Đã Khấu Trừ',
      value: formatVnd(summary.totalTaxWithheldVnd),
      sub: `1.5% doanh thu gộp · ${summary.returnedOrCancelledOrders} đơn hoàn/hủy cần đối soát`,
      tone: 'border-sky-500/40 bg-sky-950/25 text-sky-300',
    },
    {
      label: 'Cảnh Báo Hạn Khiếu Nại (SLA)',
      value: `${summary.urgentSlaCount} đơn gấp`,
      sub: `Tổng ${summary.anomalies.length}/${summary.totalOrders} đơn có bất thường tài chính`,
      tone: 'border-rose-500/40 bg-rose-950/25 text-rose-300',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className={`rounded-2xl border p-5 ${card.tone}`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{card.label}</p>
          <p className="mt-2 text-2xl font-bold text-white">{card.value}</p>
          <p className="mt-1.5 text-xs text-slate-300">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}
