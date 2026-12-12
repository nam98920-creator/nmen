'use client';

/**
 * Tên file: frontend/src/app/(store)/cart/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /cart
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 05/14 — Giỏ hàng Trực tuyến
 * API Back-end sử dụng:
 *   - POST /api/cart/validate: Kiểm tra lại đơn giá, trạng thái bán và số lượng tồn kho mới nhất của từng biến thể SKU trong MongoDB trước khi chuyển sang thanh toán
 * Chức năng chính:
 *   - Hiển thị danh sách mặt hàng trong giỏ (CartContext + localStorage), tăng/giảm số lượng, xóa từng dòng
 *   - Tính tạm tính, phí vận chuyển dự kiến (miễn phí khi đạt ngưỡng FREE_SHIPPING_THRESHOLD) và tổng tạm tính
 *   - Đồng bộ lại giỏ hàng từ Back-end khi bấm "Tiến Hành Đặt Hàng" và chuyển hướng tới /checkout (hoặc /login?redirect=/checkout nếu chưa đăng nhập)
 */

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import {
  fetchApi,
  formatPrice,
  FALLBACK_IMG,
  FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_FEE,
} from '@/services/api';

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, subTotal, updateQuantity, removeItem, syncItems } = useCart();
  const { showToast } = useToast();
  // Trạng thái đang gọi API kiểm tra tồn kho và đơn giá
  const [validating, setValidating] = useState(false);

  // Tính phí vận chuyển dự kiến và tổng tiền tạm tính
  const shippingFee =
    subTotal >= FREE_SHIPPING_THRESHOLD || subTotal === 0 ? 0 : DEFAULT_SHIPPING_FEE;
  const estimatedTotal = subTotal + shippingFee;

  // Xử lý khi khách bấm nút "Tiến Hành Đặt Hàng" — LUỒNG ĐỒNG BỘ GIỎ HÀNG VỚI MONGODB:
  // Vì giỏ hàng đang lưu tạm trên `localStorage` của trình duyệt, có thể trong lúc khách xem hàng
  // thì sản phẩm đã đổi giá hoặc bị người khác mua hết tồn kho. Do đó cần 4 bước sau:
  // 1) Gọi `POST /api/cart/validate` gửi lên danh sách `{ variant_id, quantity }`.
  // 2) Back-end kiểm tra lại từng biến thể SKU trong MongoDB và trả về giá mới nhất (`unit_price`),
  //    tồn kho thực tế (`stock`), số lượng tối đa có thể mua (`adjusted_quantity`) và cảnh báo (`warning`).
  // 3) Gọi `syncItems(validList)` để cập nhật lại giỏ hàng ở Front-end cho khớp 100% với MongoDB;
  //    nếu có cảnh báo (hết hàng / giảm số lượng / đổi giá) thì hiện Toast báo cho khách biết.
  // 4) Nếu chưa đăng nhập -> chuyển sang `/login?redirect=/checkout`; đã đăng nhập -> cho sang `/checkout`.
  async function handleProceedCheckout() {
    if (items.length === 0) return;

    setValidating(true);
    try {
      const res = await fetchApi('/api/cart/validate', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        },
      });

      const checked = (res.data && res.data.items) || [];
      const warnings = checked.filter((i) => i.warning);

      // Đồng bộ giá và tồn kho mới nhất từ Backend
      const validList = checked
        .filter((i) => i.available && i.adjusted_quantity > 0)
        .map((i) => {
          const old = items.find((o) => o.variant_id === i.variant_id) || {};
          return {
            ...old,
            variant_id: i.variant_id,
            product_id: i.product_id || old.product_id,
            name: i.product_name || old.name,
            slug: i.slug || old.slug,
            thumbnail: i.thumbnail || old.thumbnail,
            sku: i.sku || old.sku,
            size: i.size || old.size,
            color: i.color || old.color,
            price: i.unit_price !== undefined ? i.unit_price : old.price,
            stock: i.stock !== undefined ? i.stock : old.stock,
            quantity: i.adjusted_quantity,
          };
        });

      syncItems(validList);

      if (warnings.length > 0) {
        showToast(warnings[0].warning, 'info');
        if (validList.length === 0) return;
      }

      // Chưa đăng nhập -> yêu cầu đăng nhập và giữ redirect=/checkout
      if (!user) {
        showToast('Vui lòng đăng nhập để tiến hành đặt hàng', 'info');
        router.push('/login?redirect=/checkout');
        return;
      }

      router.push('/checkout');
    } catch (err) {
      showToast(err.message || 'Không thể kiểm tra giỏ hàng', 'error');
    } finally {
      setValidating(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* === TIÊU ĐỀ TRANG GIỎ HÀNG === */}
      <div className="border-b border-surface-variant pb-5 mb-8">
        <span className="text-label-md uppercase tracking-widest text-secondary">Shopping Bag</span>
        <h1 className="text-headline-lg font-headline-lg text-primary mt-1">
          Giỏ Hàng Của Bạn ({items.length} sản phẩm)
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-14 text-center space-y-4">
          {/* === TRẠNG THÁI GIỎ HÀNG TRỐNG === */}
          <span className="material-symbols-outlined text-[52px] text-outline">shopping_bag</span>
          <h2 className="text-title-lg text-primary">Giỏ hàng đang trống</h2>
          <p className="text-body-sm text-outline">
            Hãy khám phá các thiết kế sơ mi, polo, quần âu và blazer mới nhất tại NMEN.
          </p>
          <Link
            href="/products"
            className="inline-block px-7 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container"
          >
            Tiếp Tục Mua Sắm
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* === DANH SÁCH SẢN PHẨM TRONG GIỎ === */}
          {/* Danh sách sản phẩm trong giỏ */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={item.variant_id}
                className="bg-surface-container-lowest border border-surface-variant rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
              >
                <Link
                  href={`/products/${item.slug}`}
                  className="w-24 h-28 rounded overflow-hidden bg-surface-container shrink-0 border border-surface-variant"
                >
                  <img
                    src={item.thumbnail || FALLBACK_IMG}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-grow space-y-1">
                  <Link
                    href={`/products/${item.slug}`}
                    className="text-title-md text-primary hover:text-secondary"
                  >
                    {item.name}
                  </Link>
                  <p className="text-body-sm text-outline">
                    SKU: {item.sku} · Màu: {item.color} · Size: {item.size}
                  </p>
                  <p className="text-body-md font-semibold text-primary">
                    {formatPrice(item.price)}
                  </p>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-center">
                  {/* Bộ nút tăng/giảm số lượng: gọi `updateQuantity` trong CartContext (tự động chặn không vượt quá `item.stock` và xóa nếu giảm về <= 0) */}
                  <div className="inline-flex items-center border border-surface-variant rounded-lg">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variant_id, item.quantity - 1)}
                      className="px-3 py-1.5 hover:bg-surface-container"
                    >
                      −
                    </button>
                    <span className="px-3 py-1.5 text-body-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variant_id, item.quantity + 1)}
                      className="px-3 py-1.5 hover:bg-surface-container"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right min-w-[96px]">
                    <p className="text-title-md font-bold text-primary">
                      {formatPrice(item.price * item.quantity)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.variant_id)}
                    title="Xóa khỏi giỏ"
                    className="text-outline hover:text-error p-1"
                  >
                    <span className="material-symbols-outlined text-[20px]">delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* === TÓM TẮT ĐƠN HÀNG & NÚT ĐẶT HÀNG === */}
          {/* Tóm tắt đơn hàng */}
          <div className="lg:col-span-4">
            <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-6 space-y-5 sticky top-28">
              <h2 className="text-title-lg text-primary border-b border-surface-variant pb-3">
                Tóm Tắt Đơn Hàng
              </h2>

              <div className="space-y-2.5 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Tạm tính</span>
                  <span className="font-medium text-primary">{formatPrice(subTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Phí vận chuyển dự kiến</span>
                  <span className="font-medium text-primary">
                    {shippingFee === 0 ? 'Miễn phí' : formatPrice(shippingFee)}
                  </span>
                </div>
                {subTotal < FREE_SHIPPING_THRESHOLD && (
                  <p className="text-body-sm text-secondary bg-secondary-fixed/40 p-2.5 rounded">
                    Mua thêm {formatPrice(FREE_SHIPPING_THRESHOLD - subTotal)} để được miễn phí vận chuyển toàn quốc!
                  </p>
                )}
              </div>

              <div className="border-t border-surface-variant pt-4 flex justify-between items-baseline">
                <span className="text-title-md text-primary">Tổng cộng tạm tính</span>
                <span className="text-2xl font-bold text-primary">
                  {formatPrice(estimatedTotal)}
                </span>
              </div>

              <button
                type="button"
                disabled={validating}
                onClick={handleProceedCheckout}
                className="w-full bg-primary text-on-primary py-3.5 rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-50 transition-colors"
              >
                {validating ? 'Đang kiểm tra tồn kho...' : 'Tiến Hành Đặt Hàng'}
              </button>

              <Link
                href="/products"
                className="block text-center text-body-sm text-outline hover:text-primary"
              >
                ← Tiếp tục chọn thêm sản phẩm
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
