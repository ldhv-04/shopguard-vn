import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import type { NormalizedOrder } from './contracts/audit';
import { ExcelReportExporter } from './engine/exporter';
import { SettlementFileParser } from './engine/parser';
import { ProfitLeakageReconciler } from './engine/reconciler';
import { generateSampleOrders } from './engine/sampleData';
import { AnomalyTable } from './components/AnomalyTable';
import { FaqSection } from './components/FaqSection';
import { KpiCards } from './components/KpiCards';
import { OrderAuditModal, type AuditPlanType } from './components/OrderAuditModal';
import { SkuTable } from './components/SkuTable';

export function App() {
  const [orders, setOrders] = useState<NormalizedOrder[]>(() => generateSampleOrders(120));
  const [sourceLabel, setSourceLabel] = useState<string>('Dữ liệu mẫu 120 đơn Shopee & TikTok Shop');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [modalPlan, setModalPlan] = useState<AuditPlanType | null>(null);

  const summary = useMemo(() => new ProfitLeakageReconciler().analyze(orders), [orders]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setErrorMsg('');
    try {
      const buf = await file.arrayBuffer();
      const parsed = new SettlementFileParser().parseArrayBuffer(buf);
      if (parsed.length === 0) {
        setErrorMsg('Không tìm thấy dòng đơn hàng hợp lệ. Kiểm tra lại file Excel/CSV xuất từ Seller Center.');
        return;
      }
      setOrders(parsed);
      setSourceLabel(`${file.name} (${parsed.length} đơn)`);
    } catch {
      setErrorMsg('Không đọc được tệp này. Vui lòng chọn file .xlsx hoặc .csv hợp lệ.');
    }
  }

  function handleExportExcel() {
    new ExcelReportExporter().downloadAuditWorkbook(summary);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">ShopGuard VN</h1>
              <p className="text-xs text-slate-400">Kiểm toán Phí Sàn, Hoàn Hàng &amp; Thuế Nghị Định 117 (Shopee · TikTok Shop)</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-1 text-xs font-medium text-emerald-300">
              100% xử lý trên trình duyệt · Không tải file lên server
            </span>
            <button
              type="button"
              onClick={() => setModalPlan('pro_299k')}
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              Đặt Gói Pro 299k/tháng
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-7">
        <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold text-white">
                Phát hiện thất thoát phí sàn &amp; thuế Nghị định 117 trong 3 giây
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Thả file Excel/CSV đối soát từ Shopee Seller Center hoặc TikTok Shop để tự động tách thuế khấu trừ 1.5% trên đơn hoàn/hủy (Mẫu 03/CNKD-TMĐT), lọc phí ship hoàn ẩn và đếm ngược hạn khiếu nại 48h / 7 ngày.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400">
                <Upload className="h-4 w-4" />
                Tải file Excel / CSV
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  setOrders(generateSampleOrders(120));
                  setSourceLabel('Dữ liệu mẫu 120 đơn Shopee & TikTok Shop');
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Dữ liệu mẫu 120 đơn
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-950/40 px-4 py-2.5 text-sm font-semibold text-sky-200 hover:bg-sky-900/50"
              >
                <Download className="h-4 w-4" />
                Xuất Excel Đối Soát
              </button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" /> Nguồn hiện tại: {sourceLabel}
            </span>
            {errorMsg ? <span className="font-semibold text-rose-400">{errorMsg}</span> : null}
          </div>
        </section>

        <KpiCards summary={summary} />
        <AnomalyTable anomalies={summary.anomalies} />
        <SkuTable skus={summary.skuBreakdowns} />

        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Gói Kiểm Toán Chuyên Sâu (1 lần)</p>
            <p className="mt-1 text-2xl font-extrabold text-white">99.000 ₫ <span className="text-xs font-normal text-slate-400">/ kỳ đối soát</span></p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
              <li>• Đối chiếu chéo file Settlement + Chứng từ khấu trừ thuế Nghị định 117</li>
              <li>• Xuất trọn bộ bảng kê hoàn thuế Mẫu 03/CNKD-TMĐT + danh sách đơn đòi SFR</li>
              <li>• Thanh toán VietQR · Bàn giao file trong 24 giờ</li>
            </ul>
            <button
              type="button"
              onClick={() => setModalPlan('audit_99k')}
              className="mt-4 inline-block rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Đặt kiểm toán 99k →
            </button>
          </div>
          <div className="rounded-xl border border-sky-500/40 bg-sky-950/20 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-300">Gói ShopGuard Pro (Hàng tháng)</p>
            <p className="mt-1 text-2xl font-extrabold text-white">299.000 ₫ <span className="text-xs font-normal text-slate-400">/ tháng (VietQR)</span></p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
              <li>• Không giới hạn số đơn &amp; nhiều shop Shopee + TikTok Shop</li>
              <li>• Cảnh báo Zalo/Telegram khi đơn hoàn sắp hết hạn SLA 48h / 7 ngày</li>
              <li>• Hỗ trợ template khiếu nại đính kèm video đóng gói AWB</li>
            </ul>
            <button
              type="button"
              onClick={() => setModalPlan('pro_299k')}
              className="mt-4 inline-block rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              Đăng ký kiểm toán ngay →
            </button>
          </div>
        </section>

        <FaqSection />
      </main>

      <OrderAuditModal
        isOpen={modalPlan !== null}
        initialPlan={modalPlan ?? 'audit_99k'}
        summary={summary}
        onClose={() => setModalPlan(null)}
      />
    </div>
  );
}
export default App;
