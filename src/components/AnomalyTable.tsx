import { useState } from 'react';
import type { AnomalyCode, OrderAnomaly } from '../contracts/audit';
import { formatVnd } from './KpiCards';

interface AnomalyTableProps {
  readonly anomalies: readonly OrderAnomaly[];
}

type FilterKey = 'ALL' | AnomalyCode;

const FILTER_LABELS: readonly { key: FilterKey; label: string }[] = [
  { key: 'ALL', label: 'Tất cả bất thường' },
  { key: 'ND117_TAX_REFUNDABLE', label: 'Thuế NĐ 117 hoàn' },
  { key: 'RETURN_SHIPPING_LEAK', label: 'Phí ship hoàn' },
  { key: 'DISPUTE_SLA_URGENT', label: 'Gấp hạn SLA' },
  { key: 'HIGH_TAKE_RATE', label: 'Phí sàn ≥25%' },
  { key: 'NEGATIVE_NET_PAYOUT', label: 'Đơn âm tiền' },
];

export function AnomalyTable({ anomalies }: AnomalyTableProps) {
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const filtered = filter === 'ALL' ? anomalies : anomalies.filter((a) => a.codes.includes(filter));
  const preview = filtered.slice(0, 25);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Danh sách đơn bất thường &amp; cần khiếu nại</h2>
          <p className="text-xs text-slate-400">Hiển thị {preview.length}/{filtered.length} đơn có dấu hiệu thất thoát hoặc quá ngưỡng phí</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTER_LABELS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                filter === item.key
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="py-2.5 pr-3">Mã đơn</th>
              <th className="py-2.5 pr-3">Sàn</th>
              <th className="py-2.5 pr-3">SKU</th>
              <th className="py-2.5 pr-3 text-right">Thu hồi dự kiến</th>
              <th className="py-2.5 pr-3 text-right">Phí sàn</th>
              <th className="py-2.5 pr-3">Hạn SLA</th>
              <th className="py-2.5">Phát hiện chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-slate-200">
            {preview.map((row) => (
              <tr key={row.orderId} className="hover:bg-slate-800/40">
                <td className="py-3 pr-3 font-mono text-xs font-semibold text-sky-300">{row.orderId}</td>
                <td className="py-3 pr-3 text-xs">{row.platform === 'shopee' ? 'Shopee' : 'TikTok Shop'}</td>
                <td className="py-3 pr-3 font-mono text-xs text-slate-300">{row.sku}</td>
                <td className="py-3 pr-3 text-right font-semibold text-emerald-400">{formatVnd(row.recoverableVnd)}</td>
                <td className="py-3 pr-3 text-right text-amber-300">{row.takeRatePct}%</td>
                <td className="py-3 pr-3 text-xs">
                  {row.slaHoursRemaining === null ? (
                    <span className="text-slate-500">—</span>
                  ) : row.slaSeverity === 'urgent' ? (
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 font-semibold text-rose-300">Còn {row.slaHoursRemaining}h</span>
                  ) : row.slaSeverity === 'expired' ? (
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-400">Hết hạn</span>
                  ) : (
                    <span className="text-emerald-300">Còn {row.slaHoursRemaining}h</span>
                  )}
                </td>
                <td className="py-3 text-xs text-slate-300">{row.reasonSummary}</td>
              </tr>
            ))}
            {preview.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                  Không có đơn hàng nào khớp bộ lọc hiện tại.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
