import type { SkuBreakdown } from '../contracts/audit';
import { formatVnd } from './KpiCards';

interface SkuTableProps {
  readonly skus: readonly SkuBreakdown[];
}

export function SkuTable({ skus }: SkuTableProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <h2 className="text-lg font-bold text-white">Phân tích Lãi / Lỗ &amp; Tỷ lệ Phí theo SKU</h2>
      <p className="text-xs text-slate-400">Xác định nhanh mã hàng đang bị phí sàn và tỷ lệ hoàn ăn mòn biên lợi nhuận</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="py-2.5 pr-3">SKU</th>
              <th className="py-2.5 pr-3">Sản phẩm</th>
              <th className="py-2.5 pr-3 text-right">Đơn / Hoàn</th>
              <th className="py-2.5 pr-3 text-right">Doanh thu gộp</th>
              <th className="py-2.5 pr-3 text-right">Tổng phí sàn</th>
              <th className="py-2.5 pr-3 text-right">Tỷ lệ phí</th>
              <th className="py-2.5 text-right">Thực nhận ròng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-slate-200">
            {skus.map((item) => (
              <tr key={item.sku} className="hover:bg-slate-800/40">
                <td className="py-3 pr-3 font-mono text-xs font-semibold text-sky-300">{item.sku}</td>
                <td className="py-3 pr-3 text-xs text-slate-200">{item.productName}</td>
                <td className="py-3 pr-3 text-right text-xs">
                  {item.orderCount} / <span className="text-rose-300">{item.returnCount}</span>
                </td>
                <td className="py-3 pr-3 text-right text-xs">{formatVnd(item.grossGmvVnd)}</td>
                <td className="py-3 pr-3 text-right text-xs text-amber-300">{formatVnd(item.totalFeesVnd)}</td>
                <td className="py-3 pr-3 text-right text-xs font-semibold text-amber-200">{item.effectiveTakeRatePct}%</td>
                <td className="py-3 text-right text-xs font-semibold text-emerald-300">{formatVnd(item.netPayoutVnd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
