'use client';

/**
 * Tên file: frontend/src/app/(store)/profile/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /profile
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 09/14 — Tài khoản Cá nhân, Theo dõi Đơn hàng & Đánh giá
 * API Back-end sử dụng:
 *   - GET /api/orders/my: Lấy danh sách đơn hàng của khách hàng đang đăng nhập (có lọc theo trạng thái)
 *   - PATCH /api/orders/:id/cancel: Hủy đơn hàng ở trạng thái pending kèm lý do hủy và hoàn tồn kho SKU
 *   - POST /api/reviews: Gửi đánh giá sản phẩm (1-5 sao + nhận xét) cho đơn hàng đã hoàn thành (completed)
 *   - PUT /api/profile & PATCH /api/profile/password: Cập nhật hồ sơ cá nhân & đổi mật khẩu
 *   - GET /api/notifications & PATCH /api/notifications/read-all: Xem thông báo trạng thái đơn và đánh dấu đã đọc
 * Chức năng chính:
 *   - Theo dõi đơn hàng theo 6 tab trạng thái, xem chi tiết/QR, hủy đơn pending qua Modal
 *   - Đánh giá từng sản phẩm chưa đánh giá trong đơn hoàn thành qua Modal
 *   - Quản lý thông tin cá nhân, đổi mật khẩu, xem thông báo và đăng xuất
 */

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import Modal from '@/components/Modal';
import {
  fetchApi,
  formatPrice,
  formatDateTime,
  ORDER_STATUS_INFO,
  PAYMENT_STATUS_INFO,
} from '@/services/api';

// Danh sách tab lọc trạng thái đơn hàng của khách hàng
const ORDER_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending', label: 'Chờ xác nhận' },
  { key: 'confirmed', label: 'Đã xác nhận' },
  { key: 'shipping', label: 'Đang giao' },
  { key: 'completed', label: 'Hoàn thành' },
  { key: 'cancelled', label: 'Đã hủy' },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, setUser, logout } = useAuth();
  const { showToast } = useToast();

  // State chuyển tab sidebar (orders | profile | notifications) và lọc trạng thái đơn
  const [activeTab, setActiveTab] = useState('orders');
  const [statusFilter, setStatusFilter] = useState('all');

  // State danh sách đơn hàng và danh sách thông báo
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);

  // Hồ sơ & Đổi mật khẩu
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  // Modal Hủy đơn
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Modal Đánh giá
  const [reviewTarget, setReviewTarget] = useState(null); // { order_id, product_id, product_name }
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Bảo vệ route /profile: chưa đăng nhập thì chuyển về /login?redirect=/profile; đồng bộ form hồ sơ khi có user
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/profile');
    }
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
    }
  }, [user, authLoading, router]);

  // Tải danh sách đơn hàng của tài khoản hiện tại theo bộ lọc trạng thái
  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const q = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await fetchApi(`/api/orders/my${q}`);
      setOrders(res.data || []);
    } catch (err) {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [statusFilter]);

  // Tải danh sách thông báo cá nhân (cập nhật trạng thái đơn hàng, hủy đơn...)
  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetchApi('/api/notifications');
      const list = (res.data && res.data.notifications) || (Array.isArray(res.data) ? res.data : []);
      setNotifications(list);
    } catch (err) {
      setNotifications([]);
    }
  }, []);

  // Tự động tải đơn hàng và thông báo khi đã xác thực người dùng
  useEffect(() => {
    if (user) {
      loadOrders();
      loadNotifications();
    }
  }, [user, loadOrders, loadNotifications]);

  // Cập nhật họ tên, SĐT, địa chỉ mặc định của khách hàng
  async function handleUpdateProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetchApi('/api/profile', {
        method: 'PUT',
        body: { full_name: fullName, phone, address },
      });
      setUser(res.data);
      showToast('Cập nhật hồ sơ thành công!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  // Đổi mật khẩu (kiểm tra tối thiểu 8 ký tự và khớp xác nhận trước khi gửi API)
  async function handleChangePassword(e) {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('Mật khẩu mới phải từ 8 ký tự trở lên', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Mật khẩu xác nhận không khớp', 'error');
      return;
    }
    setSavingPass(true);
    try {
      await fetchApi('/api/profile/password', {
        method: 'PATCH',
        body: { current_password: currentPassword, new_password: newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Đổi mật khẩu thành công!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingPass(false);
    }
  }

  // Xác nhận hủy đơn hàng đang pending và tải lại đơn hàng + thông báo (Back-end sẽ hoàn lại tồn kho SKU)
  async function handleConfirmCancel(e) {
    e.preventDefault();
    if (!cancelModalOrder) return;
    setCancelling(true);
    try {
      await fetchApi(`/api/orders/${cancelModalOrder._id}/cancel`, {
        method: 'PATCH',
        body: { cancel_reason: cancelReason.trim() || 'Khách hàng thay đổi nhu cầu' },
      });
      showToast('Đã hủy đơn hàng và hoàn lại tồn kho');
      setCancelModalOrder(null);
      setCancelReason('');
      loadOrders();
      loadNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCancelling(false);
    }
  }

  // Mở Modal đánh giá sản phẩm cho đơn hàng đã hoàn thành
  function openReviewModal(target) {
    setReviewRating(5);
    setReviewComment('');
    setReviewTarget(target);
  }

  // Đóng và reset form Modal đánh giá
  function closeReviewModal() {
    setReviewTarget(null);
    setReviewRating(5);
    setReviewComment('');
  }

  // Gửi đánh giá sản phẩm (1-5 sao + nhận xét) lên Back-end
  async function handleSubmitReview(e) {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      await fetchApi('/api/reviews', {
        method: 'POST',
        body: {
          order_id: reviewTarget.order_id,
          product_id: reviewTarget.product_id,
          rating: reviewRating,
          comment: reviewComment.trim(),
        },
      });
      showToast('Cảm ơn bạn đã gửi đánh giá sản phẩm!');
      closeReviewModal();
      loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  }

  // Đánh dấu toàn bộ thông báo của khách hàng là đã đọc
  async function handleReadAllNotifications() {
    try {
      await fetchApi('/api/notifications/read-all', { method: 'PATCH' });
      loadNotifications();
      showToast('Đã đánh dấu tất cả thông báo là đã đọc');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  if (authLoading || !user) {
    return <div className="py-16 text-center text-outline">Đang tải thông tin tài khoản...</div>;
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* === SIDEBAR ĐIỀU HƯỚNG TÀI KHOẢN CÁ NHÂN === */}
        {/* Sidebar Cá nhân */}
        <aside className="lg:col-span-3">
          <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-surface-variant">
              <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-semibold text-title-lg">
                {(user.full_name || 'N').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-title-md text-primary truncate">{user.full_name}</p>
                <p className="text-body-sm text-outline truncate">{user.email}</p>
              </div>
            </div>

            <nav className="space-y-1">
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-body-sm transition-colors ${
                  activeTab === 'orders'
                    ? 'bg-primary text-on-primary font-medium'
                    : 'text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
                <span>Đơn hàng của tôi</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-body-sm transition-colors ${
                  activeTab === 'profile'
                    ? 'bg-primary text-on-primary font-medium'
                    : 'text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">person</span>
                <span>Hồ sơ &amp; Đổi mật khẩu</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-body-sm transition-colors ${
                  activeTab === 'notifications'
                    ? 'bg-primary text-on-primary font-medium'
                    : 'text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[18px]">notifications</span>
                  <span>Thông báo</span>
                </span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[10px] rounded-full bg-secondary text-on-secondary font-bold">
                    {unreadCount}
                  </span>
                )}
              </button>

              <Link
                href="/wishlist"
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-body-sm text-on-surface hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[18px]">favorite</span>
                <span>Sản phẩm yêu thích</span>
              </Link>

              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-body-sm text-error hover:bg-error-container/40"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span>Đăng xuất</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* === NỘI DUNG CHÍNH THEO TAB ĐANG CHỌN === */}
        {/* Nội dung chính */}
        <div className="lg:col-span-9">
          {/* === TAB 1: THEO DÕI ĐƠN HÀNG & HỦY ĐƠN / ĐÁNH GIÁ === */}
          {/* TAB 1: ĐƠN HÀNG */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-headline-sm font-headline-sm text-primary">
                  Theo Dõi Đơn Hàng
                </h1>
              </div>

              {/* Filter trạng thái */}
              <div className="flex flex-wrap gap-2 border-b border-surface-variant pb-3">
                {ORDER_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setStatusFilter(t.key)}
                    className={`px-3.5 py-1.5 rounded-lg text-body-sm transition-colors ${
                      statusFilter === t.key
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-lowest border border-surface-variant text-on-surface hover:border-primary'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {ordersLoading ? (
                <div className="py-12 text-center text-outline">Đang tải danh sách đơn hàng...</div>
              ) : orders.length === 0 ? (
                <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-12 text-center space-y-3">
                  <p className="text-body-md text-outline">Chưa có đơn hàng nào ở trạng thái này.</p>
                  <Link
                    href="/products"
                    className="inline-block px-5 py-2.5 bg-primary text-on-primary rounded-lg text-label-md uppercase"
                  >
                    Mua sắm ngay
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const st = ORDER_STATUS_INFO[order.order_status] || {
                      label: order.order_status,
                      className: 'bg-surface-container',
                    };
                    const paySt =
                      (order.payment && PAYMENT_STATUS_INFO[order.payment.status]) || null;
                    const canShowQr =
                      order.payment &&
                      order.payment.payment_method === 'BANK_QR' &&
                      order.payment.status === 'unpaid' &&
                      order.order_status !== 'cancelled';

                    return (
                      <div
                        key={order._id}
                        className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-variant">
                          <div>
                            <span className="font-bold text-primary">{order.order_code}</span>
                            <span className="text-body-sm text-outline ml-3">
                              {formatDateTime(order.created_at)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {paySt && (
                              <span className={`px-2.5 py-0.5 rounded text-label-sm ${paySt.className}`}>
                                {order.payment.payment_method} · {paySt.label}
                              </span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded text-label-sm ${st.className}`}>
                              {st.label}
                            </span>
                          </div>
                        </div>

                        {/* Danh sách sản phẩm trong đơn */}
                        <div className="space-y-2.5">
                          {(order.items || []).map((item) => (
                            <div
                              key={item._id}
                              className="flex flex-wrap items-center justify-between gap-3 text-body-sm"
                            >
                              <div>
                                <p className="font-medium text-primary">{item.product_name}</p>
                                <p className="text-outline">
                                  {item.sku_snapshot} × {item.quantity}
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-semibold text-primary">
                                  {formatPrice(item.total_price)}
                                </span>
                                {order.order_status === 'completed' && !item.is_reviewed && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openReviewModal({
                                        order_id: order._id,
                                        product_id:
                                          (item.product_id && item.product_id._id) ||
                                          item.product_id,
                                        product_name: item.product_name,
                                      })
                                    }
                                    className="px-3 py-1 rounded border border-secondary text-secondary hover:bg-secondary hover:text-on-secondary text-label-sm uppercase transition-colors"
                                  >
                                    Đánh giá
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="pt-3 border-t border-surface-variant flex flex-wrap items-center justify-between gap-3">
                          <div className="text-body-sm text-outline">
                            Người nhận: <strong className="text-primary">{order.receiver_name}</strong>{' '}
                            ({order.receiver_phone})
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-title-md font-bold text-primary">
                              Tổng: {formatPrice(order.final_amount)}
                            </span>
                            <Link
                              href={`/order-success?id=${order._id}`}
                              className="px-3.5 py-1.5 rounded-lg border border-surface-variant text-body-sm hover:border-primary"
                            >
                              {canShowQr ? 'Chi tiết / QR' : 'Chi tiết'}
                            </Link>
                            {order.order_status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => setCancelModalOrder(order)}
                                className="px-3.5 py-1.5 rounded-lg border border-error text-error text-body-sm hover:bg-error hover:text-on-error transition-colors"
                              >
                                Hủy đơn
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* === TAB 2: CẬP NHẬT HỒ SƠ & ĐỔI MẬT KHẨU === */}
          {/* TAB 2: HỒ SƠ & ĐỔI MẬT KHẨU */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
                <h2 className="text-title-lg text-primary border-b border-surface-variant pb-3">
                  Thông Tin Cá Nhân
                </h2>
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-body-sm font-medium text-primary mb-1">
                        Họ và tên
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-body-sm font-medium text-primary mb-1">
                        Số điện thoại
                      </label>
                      <input
                        type="text"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-body-sm font-medium text-primary mb-1">
                      Địa chỉ mặc định
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-6 py-2.5 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-wider disabled:opacity-50"
                  >
                    {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </form>
              </div>

              <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
                <h2 className="text-title-lg text-primary border-b border-surface-variant pb-3">
                  Đổi Mật Khẩu
                </h2>
                <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                  <div>
                    <label className="block text-body-sm font-medium text-primary mb-1">
                      Mật khẩu hiện tại
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-body-sm font-medium text-primary mb-1">
                      Mật khẩu mới (tối thiểu 8 ký tự)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-body-sm font-medium text-primary mb-1">
                      Xác nhận mật khẩu mới
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPass}
                    className="px-6 py-2.5 bg-secondary text-on-secondary rounded-lg text-label-md uppercase tracking-wider disabled:opacity-50"
                  >
                    {savingPass ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* === TAB 3: DANH SÁCH THÔNG BÁO === */}
          {/* TAB 3: THÔNG BÁO */}
          {activeTab === 'notifications' && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-surface-variant pb-3">
                <h2 className="text-title-lg text-primary">Thông Báo Của Bạn</h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleReadAllNotifications}
                    className="text-body-sm text-secondary hover:underline"
                  >
                    Đánh dấu tất cả đã đọc
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <p className="text-body-sm text-outline py-6 text-center">Chưa có thông báo nào.</p>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div
                      key={n._id}
                      className={`p-4 rounded-lg border ${
                        n.is_read
                          ? 'border-surface-variant bg-surface'
                          : 'border-secondary bg-secondary-fixed/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-primary text-body-md">{n.title}</p>
                        <span className="text-body-sm text-outline">
                          {formatDateTime(n.created_at)}
                        </span>
                      </div>
                      <p className="text-body-sm text-on-surface-variant mt-1">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* === MODAL HỦY ĐƠN HÀNG (KÈM LÝ DO HỦY) === */}
      {/* Modal Hủy đơn hàng */}
      <Modal
        open={Boolean(cancelModalOrder)}
        onClose={() => setCancelModalOrder(null)}
        title={`Hủy đơn hàng ${cancelModalOrder ? cancelModalOrder.order_code : ''}`}
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4">
          <p className="text-body-sm text-on-surface-variant">
            Bạn có chắc muốn hủy đơn hàng này? Số lượng sản phẩm trong đơn sẽ được hoàn lại vào kho.
          </p>
          <div>
            <label className="block text-body-sm font-medium text-primary mb-1">
              Lý do hủy đơn
            </label>
            <textarea
              rows={3}
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="VD: Muốn đổi size khác, thay đổi địa chỉ nhận..."
              className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCancelModalOrder(null)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={cancelling}
              className="px-5 py-2 rounded-lg bg-error text-on-error text-body-sm font-medium disabled:opacity-50"
            >
              {cancelling ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
            </button>
          </div>
        </form>
      </Modal>

      {/* === MODAL ĐÁNH GIÁ SẢN PHẨM (SAO & NHẬN XÉT) === */}
      {/* Modal Đánh giá sản phẩm */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={closeReviewModal}
        title="Đánh Giá Sản Phẩm"
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <p className="text-body-sm font-medium text-primary">
            {reviewTarget && reviewTarget.product_name}
          </p>
          <div>
            <label className="block text-body-sm font-medium text-primary mb-1.5">
              Chọn số sao đánh giá
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className="p-1"
                >
                  <span
                    className={`material-symbols-outlined text-[28px] ${
                      star <= reviewRating ? 'text-secondary' : 'text-outline-variant'
                    }`}
                    style={{
                      fontVariationSettings: star <= reviewRating ? "'FILL' 1" : "'FILL' 0",
                    }}
                  >
                    star
                  </span>
                </button>
              ))}
              <span className="text-body-sm text-outline ml-2">{reviewRating}/5 sao</span>
            </div>
          </div>

          <div>
            <label className="block text-body-sm font-medium text-primary mb-1">
              Nhận xét của bạn
            </label>
            <textarea
              rows={3}
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Chất liệu vải, phom dáng, giao hàng..."
              className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={closeReviewModal}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submittingReview}
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm font-medium disabled:opacity-50"
            >
              {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
