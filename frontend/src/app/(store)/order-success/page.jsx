'use client';

/**
 * Tên file: frontend/src/app/(store)/order-success/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /order-success?id=[orderId]
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 08/14 — Đặt hàng Thành công & Quét mã VietQR
 * API Back-end sử dụng:
 *   - GET /api/orders/:id: Lấy thông tin đơn hàng vừa tạo (Order, Order_Details, Payment và dữ liệu VietQR nếu thanh toán BANK_QR)
 * Chức năng chính:
 *   - Xác nhận đặt hàng thành công kèm mã đơn hàng, trạng thái đơn và trạng thái thanh toán
 *   - Hiển thị mã QR thanh toán VietQR tự điền số tiền & nội dung chuyển khoản khi chọn BANK_QR và đơn chưa thanh toán/chưa hủy
 *   - Hiển thị chi tiết sản phẩm đã đặt, địa chỉ nhận hàng và liên kết theo dõi đơn tại /profile
 */

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  fetchApi,
  formatPrice,
  formatDateTime,
  ORDER_STATUS_INFO,
  PAYMENT_STATUS_INFO,
} from '@/services/api';

// Tách riêng `OrderSuccessContent` để bọc trong `<Suspense>` ở cuối file (bắt buộc khi gọi `useSearchParams` trong Next.js)
function OrderSuccessContent() {
  const searchParams = useSearchParams();
  // Đọc tham số `?id=...` từ query string trên URL (do trang /checkout hoặc trang /profile truyền sang)
  const orderId = searchParams.get('id');

  // State dữ liệu chi tiết đơn hàng trả về từ Back-end, trạng thái tải và thông báo lỗi
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  // useEffect: Chạy khi có `orderId` -> gọi `GET /api/orders/:id` lấy thông tin đơn hàng, danh sách sản phẩm,
  // trạng thái thanh toán (`payment`) và dữ liệu mã chuyển khoản (`vietqr`) từ Back-end.
  useEffect(() => {
    async function loadOrder() {
      if (!orderId) {
        setError('Không tìm thấy mã đơn hàng');
        setLoading(false);
        return;
      }
      try {
        const res = await fetchApi(`/api/orders/${orderId}`);
        setData(res.data);
      } catch (err) {
        setError(err.message || 'Không thể tải thông tin đơn hàng');
      } finally {
        setLoading(false);
      }
    }
    loadOrder();
  }, [orderId]);

  if (loading) {
    return <div className="py-16 text-center text-outline">Đang tải thông tin đơn hàng...</div>;
  }

  if (error || !data || !data.order) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-headline-md font-headline-md text-primary">
          {error || 'Không tìm thấy đơn hàng'}
        </h1>
        <Link
          href="/profile"
          className="inline-block px-6 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase"
        >
          Xem đơn hàng của tôi
        </Link>
      </div>
    );
  }

  const { order, items = [], payment, vietqr } = data;
  const statusInfo = ORDER_STATUS_INFO[order.order_status] || {
    label: order.order_status,
    className: 'bg-surface-container',
  };
  const paymentStatusInfo =
    (payment && PAYMENT_STATUS_INFO[payment.status]) || null;
  // Điều kiện `shouldShowQr` quyết định có hiển thị khung ảnh mã VietQR hay không (cần thỏa đủ 4 điều kiện):
  // 1) Back-end có trả về đối tượng `vietqr` (gồm `qr_url`, `bank_id`, `account_no`, `amount`, `content`, `is_demo`)
  // 2) Phương thức thanh toán là `BANK_QR` (chuyển khoản, không phải COD)
  // 3) Đơn chưa được xác nhận thanh toán (`payment.status === 'unpaid'`)
  // 4) Đơn chưa bị hủy (`order.order_status !== 'cancelled'`)
  // Lưu ý: Nếu cấu hình ngân hàng thật trong `.env` thì `vietqr.qr_url` là ảnh QR VietQR thật (`is_demo = false`);
  //        còn ở môi trường học tập mặc định sẽ hiển thị ảnh SVG minh họa (`is_demo = true`).
  const shouldShowQr =
    Boolean(vietqr) &&
    payment &&
    payment.payment_method === 'BANK_QR' &&
    payment.status === 'unpaid' &&
    ['pending', 'confirmed'].includes(order.order_status);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* === HEADER XÁC NHẬN ĐẶT HÀNG THÀNH CÔNG === */}
      {/* Header Xác nhận */}
      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-8 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <span className="material-symbols-outlined text-[32px]">check_circle</span>
        </div>
        <h1 className="text-headline-md font-headline-md text-primary">Đặt Hàng Thành Công!</h1>
        <p className="text-body-md text-on-surface-variant">
          Cảm ơn quý khách đã mua sắm tại <strong>NMEN</strong>. Mã đơn hàng của bạn là{' '}
          <strong className="text-primary">{order.order_code}</strong>.
        </p>
        <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
          {paymentStatusInfo && (
            <span
              className={`inline-block px-3 py-1 rounded-full text-label-sm ${paymentStatusInfo.className}`}
            >
              {payment.payment_method} · {paymentStatusInfo.label}
            </span>
          )}
          <span className={`inline-block px-3 py-1 rounded-full text-label-sm ${statusInfo.className}`}>
            {statusInfo.label}
          </span>
        </div>
      </div>

      {/* === KHỐI MÃ THANH TOÁN VIETQR === */}
      {/* Khối VietQR nếu chọn chuyển khoản và chưa thanh toán */}
      {shouldShowQr && (
        <div className="bg-surface-container-lowest border-2 border-secondary rounded-xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 flex flex-col items-center">
            <img
              src={vietqr.qr_url}
              alt="Mã thanh toán VietQR"
              className="w-60 h-60 object-contain rounded-lg border border-surface-variant bg-white p-2"
            />
            <p className="text-body-sm text-outline mt-2 text-center">
              {vietqr.is_demo
                ? 'Mã QR minh họa'
                : 'Quét bằng ứng dụng ngân hàng bất kỳ'}
            </p>
          </div>
          <div className="md:col-span-7 space-y-3">
            <span className="px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-label-sm uppercase">
              Thanh Toán Chuyển Khoản VietQR
            </span>
            <h2 className="text-title-lg text-primary">Thông Tin Chuyển Khoản</h2>
            <div className="space-y-2 text-body-sm bg-surface-container-low p-4 rounded-lg border border-surface-variant">
              <div className="flex justify-between gap-2">
                <span className="text-outline">Ngân hàng:</span>
                <strong className="text-primary">{vietqr.bank_id}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-outline">Số tài khoản:</span>
                <strong className="text-primary">{vietqr.account_no}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-outline">Chủ tài khoản:</span>
                <strong className="text-primary">{vietqr.account_name}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-outline">Số tiền:</span>
                <strong className="text-secondary text-title-md">
                  {formatPrice(vietqr.amount)}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-outline">Nội dung CK:</span>
                <strong className="text-primary">{vietqr.content}</strong>
              </div>
            </div>
            <p className="text-body-sm text-outline">
              Sau khi chuyển khoản, Quản trị viên sẽ kiểm tra và xác nhận thanh toán cho đơn hàng
              của bạn.
            </p>
          </div>
        </div>
      )}

      {/* === CHI TIẾT ĐƠN HÀNG & TỔNG THANH TOÁN === */}
      {/* Chi tiết đơn hàng */}
      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-surface-variant text-body-sm">
          <div className="space-y-1">
            <p className="text-label-md uppercase text-outline">Thông tin người nhận</p>
            <p className="font-semibold text-primary">{order.receiver_name}</p>
            <p>{order.receiver_phone}</p>
            <p className="text-on-surface-variant">{order.shipping_address}</p>
          </div>
          <div className="space-y-1">
            <p className="text-label-md uppercase text-outline">Thông tin đơn hàng</p>
            <p>Thời gian đặt: {formatDateTime(order.created_at)}</p>
            <p>
              Phương thức:{' '}
              <strong>
                {payment && payment.payment_method === 'BANK_QR'
                  ? 'Chuyển khoản VietQR'
                  : 'Thanh toán khi nhận hàng (COD)'}
              </strong>
            </p>
            {order.note && <p>Ghi chú: {order.note}</p>}
          </div>
        </div>

        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item._id}
              className="flex items-center justify-between gap-4 py-2 border-b border-surface-variant last:border-b-0 text-body-sm"
            >
              <div>
                <p className="font-medium text-primary">{item.product_name}</p>
                <p className="text-outline">
                  {item.sku_snapshot} × {item.quantity}
                </p>
              </div>
              <p className="font-semibold text-primary">{formatPrice(item.total_price)}</p>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-surface-variant space-y-1.5 text-body-sm">
          <div className="flex justify-between">
            <span className="text-outline">Tạm tính</span>
            <span>{formatPrice(order.sub_total)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-outline">Phí vận chuyển</span>
            <span>{order.shipping_fee === 0 ? 'Miễn phí' : formatPrice(order.shipping_fee)}</span>
          </div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Giảm giá</span>
              <span>−{formatPrice(order.discount_amount)}</span>
            </div>
          )}
          <div className="flex justify-between text-title-lg font-bold text-primary pt-2">
            <span>Tổng thanh toán</span>
            <span>{formatPrice(order.final_amount)}</span>
          </div>
        </div>
      </div>

      {/* === CÁC NÚT ĐIỀU HƯỚNG TIẾP THEO === */}
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/profile"
          className="px-7 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container"
        >
          Theo Dõi Đơn Hàng
        </Link>
        <Link
          href="/products"
          className="px-7 py-3 border border-primary text-primary rounded-lg text-label-md uppercase tracking-widest hover:bg-primary hover:text-on-primary transition-colors"
        >
          Tiếp Tục Mua Sắm
        </Link>
      </div>
    </div>
  );
}

// Export trang chính bọc Suspense để sử dụng useSearchParams
export default function OrderSuccessPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-outline">Đang tải...</div>}>
      <OrderSuccessContent />
    </Suspense>
  );
}
