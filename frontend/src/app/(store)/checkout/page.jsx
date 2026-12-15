'use client';

/**
 * Tên file: frontend/src/app/(store)/checkout/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /checkout
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 07/14 — Đặt hàng & Thanh toán (COD / VietQR)
 * API Back-end sử dụng:
 *   - POST /api/vouchers/apply: Kiểm tra điều kiện (hạn dùng, đơn tối thiểu, lượt dùng) và tính số tiền giảm giá Voucher
 *   - POST /api/orders: Tạo đơn hàng mới, trừ tồn kho biến thể SKU bằng $inc phía Back-end (đơn giá & giảm giá luôn tính lại từ MongoDB)
 * Chức năng chính:
 *   - Yêu cầu đăng nhập (nếu chưa đăng nhập tự chuyển về /login?redirect=/checkout) và tự điền thông tin người nhận từ hồ sơ User
 *   - Chọn phương thức thanh toán (COD hoặc Chuyển khoản nhanh VietQR)
 *   - Áp dụng / gỡ mã giảm giá Voucher và gửi đơn hàng, xóa giỏ hàng rồi điều hướng sang /order-success?id=...
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';
import {
  fetchApi,
  formatPrice,
  FALLBACK_IMG,
  FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_FEE,
} from '@/services/api';

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { items, hydrated, subTotal, clearCart, refreshCart } = useCart();
  const { showToast } = useToast();
  const syncedRef = useRef(false);

  // State thông tin người nhận hàng & phương thức thanh toán
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');

  // State áp dụng mã giảm giá Voucher
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState(null);
  const [voucherError, setVoucherError] = useState('');
  const [applyingVoucher, setApplyingVoucher] = useState(false);

  // Trạng thái đang gửi yêu cầu tạo đơn hàng
  const [submitting, setSubmitting] = useState(false);

  // useEffect — Bảo vệ route /checkout (chỉ cho phép người đã đăng nhập đặt hàng):
  // - Đợi `authLoading === false` rồi kiểm tra `!user` -> chuyển về `/login?redirect=/checkout`.
  // - Nếu đã đăng nhập, tự động điền sẵn họ tên, SĐT, địa chỉ từ hồ sơ `user` vào ô input (nhưng vẫn cho phép khách sửa lại).
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/checkout');
    }
    if (user) {
      setReceiverName((prev) => prev || user.full_name || '');
      setReceiverPhone((prev) => prev || user.phone || '');
      setShippingAddress((prev) => prev || user.address || '');
    }
  }, [user, authLoading, router]);

  // Tự động đồng bộ giá & tồn kho mới nhất từ MongoDB một lần khi mở/tải lại trang /checkout
  useEffect(() => {
    if (!hydrated || authLoading || !user || syncedRef.current) return;
    syncedRef.current = true;
    refreshCart()
      .then((result) => {
        if (result.warnings.length > 0) {
          showToast(result.warnings[0], 'info');
        } else if (result.priceChanged) {
          showToast('Giá sản phẩm trong đơn hàng đã được cập nhật mới nhất', 'info');
        }
      })
      .catch(() => {});
  }, [hydrated, authLoading, user, refreshCart, showToast]);

  // Tính tạm phí vận chuyển, số tiền giảm và tổng thanh toán để HIỂN THỊ CHO KHÁCH XEM TRƯỚC trên giao diện:
  // - Nếu `subTotal >= FREE_SHIPPING_THRESHOLD` (500.000đ) hoặc giỏ rỗng -> miễn phí ship (0đ), ngược lại tính `DEFAULT_SHIPPING_FEE` (30.000đ).
  // - LƯU Ý BẢO MẬT QUAN TRỌNG: Các con số này chỉ để hiển thị tạm ở Front-end.
  //   Khi khách bấm đặt hàng, Back-end (`POST /api/orders`) sẽ TỰ TÍNH LẠI toàn bộ đơn giá, phí ship và mã giảm giá từ MongoDB!
  const shippingFee =
    subTotal >= FREE_SHIPPING_THRESHOLD || subTotal === 0 ? 0 : DEFAULT_SHIPPING_FEE;
  const discountAmount = appliedVoucher ? appliedVoucher.discount_amount : 0;
  const finalAmount = Math.max(0, subTotal + shippingFee - discountAmount);

  // Xử lý nút "Áp dụng" mã giảm giá Voucher:
  // - Chuẩn hóa mã in hoa (`trim().toUpperCase()`), gửi kèm `sub_total` lên `POST /api/vouchers/apply`.
  // - Back-end sẽ kiểm tra hạn dùng, giá trị đơn tối thiểu, số lượt dùng còn lại rồi trả về `discount_amount`.
  // - Nếu hợp lệ -> lưu vào state `appliedVoucher` để trừ tiền tạm tính; nếu lỗi -> xóa voucher cũ và hiện `voucherError`.
  async function handleApplyVoucher() {
    setVoucherError('');
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherError('Vui lòng nhập mã giảm giá');
      return;
    }

    setApplyingVoucher(true);
    try {
      const res = await fetchApi('/api/vouchers/apply', {
        method: 'POST',
        body: { code, sub_total: subTotal },
      });
      setAppliedVoucher({
        code,
        discount_amount: res.data.discount_amount,
        description: res.data.voucher && res.data.voucher.description,
      });
      showToast(`Áp dụng mã ${code} thành công!`);
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherError(err.message || 'Mã giảm giá không hợp lệ');
    } finally {
      setApplyingVoucher(false);
    }
  }

  // Xử lý bấm nút "Xác Nhận Đặt Hàng":
  // - TẠI SAO mảng `items` gửi lên server CHỈ chứa `variant_id` và `quantity`, TUYỆT ĐỐI KHÔNG gửi `price` hay `finalAmount`?
  //   -> Để chống gian lận (chống khách dùng F12/Postman sửa giá sản phẩm xuống 0đ).
  //      Back-end sẽ tự tra cứu giá thật của `variant_id` trong MongoDB, tự tính phí ship/voucher và trừ tồn kho (`$inc`).
  // - Đặt hàng thành công -> xóa sạch giỏ hàng (`clearCart()`) và chuyển sang `/order-success?id=...` để xem xác nhận / quét VietQR.
  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (items.length === 0) {
      showToast('Giỏ hàng đang trống', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetchApi('/api/orders', {
        method: 'POST',
        body: {
          receiver_name: receiverName.trim(),
          receiver_phone: receiverPhone.trim(),
          shipping_address: shippingAddress.trim(),
          note: note.trim(),
          payment_method: paymentMethod,
          voucher_code: appliedVoucher ? appliedVoucher.code : '',
          items: items.map((i) => ({
            variant_id: i.variant_id,
            quantity: i.quantity,
          })),
        },
      });

      const orderId = res.data && res.data.order && res.data.order._id;
      clearCart();
      showToast('Đặt hàng thành công!');
      router.push(`/order-success?id=${orderId}`);
    } catch (err) {
      showToast(err.message || 'Không thể đặt hàng, vui lòng kiểm tra lại', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || !user || !hydrated) {
    return <div className="py-16 text-center text-outline">Đang kiểm tra tài khoản...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-headline-md font-headline-md text-primary">
          Chưa có sản phẩm nào để thanh toán
        </h1>
        <Link
          href="/products"
          className="inline-block px-6 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase"
        >
          Quay lại cửa hàng
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* === TIÊU ĐỀ TRANG ĐẶT HÀNG & THANH TOÁN === */}
      <div className="border-b border-surface-variant pb-5 mb-8">
        <span className="text-label-md uppercase tracking-widest text-secondary">Checkout</span>
        <h1 className="text-headline-lg font-headline-lg text-primary mt-1">
          Đặt Hàng &amp; Thanh Toán
        </h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* === CỘT TRÁI: THÔNG TIN GIAO HÀNG & PHƯƠNG THỨC THANH TOÁN === */}
        {/* Cột trái: Thông tin giao hàng & Thanh toán */}
        <div className="lg:col-span-7 space-y-6">
          {/* === PHẦN 1: FORM THÔNG TIN NGƯỜI NHẬN HÀNG === */}
          <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-6 space-y-4">
            <h2 className="text-title-lg text-primary border-b border-surface-variant pb-3">
              1. Thông Tin Người Nhận Hàng
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">
                  Họ và tên người nhận *
                </label>
                <input
                  type="text"
                  required
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                />
              </div>

              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">
                  Số điện thoại nhận hàng *
                </label>
                <input
                  type="text"
                  required
                  value={receiverPhone}
                  onChange={(e) => setReceiverPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-body-sm font-medium text-primary mb-1">
                Địa chỉ giao hàng chi tiết *
              </label>
              <input
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
              />
            </div>

            <div>
              <label className="block text-body-sm font-medium text-primary mb-1">
                Ghi chú đơn hàng (không bắt buộc)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Giao giờ hành chính, gọi trước khi giao..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
              />
            </div>
          </div>

          {/* === PHẦN 2: CHỌN PHƯƠNG THỨC THANH TOÁN (COD / VIETQR) === */}
          <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-6 space-y-4">
            <h2 className="text-title-lg text-primary border-b border-surface-variant pb-3">
              2. Phương Thức Thanh Toán
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label
                className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                  paymentMethod === 'COD'
                    ? 'border-primary bg-surface-container-low'
                    : 'border-surface-variant hover:border-outline'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="payment_method"
                    value="COD"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-title-md text-primary">Thanh toán khi nhận hàng (COD)</p>
                    <p className="text-body-sm text-outline mt-0.5">
                      Kiểm tra hàng trước khi thanh toán tiền mặt cho shipper.
                    </p>
                  </div>
                </div>
              </label>

              <label
                className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                  paymentMethod === 'BANK_QR'
                    ? 'border-primary bg-surface-container-low'
                    : 'border-surface-variant hover:border-outline'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="payment_method"
                    value="BANK_QR"
                    checked={paymentMethod === 'BANK_QR'}
                    onChange={() => setPaymentMethod('BANK_QR')}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-title-md text-primary">Chuyển khoản nhanh VietQR</p>
                    <p className="text-body-sm text-outline mt-0.5">
                      Hiển thị mã QR tự điền số tiền &amp; nội dung chuyển khoản ngay sau khi đặt.
                    </p>
                  </div>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* === PHẦN 3: TÓM TẮT ĐƠN HÀNG, NHẬP VOUCHER & NÚT XÁC NHẬN ĐẶT HÀNG === */}
        {/* Cột phải: Tóm tắt & Voucher */}
        <div className="lg:col-span-5">
          <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-6 space-y-5 sticky top-28">
            <h2 className="text-title-lg text-primary border-b border-surface-variant pb-3">
              Đơn Hàng Của Bạn ({items.length})
            </h2>

            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.variant_id} className="flex items-center gap-3">
                  <img
                    src={item.thumbnail || FALLBACK_IMG}
                    alt={item.name}
                    className="w-14 h-16 rounded object-cover border border-surface-variant shrink-0"
                  />
                  <div className="flex-grow min-w-0">
                    <p className="text-body-sm font-medium text-primary truncate">{item.name}</p>
                    <p className="text-body-sm text-outline">
                      {item.color} / {item.size} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-body-sm font-semibold text-primary shrink-0">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            {/* Ô nhập mã giảm giá */}
            <div className="pt-4 border-t border-surface-variant space-y-2">
              <label className="text-body-sm font-medium text-primary block">Mã giảm giá</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder="Nhập mã (VD: NMEN50, WELCOME10)"
                  className="flex-1 px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={applyingVoucher}
                  onClick={handleApplyVoucher}
                  className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-label-md uppercase hover:opacity-90 disabled:opacity-50"
                >
                  {applyingVoucher ? '...' : 'Áp dụng'}
                </button>
              </div>
              {voucherError && <p className="text-body-sm text-error">{voucherError}</p>}
              {appliedVoucher && (
                <div className="flex items-center justify-between text-body-sm bg-emerald-50 text-emerald-800 px-3 py-2 rounded">
                  <span>
                    Đã áp dụng <strong>{appliedVoucher.code}</strong> (-
                    {formatPrice(appliedVoucher.discount_amount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherInput('');
                    }}
                    className="text-error hover:underline"
                  >
                    Gỡ
                  </button>
                </div>
              )}
            </div>

            {/* Tính tiền */}
            <div className="pt-4 border-t border-surface-variant space-y-2 text-body-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Tạm tính</span>
                <span>{formatPrice(subTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Phí vận chuyển</span>
                <span>{shippingFee === 0 ? 'Miễn phí' : formatPrice(shippingFee)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Giảm giá Voucher</span>
                  <span>−{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-3 border-t border-surface-variant">
                <span className="text-title-md text-primary">Tổng thanh toán</span>
                <span className="text-2xl font-bold text-primary">{formatPrice(finalAmount)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary text-on-primary py-3.5 rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Đang tạo đơn hàng...' : 'Xác Nhận Đặt Hàng'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
