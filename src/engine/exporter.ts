import * as XLSX from 'xlsx';
import type { AuditSummary } from '../contracts/audit';

export class ExcelReportExporter {
  public downloadAuditWorkbook(summary: AuditSummary, filename = 'ShopGuard_VN_KiemToan_ND117.xlsx'): void {
    const wb = XLSX.utils.book_new();

    const overviewRows = [
      { Chi_Tieu: 'Tổng số đơn kiểm toán', Gia_Tri: summary.totalOrders },
      { Chi_Tieu: 'Đơn hoàn thành', Gia_Tri: summary.completedOrders },
      { Chi_Tieu: 'Đơn hoàn / hủy', Gia_Tri: summary.returnedOrCancelledOrders },
      { Chi_Tieu: 'Tổng doanh thu gộp (GMV)', Gia_Tri: summary.totalGrossGmvVnd },
      { Chi_Tieu: 'Tổng phí sàn đã trừ', Gia_Tri: summary.totalPlatformFeesVnd },
      { Chi_Tieu: 'Tỷ lệ phí sàn trung bình (%)', Gia_Tri: summary.avgTakeRatePct },
      { Chi_Tieu: 'Thuế NĐ 117 đã khấu trừ (1.5%)', Gia_Tri: summary.totalTaxWithheldVnd },
      { Chi_Tieu: 'Thuế NĐ 117 hoàn/khấu trừ lại (Mẫu 03/CNKD-TMĐT)', Gia_Tri: summary.totalTaxRecoverableVnd },
      { Chi_Tieu: 'Thất thoát phí vận chuyển hoàn hàng', Gia_Tri: summary.totalReturnFeeLeakVnd },
      { Chi_Tieu: 'Tổng tiền có thể thu hồi / khiếu nại', Gia_Tri: summary.totalRecoverableLeakageVnd },
      { Chi_Tieu: 'Tổng thực nhận ròng về ví', Gia_Tri: summary.totalNetPayoutVnd },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overviewRows), 'Tong_Quan_ND117');

    const anomalyRows = summary.anomalies.map((a) => ({
      Ma_Don: a.orderId,
      San: a.platform === 'shopee' ? 'Shopee' : 'TikTok Shop',
      SKU: a.sku,
      Trang_Thai: a.status,
      Tien_Thu_Hoi_Du_Kien: a.recoverableVnd,
      Thue_ND117_Hoan: a.taxRecoverableVnd,
      Phi_Hoan_Hang: a.returnFeeLeakVnd,
      Ty_Le_Phi_San_Pct: a.takeRatePct,
      Han_Khieu_Nai_Gio: a.slaHoursRemaining ?? '',
      Chi_Tiet: a.reasonSummary,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(anomalyRows), 'Don_Bat_Thuong_Khieu_Nai');

    const skuRows = summary.skuBreakdowns.map((s) => ({
      SKU: s.sku,
      San_Pham: s.productName,
      So_Don: s.orderCount,
      So_Don_Hoan_Huy: s.returnCount,
      GMV_Gop: s.grossGmvVnd,
      Tong_Phi_San: s.totalFeesVnd,
      Thuc_Nhan_Rong: s.netPayoutVnd,
      Ty_Le_Phi_Pct: s.effectiveTakeRatePct,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(skuRows), 'Lai_Lo_Theo_SKU');

    XLSX.writeFile(wb, filename);
  }
}
