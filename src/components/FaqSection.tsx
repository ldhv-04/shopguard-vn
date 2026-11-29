const FAQ_ITEMS = [
  {
    q: 'Thuế 1.5% Nghị định 117/2025/NĐ-CP trên đơn hoàn/hủy được tính thế nào?',
    a: 'Từ 01/07/2025, sàn khấu trừ 1.5% (1% GTGT + 0.5% TNCN) trên doanh thu giao dịch. ShopGuard VN lọc riêng các đơn đã hoàn/hủy nhưng vẫn bị ghi nhận khấu trừ thuế để bạn tổng hợp vào bảng kê Mẫu 03/CNKD-TMĐT.',
  },
  {
    q: 'Hạn khiếu nại 48h (Shopee) và 7 ngày (TikTok Shop) hoạt động ra sao?',
    a: 'Đơn hoàn bị trừ phí ship hoàn ẩn hoặc giao thất bại quá SLA thường bị từ chối bồi hoàn nếu nộp muộn. Bảng cảnh báo tự đếm ngược giờ còn lại và đánh dấu đơn đã có hay thiếu video đóng gói/mở hộp.',
  },
  {
    q: 'Dữ liệu Excel doanh thu của shop có bị tải lên máy chủ không?',
    a: 'Không. Toàn bộ SheetJS parser, bộ tính đối soát và xuất Excel 3 sheet chạy 100% cục bộ trong trình duyệt của bạn, không gửi tệp hay mật khẩu Seller Center ra ngoài.',
  },
  {
    q: 'File Excel từ Seller Center có nhiều sheet và dòng tiêu đề ở dòng 6–10 có đọc được không?',
    a: 'Có. Parser tự động ưu tiên sheet doanh thu/income/settlement và quét 15 dòng đầu để định vị đúng dòng tiêu đề thực tế.',
  },
] as const;

export function FaqSection() {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
      <h2 className="text-lg font-bold text-white">Câu Hỏi Thường Gặp Về Đối Soát Nghị Định 117 &amp; Phí Sàn</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {FAQ_ITEMS.map((item) => (
          <article key={item.q} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <h3 className="text-sm font-semibold text-emerald-300">{item.q}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">{item.a}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
