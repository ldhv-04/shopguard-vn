import { useEffect, useState } from 'react';
import { Check, Copy, Mail, X } from 'lucide-react';
import type { AuditSummary } from '../contracts/audit';

export type AuditPlanType = 'audit_99k' | 'pro_299k';
type PlatformChoice = 'Shopee' | 'TikTok Shop' | 'Cả hai';

interface OrderAuditModalProps {
  isOpen: boolean;
  initialPlan: AuditPlanType;
  summary: AuditSummary;
  onClose: () => void;
}

function formatVnd(val: number): string {
  return `${Math.round(val).toLocaleString('vi-VN')} ₫`;
}

function buildBrief(
  planLabel: string, shopName: string, platform: PlatformChoice,
  monthlyOrders: string, contactInfo: string, summary: AuditSummary,
): string {
  return [
    `[ShopGuard VN] Yêu cầu ${planLabel}`,
    `- Tên shop: ${shopName.trim() || '(Chưa nhập)'} · Sàn: ${platform} (${monthlyOrders})`,
    `- Zalo / SĐT / Email nhận file: ${contactInfo.trim() || '(Chưa nhập)'}`,
    `- Đã quét cục bộ: ${summary.totalOrders} đơn · Thất thoát: ${formatVnd(summary.totalRecoverableLeakageVnd)} (Thuế NĐ117: ${formatVnd(summary.totalTaxRecoverableVnd)})`,
  ].join('\n');
}

export function OrderAuditModal({ isOpen, initialPlan, summary, onClose }: OrderAuditModalProps) {
  const [plan, setPlan] = useState<AuditPlanType>(initialPlan);
  const [shopName, setShopName] = useState('');
  const [platform, setPlatform] = useState<PlatformChoice>('Cả hai');
  const [monthlyOrders, setMonthlyOrders] = useState('500 - 1.500 đơn/tháng');
  const [contactInfo, setContactInfo] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => { setPlan(initialPlan); setCopied(false); }, [initialPlan, isOpen]);
  if (!isOpen) return null;

  const planLabel = plan === 'audit_99k' ? 'Kiểm Toán 1 Kỳ (99.000 ₫)' : 'Gói ShopGuard Pro (299.000 ₫/tháng)';
  const amountVnd = plan === 'audit_99k' ? 99000 : 299000;
  const vietQrBank = String(import.meta.env.VITE_VIETQR_BANK ?? '').trim();
  const vietQrAcc = String(import.meta.env.VITE_VIETQR_ACCOUNT ?? '').trim();
  const contactEmail = String(import.meta.env.VITE_CONTACT_EMAIL ?? '').trim();
  const orderBrief = buildBrief(planLabel, shopName, platform, monthlyOrders, contactInfo, summary);
  const mailHref = `mailto:${encodeURIComponent(contactEmail)}?subject=${encodeURIComponent(`[ShopGuard VN] ${planLabel}`)}&body=${encodeURIComponent(orderBrief)}`;
  const vietQrUrl = vietQrBank && vietQrAcc
    ? `https://img.vietqr.io/image/${encodeURIComponent(vietQrBank)}-${encodeURIComponent(vietQrAcc)}-compact2.png?amount=${amountVnd}&addInfo=${encodeURIComponent(`SHOPGUARD ${shopName.trim() || 'ORDER'}`)}`
    : '';

  async function handleCopyBrief() {
    try { await navigator.clipboard.writeText(orderBrief); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { setCopied(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">Đăng Ký Kiểm Toán &amp; Nhận File Đối Soát</h3>
            <p className="mt-0.5 text-xs text-slate-400">Không cần đăng nhập · Giữ nguyên file doanh thu tại máy bạn</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {(['audit_99k', 'pro_299k'] as const).map((k) => (
            <button
              key={k} type="button" onClick={() => setPlan(k)}
              className={`rounded-xl border px-3 py-2 text-left text-xs ${plan === k ? 'border-sky-400 bg-sky-950/30 text-sky-200' : 'border-slate-700 bg-slate-950 text-slate-300'}`}
            >
              <div className="font-bold">{k === 'audit_99k' ? 'Kiểm Toán 1 Kỳ' : 'ShopGuard Pro'}</div>
              <div className="mt-0.5 text-sm font-extrabold text-white">{k === 'audit_99k' ? '99.000 ₫' : '299.000 ₫/tháng'}</div>
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs text-slate-300">Tên shop
            <input value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="VD: Minh Anh Store"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400" />
          </label>
          <label className="text-xs text-slate-300">Sàn đang bán
            <select value={platform} onChange={(e) => setPlatform(e.target.value as PlatformChoice)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400">
              <option value="Cả hai">Cả hai (Shopee &amp; TikTok)</option>
              <option value="Shopee">Shopee</option>
              <option value="TikTok Shop">TikTok Shop</option>
            </select>
          </label>
          <label className="text-xs text-slate-300">Số đơn / tháng
            <input value={monthlyOrders} onChange={(e) => setMonthlyOrders(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400" />
          </label>
          <label className="text-xs text-slate-300">Zalo / SĐT / Email nhận file
            <input value={contactInfo} onChange={(e) => setContactInfo(e.target.value)} placeholder="09xx... hoặc email"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400" />
          </label>
        </div>

        <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">{orderBrief}</pre>
        {vietQrUrl ? (
          <div className="mt-3 flex flex-col items-center rounded-xl border border-emerald-500/30 bg-slate-950 p-3">
            <img src={vietQrUrl} alt="VietQR ShopGuard VN" className="h-40 w-40 rounded-lg bg-white p-1" />
            <p className="mt-1 text-xs text-emerald-300">Quét mã VietQR để kích hoạt {planLabel}</p>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={handleCopyBrief} className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Đã copy tóm tắt đơn!' : 'Copy gửi Zalo / FB DM'}
          </button>
          <a href={mailHref} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500">
            <Mail className="h-4 w-4" /> Gửi qua Email
          </a>
        </div>
      </div>
    </div>
  );
}
