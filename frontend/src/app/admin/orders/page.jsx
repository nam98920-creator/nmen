'use client';

/**
 * Tên file: frontend/src/app/admin/orders/page.jsx
 * Phân hệ: Phân hệ Quản trị Admin
 * Route URL: /admin/orders
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 13/14 — Admin: Quản lý Đơn hàng, Thanh toán & Mã giảm giá Voucher
 * API Back-end sử dụng:
 *   - GET /api/admin/orders & GET /api/admin/orders/:id: Lấy danh sách đơn hàng (lọc trạng thái, tìm kiếm) và chi tiết đơn
 *   - PATCH /api/admin/orders/:id/status: Chuyển trạng thái đơn hàng hợp lệ (pending -> confirmed -> shipping -> completed | cancelled, hoàn kho khi hủy)
 *   - PATCH /api/admin/orders/:id/payment: Cập nhật trạng thái thanh toán (unpaid | paid | refunded)
 *   - GET / POST / PUT / DELETE /api/admin/vouchers(/:id): Quản lý mã giảm giá Voucher
 * Chức năng chính:
 *   - Chuyển đổi 2 tab Đơn hàng và Mã giảm giá Voucher
 *   - Tìm kiếm đơn hàng theo mã đơn/tên/SĐT, lọc theo trạng thái đơn
 *   - Xem chi tiết đơn hàng, chuyển trạng thái đơn theo luồng NEXT_STATUSES và xác nhận thanh toán qua Modal
 *   - Tạo, chỉnh sửa, xóa mã giảm giá Voucher qua Modal
 */

import { useEffect, useState, useCallback } from 'react';
import {
  fetchApi,
  formatPrice,
  formatDate,
  formatDateTime,
  ORDER_STATUS_INFO,
  PAYMENT_STATUS_INFO,
} from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import Modal from '@/components/Modal';

// Bảng khóa luồng chuyển trạng thái đơn hàng hợp lệ (chỉ cho đi tiến một chiều, không cho quay ngược):
// - pending (Chờ xác nhận)   -> chỉ được chuyển sang confirmed (Đã xác nhận) hoặc cancelled (Đã hủy)
// - confirmed (Đã xác nhận)  -> chỉ được chuyển sang shipping (Đang giao) hoặc cancelled (Đã hủy)
// - shipping (Đang giao)     -> chỉ được chuyển sang completed (Hoàn thành) hoặc returned (Giao thất bại / Hoàn hàng)
// - completed (Hoàn thành)   -> chỉ được chuyển sang returned (Khách trả hàng / Hoàn tiền)
// - cancelled / returned     -> mảng rỗng [] vì đây là trạng thái KẾT THÚC, tuyệt đối không cho chuyển ngược lại!
const NEXT_STATUSES = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed', 'returned'],
  completed: ['returned'],
  cancelled: [],
  returned: [],
};

// Nhãn nút chuyển trạng thái theo ngữ cảnh (trạng thái hiện tại -> trạng thái tiếp theo)
const ACTION_LABELS = {
  'pending>confirmed': '✓ Xác nhận đơn',
  'pending>cancelled': '✕ Hủy đơn',
  'confirmed>shipping': '→ Bắt đầu giao hàng',
  'confirmed>cancelled': '✕ Hủy đơn',
  'shipping>completed': '✓ Giao thành công',
  'shipping>returned': '✕ Giao thất bại (hoàn hàng về shop)',
  'completed>returned': '↩ Khách trả hàng / Hoàn tiền',
};

// Màu nút theo tính chất hành động: thành công (xanh), thất bại / hủy / trả hàng (đỏ viền), còn lại (đen)
function actionButtonClass(stKey) {
  if (stKey === 'completed') return 'bg-emerald-600 text-white';
  if (stKey === 'cancelled') return 'bg-error text-on-error';
  if (stKey === 'returned') return 'bg-surface border border-error text-error';
  return 'bg-primary text-on-primary';
}

// Giá trị khởi tạo mặc định cho form Tạo/Sửa Mã giảm giá Voucher (mặc định giảm 10%, tối đa 100k, đơn từ 300k)
const EMPTY_VOUCHER = {
  code: '',
  description: '',
  discount_type: 'percent',
  discount_value: '10',
  max_discount: '100000',
  min_order_value: '300000',
  usage_limit: '100',
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  status: 'active',
};

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  // --- NHÓM STATE 1: ĐIỀU HƯỚNG TAB, DANH SÁCH ĐƠN HÀNG, BỘ LỌC & VOUCHER ---
  // tab: đang xem 'orders' (Đơn hàng) hay 'vouchers' (Mã giảm giá)
  const [tab, setTab] = useState('orders');

  // orders: danh sách đơn hàng đã lọc | statusFilter: lọc theo trạng thái đơn | search: tìm mã đơn/tên/SĐT
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  // vouchers: danh sách mã giảm giá | loading: trạng thái đang tải dữ liệu
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);

  // --- NHÓM STATE 2: MODAL CHI TIẾT & XỬ LÝ ĐƠN HÀNG ---
  // selectedOrder: lưu dữ liệu chi tiết { order, items, payment } của đơn đang xem; khác null thì Modal tự mở
  const [selectedOrder, setSelectedOrder] = useState(null);

  // --- NHÓM STATE 3: MODAL TẠO / SỬA MÃ GIẢM GIÁ VOUCHER ---
  // voucherModalOpen: bật/tắt Modal | editingVoucherId: null là tạo mới (POST), có ID là sửa (PUT)
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [editingVoucherId, setEditingVoucherId] = useState(null);
  const [voucherForm, setVoucherForm] = useState(EMPTY_VOUCHER);

  // Tải SONG SONG danh sách đơn hàng (theo bộ lọc statusFilter & search) và danh sách Voucher bằng Promise.all.
  // Bọc trong useCallback để chỉ tạo lại hàm khi statusFilter hoặc search thay đổi.
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Dùng URLSearchParams để tự động ghép chuỗi query string an toàn (VD: ?limit=50&status=pending&search=NMEN)
      const params = new URLSearchParams({ limit: '50' });
      if (statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const [orderRes, voucherRes] = await Promise.all([
        fetchApi(`/api/admin/orders?${params.toString()}`),
        fetchApi('/api/admin/vouchers'),
      ]);
      setOrders((orderRes.data && orderRes.data.items) || []);
      setVouchers(voucherRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, showToast]);

  // Chạy loadData() ngay khi vào trang và tự động gọi lại mỗi khi Admin đổi bộ lọc trạng thái hoặc gõ ô tìm kiếm
  useEffect(() => {
    loadData();
  }, [loadData]);

  // =========================================================================
  // NHÓM HÀM XỬ LÝ ĐƠN HÀNG & XÁC NHẬN THANH TOÁN
  // =========================================================================

  // Gọi API lấy đầy đủ thông tin 1 đơn hàng (gồm thông tin người nhận, danh sách món hàng items và bản ghi thanh toán payment) để mở Modal
  async function openOrderDetail(orderId) {
    try {
      const res = await fetchApi(`/api/admin/orders/${orderId}`);
      setSelectedOrder(res.data || null);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Đổi trạng thái đơn hàng theo luồng hợp lệ NEXT_STATUSES (PATCH /api/admin/orders/:id/status):
  // - Nếu chuyển sang 'cancelled', Back-end tự động CỘNG HOÀN lại tồn kho SKU cho từng món trong đơn và gửi thông báo cho khách.
  // - Sau khi đổi xong, gọi loadData() cập nhật bảng ngoài và gọi openOrderDetail() để Modal đang mở cũng thấy trạng thái mới.
  async function handleChangeOrderStatus(orderId, nextStatus) {
    let returnReason;
    // Chỉ hỏi lý do khi khách trả hàng sau khi đã nhận (completed -> returned). Giao thất bại thì không cần lý do.
    const isCustomerReturn =
      nextStatus === 'returned' &&
      selectedOrder &&
      selectedOrder.order._id === orderId &&
      selectedOrder.order.order_status === 'completed';
    if (isCustomerReturn) {
      const input = window.prompt('Nhập lý do khách trả hàng (có thể để trống):', '');
      if (input === null) return; // Admin bấm Hủy -> không thực hiện
      returnReason = input.trim() || undefined;
    }
    try {
      await fetchApi(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: {
          order_status: nextStatus,
          cancel_reason: nextStatus === 'cancelled' ? 'Quản trị viên hủy đơn' : undefined,
          return_reason: returnReason,
        },
      });
      showToast('Cập nhật trạng thái đơn hàng thành công!');
      await loadData();
      if (selectedOrder && selectedOrder.order._id === orderId) {
        await openOrderDetail(orderId);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Cập nhật trạng thái thanh toán (PATCH /api/admin/orders/:id/payment):
  // - Dùng khi Admin đối soát sao kê ngân hàng thấy khách đã chuyển khoản VietQR -> bấm "Đã thanh toán" ('paid'),
  //   hoặc xác nhận đã thu tiền COD, hoặc đánh dấu "Đã hoàn tiền" ('refunded') khi hủy đơn đã trả trước.
  async function handleChangePaymentStatus(orderId, nextPayStatus) {
    try {
      await fetchApi(`/api/admin/orders/${orderId}/payment`, {
        method: 'PATCH',
        body: { status: nextPayStatus },
      });
      showToast('Cập nhật trạng thái thanh toán thành công!');
      await loadData();
      if (selectedOrder && selectedOrder.order._id === orderId) {
        await openOrderDetail(orderId);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // NHÓM HÀM CRUD MÃ GIẢM GIÁ VOUCHER (Tạo mới / Sửa / Lưu / Xóa)
  // =========================================================================

  // Mở Modal ở chế độ TẠO MỚI Voucher với giá trị mặc định
  function openCreateVoucher() {
    setEditingVoucherId(null);
    setVoucherForm(EMPTY_VOUCHER);
    setVoucherModalOpen(true);
  }

  // Mở Modal ở chế độ CHỈNH SỬA Voucher và nạp dữ liệu cũ vào form
  function openEditVoucher(v) {
    setEditingVoucherId(v._id);
    setVoucherForm({
      code: v.code || '',
      description: v.description || '',
      discount_type: v.discount_type || 'percent',
      discount_value: String(v.discount_value || 0),
      max_discount: String(v.max_discount || 0),
      min_order_value: String(v.min_order_value || 0),
      usage_limit: String(v.usage_limit || 100),
      // Cắt 10 ký tự đầu của chuỗi ngày ISO (VD: "2026-01-01T00:00:00.000Z" -> "2026-01-01") để tương thích với <input type="date">
      start_date: v.start_date ? String(v.start_date).slice(0, 10) : '2026-01-01',
      end_date: v.end_date ? String(v.end_date).slice(0, 10) : '2026-12-31',
      status: v.status || 'active',
    });
    setVoucherModalOpen(true);
  }

  // Lưu mã giảm giá Voucher (POST tạo mới hoặc PUT cập nhật), tự viết HOA mã code và ép kiểu Number cho các trường số
  async function handleSaveVoucher(e) {
    e.preventDefault();
    try {
      const payload = {
        code: voucherForm.code.trim().toUpperCase(),
        description: voucherForm.description.trim(),
        discount_type: voucherForm.discount_type,
        discount_value: Number(voucherForm.discount_value),
        max_discount: Number(voucherForm.max_discount) || 0,
        min_order_value: Number(voucherForm.min_order_value) || 0,
        usage_limit: Number(voucherForm.usage_limit) || 100,
        start_date: voucherForm.start_date,
        end_date: voucherForm.end_date,
        status: voucherForm.status,
      };
      if (editingVoucherId) {
        await fetchApi(`/api/admin/vouchers/${editingVoucherId}`, { method: 'PUT', body: payload });
        showToast('Cập nhật mã giảm giá thành công!');
      } else {
        await fetchApi('/api/admin/vouchers', { method: 'POST', body: payload });
        showToast('Tạo mã giảm giá thành công!');
      }
      setVoucherModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa mã giảm giá Voucher theo ID rồi tải lại danh sách
  async function handleDeleteVoucher(id) {
    try {
      await fetchApi(`/api/admin/vouchers/${id}`, { method: 'DELETE' });
      showToast('Đã xóa mã giảm giá');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* === HEADER QUẢN LÝ ĐƠN HÀNG & MÃ GIẢM GIÁ === */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-variant pb-4">
        <div>
          <span className="text-label-md uppercase tracking-widest text-secondary">
            Sales &amp; Promotions
          </span>
          <h1 className="text-headline-md font-headline-md text-primary">
            Quản Lý Đơn Hàng &amp; Mã Giảm Giá
          </h1>
        </div>
        {tab === 'vouchers' && (
          <button
            type="button"
            onClick={openCreateVoucher}
            className="px-4 py-2.5 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-wider"
          >
            + Tạo Mã Giảm Giá
          </button>
        )}
      </div>

      {/* === KHU VỰC 1: THANH CHUYỂN TAB & BỘ LỌC TÌM KIẾM ĐƠN HÀNG === */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-4 py-2 rounded-lg text-body-sm font-medium ${
              tab === 'orders'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-surface-variant'
            }`}
          >
            Đơn hàng ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('vouchers')}
            className={`px-4 py-2 rounded-lg text-body-sm font-medium ${
              tab === 'vouchers'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-surface-variant'
            }`}
          >
            Mã giảm giá Voucher ({vouchers.length})
          </button>
        </div>

        {tab === 'orders' && (
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã đơn, tên, SĐT..."
              className="px-3 py-2 rounded-lg border border-surface-variant bg-surface-container-lowest text-body-sm w-56"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-surface-variant bg-surface-container-lowest text-body-sm"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="pending">Chờ xác nhận</option>
              <option value="confirmed">Đã xác nhận</option>
              <option value="shipping">Đang giao hàng</option>
              <option value="completed">Hoàn thành</option>
              <option value="cancelled">Đã hủy</option>
              <option value="returned">Trả hàng / Hoàn tiền</option>
            </select>
          </div>
        )}
      </div>

      {/* === TAB 1: DANH SÁCH ĐƠN HÀNG === */}
      {tab === 'orders' && (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
              <tr>
                <th className="p-4">Mã đơn</th>
                <th className="p-4">Người nhận</th>
                <th className="p-4">Ngày đặt</th>
                <th className="p-4 text-right">Tổng tiền</th>
                <th className="p-4 text-center">Thanh toán</th>
                <th className="p-4 text-center">Trạng thái</th>
                <th className="p-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-outline">
                    Đang tải đơn hàng...
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const st = ORDER_STATUS_INFO[o.order_status] || {
                    label: o.order_status,
                    className: 'bg-surface-container',
                  };
                  const paySt =
                    (o.payment && PAYMENT_STATUS_INFO[o.payment.status]) ||
                    PAYMENT_STATUS_INFO.unpaid;

                  return (
                    <tr key={o._id} className="hover:bg-surface-container-low/50">
                      <td className="p-4 font-bold text-primary">{o.order_code}</td>
                      <td className="p-4">
                        <p className="font-medium text-primary">{o.receiver_name}</p>
                        <p className="text-xs text-outline">{o.receiver_phone}</p>
                      </td>
                      <td className="p-4 text-outline">{formatDateTime(o.created_at)}</td>
                      <td className="p-4 text-right font-semibold text-primary">
                        {formatPrice(o.final_amount)}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs ${paySt.className}`}>
                          {o.payment ? o.payment.payment_method : 'COD'} · {paySt.label}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs ${st.className}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderDetail(o._id)}
                          className="px-3 py-1 rounded bg-primary text-on-primary text-xs"
                        >
                          Xử lý / Chi tiết
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* === TAB 2: DANH SÁCH MÃ GIẢM GIÁ VOUCHER === */}
      {tab === 'vouchers' && (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
              <tr>
                <th className="p-4">Mã Voucher</th>
                <th className="p-4">Giảm giá</th>
                <th className="p-4">Đơn tối thiểu</th>
                <th className="p-4 text-center">Lượt dùng</th>
                <th className="p-4">Hiệu lực</th>
                <th className="p-4 text-center">Trạng thái</th>
                <th className="p-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {vouchers.map((v) => (
                <tr key={v._id}>
                  <td className="p-4">
                    <p className="font-bold text-primary">{v.code}</p>
                    <p className="text-xs text-outline">{v.description}</p>
                  </td>
                  <td className="p-4 font-semibold text-secondary">
                    {v.discount_type === 'percent'
                      ? `${v.discount_value}% (tối đa ${formatPrice(v.max_discount)})`
                      : formatPrice(v.discount_value)}
                  </td>
                  <td className="p-4">{formatPrice(v.min_order_value)}</td>
                  <td className="p-4 text-center">
                    {v.used_count} / {v.usage_limit}
                  </td>
                  <td className="p-4 text-xs text-outline">
                    {formatDate(v.start_date)} – {formatDate(v.end_date)}
                  </td>
                  <td className="p-4 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        v.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-surface-container-highest text-outline'
                      }`}
                    >
                      {v.status}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEditVoucher(v)}
                      className="px-2.5 py-1 rounded border border-surface-variant text-xs"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVoucher(v._id)}
                      className="px-2.5 py-1 rounded border border-error text-error text-xs"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* === MODAL 1: CHI TIẾT ĐƠN HÀNG, CHUYỂN TRẠNG THÁI & XÁC NHẬN THANH TOÁN === */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Đơn hàng ${selectedOrder ? selectedOrder.order.order_code : ''}`}
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-5 text-body-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-container-low p-4 rounded-lg border border-surface-variant">
              <div className="space-y-1">
                <p className="font-semibold text-primary">{selectedOrder.order.receiver_name}</p>
                <p>{selectedOrder.order.receiver_phone}</p>
                <p className="text-on-surface-variant">{selectedOrder.order.shipping_address}</p>
                {selectedOrder.order.note && (
                  <p className="text-secondary">Ghi chú: {selectedOrder.order.note}</p>
                )}
              </div>
              <div className="space-y-1">
                <p>Ngày đặt: {formatDateTime(selectedOrder.order.created_at)}</p>
                <p>
                  Trạng thái đơn:{' '}
                  <strong>
                    {(ORDER_STATUS_INFO[selectedOrder.order.order_status] || {}).label ||
                      selectedOrder.order.order_status}
                  </strong>
                </p>
                <p>
                  Thanh toán:{' '}
                  <strong>
                    {selectedOrder.payment ? selectedOrder.payment.payment_method : 'COD'} —{' '}
                    {(
                      PAYMENT_STATUS_INFO[
                        (selectedOrder.payment && selectedOrder.payment.status) || 'unpaid'
                      ] || {}
                    ).label || 'Chưa thanh toán'}
                  </strong>
                </p>
              </div>
            </div>

            {/* Danh sách sản phẩm */}
            <div className="divide-y divide-surface-variant border border-surface-variant rounded-lg">
              {(selectedOrder.items || []).map((item) => (
                <div key={item._id} className="p-3 flex justify-between gap-4">
                  <div>
                    <p className="font-medium text-primary">{item.product_name}</p>
                    <p className="text-xs text-outline">
                      {item.sku_snapshot} × {item.quantity}
                    </p>
                  </div>
                  <p className="font-semibold">{formatPrice(item.total_price)}</p>
                </div>
              ))}
            </div>

            <div className="text-right space-y-1">
              <p>Tạm tính: {formatPrice(selectedOrder.order.sub_total)}</p>
              <p>Phí ship: {formatPrice(selectedOrder.order.shipping_fee)}</p>
              {selectedOrder.order.discount_amount > 0 && (
                <p className="text-emerald-700">
                  Giảm giá: −{formatPrice(selectedOrder.order.discount_amount)}
                </p>
              )}
              <p className="text-title-lg font-bold text-primary">
                Tổng thu: {formatPrice(selectedOrder.order.final_amount)}
              </p>
            </div>

            {/* Khu vực thao tác: chỉ render các nút chuyển trạng thái có trong NEXT_STATUSES để khóa luồng hợp lệ */}
            <div className="pt-4 border-t border-surface-variant space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-primary mr-2">Chuyển trạng thái đơn:</span>
                {(NEXT_STATUSES[selectedOrder.order.order_status] || []).length === 0 ? (
                  <span className="text-outline">
                    {selectedOrder.order.order_status === 'returned'
                      ? 'Đơn đã trả hàng / hoàn tiền, không thể thay đổi trạng thái.'
                      : selectedOrder.order.order_status === 'cancelled'
                      ? 'Đơn đã hủy, không thể thay đổi trạng thái.'
                      : 'Đơn hàng đã kết thúc'}
                  </span>
                ) : (
                  (NEXT_STATUSES[selectedOrder.order.order_status] || []).map((stKey) => {
                    // Đơn chuyển khoản chưa xác nhận thanh toán thì không được giao hàng
                    const isUnpaidBankQr =
                      stKey === 'shipping' &&
                      selectedOrder.payment &&
                      selectedOrder.payment.payment_method === 'BANK_QR' &&
                      selectedOrder.payment.status !== 'paid';
                    const isCancelDisabled = Boolean(isUnpaidBankQr);

                    return (
                      <button
                        key={stKey}
                        type="button"
                        disabled={isCancelDisabled}
                        title={
                          isCancelDisabled
                            ? 'Cần xác nhận đã nhận tiền chuyển khoản trước khi giao hàng'
                            : undefined
                        }
                        onClick={() => handleChangeOrderStatus(selectedOrder.order._id, stKey)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed ${actionButtonClass(stKey)}`}
                      >
                        {ACTION_LABELS[`${selectedOrder.order.order_status}>${stKey}`] ||
                          `→ ${(ORDER_STATUS_INFO[stKey] || {}).label || stKey}`}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Cảnh báo: đơn chuyển khoản chưa thanh toán thì chưa được giao */}
              {selectedOrder.order.order_status === 'confirmed' &&
                selectedOrder.payment &&
                selectedOrder.payment.payment_method === 'BANK_QR' &&
                selectedOrder.payment.status !== 'paid' && (
                  <p className="text-xs text-secondary">
                    Cần xác nhận đã nhận tiền chuyển khoản (BANK_QR) trước khi giao hàng.
                  </p>
                )}

              {/* Lý do trả hàng / giao thất bại */}
              {selectedOrder.order.order_status === 'returned' && selectedOrder.order.return_reason && (
                <p className="text-sm text-on-surface-variant">
                  Lý do: <strong>{selectedOrder.order.return_reason}</strong>
                </p>
              )}

              {/* Cập nhật thanh toán: COD tự động theo trạng thái đơn; BANK_QR chỉ xác nhận khi đơn còn chờ/đã xác nhận */}
              {selectedOrder.payment && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-primary mr-2">Cập nhật thanh toán:</span>
                  {selectedOrder.payment.payment_method !== 'BANK_QR' ? (
                    <span className="text-outline text-xs">
                      Thanh toán COD tự động cập nhật theo trạng thái đơn hàng.
                    </span>
                  ) : !['pending', 'confirmed'].includes(selectedOrder.order.order_status) ? (
                    <span className="text-outline text-xs">
                      Trạng thái thanh toán đã khóa theo trạng thái đơn hàng.
                    </span>
                  ) : (
                    ['unpaid', 'paid'].map((ps) => (
                      <button
                        key={ps}
                        type="button"
                        disabled={selectedOrder.payment.status === ps}
                        onClick={() => handleChangePaymentStatus(selectedOrder.order._id, ps)}
                        className="px-3 py-1 rounded border border-surface-variant text-xs disabled:opacity-40 hover:border-primary"
                      >
                        {(PAYMENT_STATUS_INFO[ps] || {}).label || ps}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* === MODAL 2: TẠO / CHỈNH SỬA MÃ GIẢM GIÁ VOUCHER === */}
      <Modal
        open={voucherModalOpen}
        onClose={() => setVoucherModalOpen(false)}
        title={editingVoucherId ? 'Chỉnh Sửa Mã Giảm Giá' : 'Tạo Mã Giảm Giá Mới'}
      >
        <form onSubmit={handleSaveVoucher} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-body-sm font-medium mb-1">Mã Voucher *</label>
              <input
                type="text"
                required
                value={voucherForm.code}
                onChange={(e) =>
                  setVoucherForm({ ...voucherForm, code: e.target.value.toUpperCase() })
                }
                placeholder="VD: NMEN20"
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-body-sm font-medium mb-1">Loại giảm giá</label>
              <select
                value={voucherForm.discount_type}
                onChange={(e) => setVoucherForm({ ...voucherForm, discount_type: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              >
                <option value="percent">Phần trăm (%)</option>
                <option value="fixed">Số tiền cố định (VNĐ)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-body-sm font-medium mb-1">Mô tả ngắn *</label>
            <input
              type="text"
              required
              value={voucherForm.description}
              onChange={(e) => setVoucherForm({ ...voucherForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Giá trị giảm *</label>
              <input
                type="number"
                required
                min={1}
                value={voucherForm.discount_value}
                onChange={(e) => setVoucherForm({ ...voucherForm, discount_value: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Giảm tối đa</label>
              <input
                type="number"
                min={0}
                value={voucherForm.max_discount}
                onChange={(e) => setVoucherForm({ ...voucherForm, max_discount: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Đơn tối thiểu</label>
              <input
                type="number"
                min={0}
                value={voucherForm.min_order_value}
                onChange={(e) => setVoucherForm({ ...voucherForm, min_order_value: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Giới hạn lượt</label>
              <input
                type="number"
                min={1}
                value={voucherForm.usage_limit}
                onChange={(e) => setVoucherForm({ ...voucherForm, usage_limit: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Ngày bắt đầu</label>
              <input
                type="date"
                required
                value={voucherForm.start_date}
                onChange={(e) => setVoucherForm({ ...voucherForm, start_date: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Ngày kết thúc</label>
              <input
                type="date"
                required
                value={voucherForm.end_date}
                onChange={(e) => setVoucherForm({ ...voucherForm, end_date: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Trạng thái</label>
              <select
                value={voucherForm.status}
                onChange={(e) => setVoucherForm({ ...voucherForm, status: e.target.value })}
                className="w-full px-2.5 py-2 rounded border border-surface-variant bg-surface text-body-sm"
              >
                <option value="active">Hoạt động</option>
                <option value="disabled">Tạm khóa</option>
                <option value="expired">Hết hạn</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setVoucherModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm font-medium"
            >
              Lưu Voucher
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
