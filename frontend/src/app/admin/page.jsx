'use client';

/**
 * Tên file: frontend/src/app/admin/page.jsx
 * Phân hệ: Phân hệ Quản trị Admin
 * Route URL: /admin
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 11/14 — Admin: Tổng quan Thống kê Doanh thu
 * API Back-end sử dụng:
 *   - GET /api/admin/statistics?year=...: Tổng hợp KPI, doanh thu 12 tháng, tỷ lệ trạng thái đơn, Top 5 bán chạy, biến thể sắp hết hàng và đơn chờ duyệt mới nhất
 * Chức năng chính:
 *   - Chọn năm báo cáo (2024–2027) để cập nhật số liệu thống kê
 *   - Hiển thị 4 thẻ KPI tổng quan (Doanh thu, Đơn hàng, Khách hàng, Sản phẩm/Tồn kho)
 *   - Vẽ biểu đồ cột doanh thu 12 tháng, thanh tiến độ tỷ lệ trạng thái đơn hàng
 *   - Hiển thị bảng Top 5 sản phẩm bán chạy, cảnh báo biến thể SKU sắp hết (stock <= 5) và đơn hàng chờ xác nhận
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi, formatPrice, formatDateTime, ORDER_STATUS_INFO } from '@/services/api';

export default function AdminDashboardPage() {
  // === NHÓM STATE QUẢN LÝ DỮ LIỆU DASHBOARD ===
  // - `year`: Năm báo cáo đang chọn (mặc định là năm hiện tại theo đồng hồ máy tính)
  // - `stats`: Object chứa toàn bộ dữ liệu thống kê Back-end trả về (kpi, doanh thu 12 tháng, top SP, tồn kho thấp, đơn chờ duyệt)
  // - `loading`: Trạng thái đang gọi API để hiển thị dòng "Đang tải báo cáo thống kê..."
  const [year, setYear] = useState(new Date().getFullYear());
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // === GỌI API THỐNG KÊ TỔNG HỢP ===
  // useEffect chạy lần đầu khi mở trang `/admin` và tự chạy lại mỗi khi người dùng đổi `year` ở ô chọn năm.
  // Gọi 1 API duy nhất `GET /api/admin/statistics?year=...` để lấy trọn bộ số liệu cho cả Dashboard (tiết kiệm số lần gọi mạng).
  useEffect(() => {
    async function loadStats() {
      setLoading(true);
      try {
        const res = await fetchApi(`/api/admin/statistics?year=${year}`);
        setStats(res.data || null);
      } catch (err) {
        setStats(null);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, [year]);

  // Trạng thái đang tải dữ liệu từ Back-end
  if (loading) {
    return <div className="py-16 text-center text-outline">Đang tải báo cáo thống kê...</div>;
  }

  // Trạng thái lỗi hoặc không có dữ liệu trả về
  if (!stats) {
    return <div className="py-16 text-center text-error">Không thể tải dữ liệu thống kê.</div>;
  }

  // Giải nén (destructuring) các khối dữ liệu con từ `stats`, gán mảng rỗng mặc định để tránh lỗi `.map()` khi dữ liệu trống
  const {
    kpi,
    monthly_revenue = [],
    order_status_summary = [],
    top_products = [],
    low_stock_variants = [],
    recent_pending_orders = [],
  } = stats;

  // Tìm tháng có doanh thu cao nhất trong năm để làm mốc 100% chiều cao cho biểu đồ cột 12 tháng.
  // Dùng `Math.max(1, ...)` để tránh lỗi chia cho 0 khi cả năm chưa có doanh thu nào.
  const maxMonthlyRevenue = Math.max(1, ...monthly_revenue.map((m) => m.revenue || 0));

  return (
    <div className="space-y-8">
      {/* === PHẦN 1: HEADER DASHBOARD & BỘ CHỌN NĂM BÁO CÁO === */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-variant pb-4">
        <div>
          <span className="text-label-md uppercase tracking-widest text-secondary">
            Admin Overview
          </span>
          <h1 className="text-headline-md font-headline-md text-primary">
            Tổng Quan &amp; Thống Kê Doanh Thu
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-body-sm text-outline">Năm báo cáo:</span>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-lg border border-surface-variant bg-surface-container-lowest text-body-sm"
          >
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* === PHẦN 2: 4 THẺ CHỈ SỐ KPI TỔNG QUAN (DOANH THU - ĐƠN HÀNG - KHÁCH HÀNG - SẢN PHẨM/TỒN KHO) === */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Thẻ KPI 1: Tổng doanh thu cả năm đang chọn & doanh thu tháng hiện tại */}
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-1">
          <p className="text-label-sm uppercase text-outline">Doanh thu năm {year}</p>
          <p className="text-2xl font-bold text-primary">{formatPrice(kpi.total_year_revenue)}</p>
          <p className="text-body-sm text-secondary">
            Tháng này: {formatPrice(kpi.current_month_revenue)}
          </p>
        </div>

        {/* Thẻ KPI 2: Tổng số đơn hàng & số đơn đang chờ Admin xác nhận */}
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-1">
          <p className="text-label-sm uppercase text-outline">Tổng đơn hàng</p>
          <p className="text-2xl font-bold text-primary">{kpi.total_orders}</p>
          <p className="text-body-sm text-amber-700">
            Đang chờ duyệt: <strong>{kpi.pending_orders}</strong> đơn
          </p>
        </div>

        {/* Thẻ KPI 3: Tổng tài khoản khách hàng & lượng khách đăng ký mới trong 7 ngày gần nhất */}
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-1">
          <p className="text-label-sm uppercase text-outline">Khách hàng</p>
          <p className="text-2xl font-bold text-primary">{kpi.total_customers}</p>
          <p className="text-body-sm text-emerald-700">
            +{kpi.new_customers_week} khách mới trong 7 ngày
          </p>
        </div>

        {/* Thẻ KPI 4: Tổng số sản phẩm đang kinh doanh & số lượng SKU có tồn kho thấp (<= 5) */}
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-1">
          <p className="text-label-sm uppercase text-outline">Sản phẩm &amp; Tồn kho</p>
          <p className="text-2xl font-bold text-primary">{kpi.total_products} SP</p>
          <p className="text-body-sm text-error">
            Cảnh báo sắp hết: <strong>{kpi.low_stock_count}</strong> SKU
          </p>
        </div>
      </div>

      {/* === PHẦN 3: BIỂU ĐỒ CỘT DOANH THU 12 THÁNG & TỶ LỆ TRẠNG THÁI ĐƠN HÀNG === */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Cột trái (8/12): Biểu đồ cột doanh thu 12 tháng tự dựng bằng CSS Flexbox (không cần thư viện chart nặng) */}
        <div className="xl:col-span-8 bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-5">
          <h2 className="text-title-lg text-primary">Biểu Đồ Doanh Thu 12 Tháng ({year})</h2>
          <div className="grid grid-cols-12 gap-2 items-end h-56 pt-6">
            {monthly_revenue.map((m) => {
              // Tính % chiều cao cột so với tháng cao nhất; tháng có doanh thu > 0 tối thiểu 8% để dễ nhìn & di chuột xem tooltip
              const percent = Math.round(((m.revenue || 0) / maxMonthlyRevenue) * 100);
              return (
                <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div
                    title={`Tháng ${m.month}: ${formatPrice(m.revenue)} (${m.order_count} đơn)`}
                    className="w-full max-w-[32px] bg-primary hover:bg-secondary rounded-t transition-all"
                    style={{ height: `${Math.max(percent, m.revenue > 0 ? 8 : 2)}%` }}
                  />
                  <span className="text-[11px] text-outline">T{m.month}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cột phải (4/12): Thanh tiến độ (progress bar) thể hiện tỷ lệ % của từng trạng thái đơn hàng */}
        <div className="xl:col-span-4 bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
          <h2 className="text-title-lg text-primary">Tỷ Lệ Trạng Thái Đơn</h2>
          <div className="space-y-3">
            {order_status_summary.map((item) => {
              const info = ORDER_STATUS_INFO[item.status] || { label: item.status };
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex justify-between text-body-sm">
                    <span className="text-on-surface">{info.label}</span>
                    <span className="font-semibold text-primary">
                      {item.count} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full bg-secondary rounded-full"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* === PHẦN 4: TOP 5 SẢN PHẨM BÁN CHẠY & BẢNG CẢNH BÁO SKU TỒN KHO THẤP (<= 5) === */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Bảng trái: Top 5 sản phẩm có số lượng đã bán (sold_count) cao nhất kèm tổng tồn kho hiện tại */}
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
          <h2 className="text-title-lg text-primary">Top 5 Sản Phẩm Bán Chạy</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="border-b border-surface-variant text-outline">
                <tr>
                  <th className="py-2 pr-3">Sản phẩm</th>
                  <th className="py-2 px-2 text-right">Đã bán</th>
                  <th className="py-2 pl-2 text-right">Tồn kho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant">
                {top_products.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 pr-3 font-medium text-primary">{p.name}</td>
                    <td className="py-2.5 px-2 text-right font-semibold">{p.sold_count}</td>
                    <td className="py-2.5 pl-2 text-right">{p.total_stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bảng phải: Cảnh báo các biến thể SKU sắp hết hàng (stock <= 5), hiển thị tối đa 6 dòng + link nhanh sang trang Nhập kho */}
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-title-lg text-primary">Cảnh Báo Biến Thể Sắp Hết (≤ 5)</h2>
            <Link href="/admin/products" className="text-body-sm text-secondary hover:underline">
              Nhập kho →
            </Link>
          </div>
          {low_stock_variants.length === 0 ? (
            <p className="text-body-sm text-outline">Tồn kho tất cả SKU đang ở mức an toàn.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="border-b border-surface-variant text-outline">
                  <tr>
                    <th className="py-2 pr-2">SKU</th>
                    <th className="py-2 px-2">Sản phẩm</th>
                    <th className="py-2 pl-2 text-right">Còn lại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant">
                  {low_stock_variants.slice(0, 6).map((v) => (
                    <tr key={v._id}>
                      <td className="py-2 pr-2 font-mono text-xs">{v.sku}</td>
                      <td className="py-2 px-2">
                        {v.product_id && v.product_id.name} ({v.color}/{v.size})
                      </td>
                      <td className="py-2 pl-2 text-right font-bold text-error">{v.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* === PHẦN 5: BẢNG ĐƠN HÀNG CHỜ XÁC NHẬN MỚI NHẤT (TRẠNG THÁI PENDING) === */}
      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-title-lg text-primary">Đơn Hàng Chờ Xác Nhận Mới Nhất</h2>
          <Link href="/admin/orders" className="text-body-sm text-secondary hover:underline">
            Quản lý tất cả đơn →
          </Link>
        </div>
        {recent_pending_orders.length === 0 ? (
          <p className="text-body-sm text-outline">Hiện không có đơn hàng nào đang chờ duyệt.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="border-b border-surface-variant text-outline">
                <tr>
                  <th className="py-2 pr-3">Mã đơn</th>
                  <th className="py-2 px-3">Khách hàng</th>
                  <th className="py-2 px-3">Ngày đặt</th>
                  <th className="py-2 px-3">Thanh toán</th>
                  <th className="py-2 pl-3 text-right">Tổng tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant">
                {recent_pending_orders.map((o) => (
                  <tr key={o._id}>
                    <td className="py-2.5 pr-3 font-semibold text-primary">{o.order_code}</td>
                    <td className="py-2.5 px-3">{o.receiver_name}</td>
                    <td className="py-2.5 px-3 text-outline">{formatDateTime(o.created_at)}</td>
                    <td className="py-2.5 px-3">
                      {o.payment ? o.payment.payment_method : 'COD'}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold">
                      {formatPrice(o.final_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
