'use client';

/**
 * Tên file: frontend/src/app/admin/login/page.jsx
 * Phân hệ: Phân hệ Quản trị Admin (Cổng Đăng nhập)
 * Route URL: /admin/login
 * Màn hình tương ứng trong 14 màn hình ĐATN: Cổng xác thực riêng cho Quản trị viên (truy cập 4 màn hình Admin 11/14 → 14/14)
 * API Back-end sử dụng (qua AdminAuthContext):
 *   - POST /api/admin/auth/login: Xác thực tài khoản role='admin' và cấp Cookie nmen_admin_token (Path=/api/admin)
 * Chức năng chính:
 *   - Cung cấp form đăng nhập dành riêng cho Quản trị viên (tách biệt với trang /login của Khách hàng)
 *   - Lọc tham số ?redirect= bằng getSafeAdminRedirect() để ngăn chặn Open Redirect và vòng lặp quay lại /admin/login
 *   - Nếu đã đăng nhập Admin trước đó thì tự động chuyển hướng vào Dashboard (/admin hoặc đường dẫn nội bộ hợp lệ)
 */

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useToast } from '@/contexts/ToastContext';

// === HÀM KIỂM TRA ĐƯỜNG DẪN CHUYỂN HƯỚNG AN TOÀN ===
// Tại sao cần hàm này?
// Khi người dùng bị đẩy sang `/admin/login?redirect=...`, kẻ xấu có thể sửa tham số `?redirect=https://web-gia-mao.com` (lỗi Open Redirect)
// hoặc `?redirect=/admin/login` (gây vòng lặp vô hạn).
// Hàm này chỉ chấp nhận các đường dẫn nội bộ bắt đầu bằng `/admin` và khác `/admin/login`; nếu không hợp lệ sẽ mặc định về `/admin`.
function getSafeAdminRedirect(redirectTo) {
  if (typeof redirectTo !== 'string' || redirectTo.startsWith('//')) {
    return '/admin';
  }
  const isAdminPath = redirectTo === '/admin' || redirectTo.startsWith('/admin/');
  const isLoginPath =
    redirectTo === '/admin/login' ||
    redirectTo.startsWith('/admin/login?') ||
    redirectTo.startsWith('/admin/login/');
  if (isAdminPath && !isLoginPath) {
    return redirectTo;
  }
  return '/admin';
}

// === NỘI DUNG CHÍNH TRANG ĐĂNG NHẬP ADMIN ===
// Luồng đăng nhập cổng Admin tách biệt hoàn toàn với `/login` của Khách hàng:
//   1. Form gọi `loginAdmin(email, password)` từ `AdminAuthContext` (KHÔNG dùng `AuthContext` của khách).
//   2. `AdminAuthContext` gửi `POST /api/admin/auth/login` sang Back-end.
//   3. Back-end kiểm tra tài khoản phải có `role === 'admin'`, nếu đúng thì trả về Cookie HttpOnly `nmen_admin_token` (Path=/api/admin).
//   4. Nhờ tách riêng Cookie (`nmen_admin_token` vs `nmen_token`), bạn có thể mở 2 tab trên cùng trình duyệt:
//      1 tab làm Khách mua hàng, 1 tab làm Admin duyệt đơn mà KHÔNG bị đá nhau!
function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Đọc tham số `?redirect=...` trên thanh địa chỉ và lọc an toàn trước khi sử dụng
  const redirectTo = getSafeAdminRedirect(searchParams.get('redirect') || '');

  // Lấy thông tin phiên Admin hiện tại và hàm `loginAdmin` từ AdminAuthContext
  const { admin, loading, loginAdmin } = useAdminAuth();
  const { showToast } = useToast();

  // Nhóm state quản lý form đăng nhập: email, mật khẩu, trạng thái đang gửi request và thông báo lỗi
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // useEffect: Nếu Quản trị viên đã đăng nhập sẵn từ trước (`admin !== null`), tự động đẩy thẳng vào trang đích (mặc định `/admin`)
  useEffect(() => {
    if (!loading && admin) {
      router.replace(redirectTo);
    }
  }, [admin, loading, redirectTo, router]);

  // Hàm xử lý khi bấm nút "Đăng Nhập Quản Trị"
  async function handleSubmit(e) {
    e.preventDefault(); // Chặn hành vi reload trang mặc định của form HTML
    setErrorMsg('');
    setSubmitting(true);
    try {
      // Gọi AdminAuthContext -> POST /api/admin/auth/login -> nhận Cookie HttpOnly `nmen_admin_token`
      await loginAdmin(email.trim(), password);
      showToast('Đăng nhập cổng Quản trị viên thành công!');
      // Chuyển vào trang quản trị đích và thay thế lịch sử duyệt web để không bấm Back về lại form login
      router.replace(redirectTo);
    } catch (err) {
      // Hiển thị lỗi từ Back-end (VD: sai mật khẩu, tài khoản không có quyền admin...)
      setErrorMsg(err.message || 'Đăng nhập quản trị thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4 py-12">
      <div className="max-w-md w-full bg-surface-container-lowest border border-surface-variant rounded-xl shadow-sm overflow-hidden">
        {/* === HEADER CỔNG ĐĂNG NHẬP ADMIN === */}
        <div className="bg-primary-container text-surface px-8 py-7 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-label-sm uppercase tracking-[0.22em] text-secondary-fixed">
              NMEN CMS Portal
            </span>
            <span className="text-label-sm uppercase bg-secondary-fixed text-on-secondary-fixed px-2 py-0.5 rounded">
              ADMIN
            </span>
          </div>
          <h1 className="text-headline-sm font-headline-sm">Đăng Nhập Quản Trị Viên</h1>
          <p className="text-body-sm text-outline-variant">
            Phiên quản trị hoạt động độc lập với tài khoản mua sắm của khách hàng.
          </p>
        </div>

        {/* === FORM ĐĂNG NHẬP QUẢN TRỊ VIÊN === */}
        <div className="p-8 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-error-container text-on-error-container text-body-sm">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-body-sm font-medium text-primary mb-1.5">
                Email quản trị viên
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@nmen.vn"
                className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-md"
              />
            </div>

            <div>
              <label className="block text-body-sm font-medium text-primary mb-1.5">
                Mật khẩu
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu quản trị"
                className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-md"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary text-on-primary py-3 rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Đang xác thực...' : 'Đăng Nhập Quản Trị'}
            </button>
          </form>

          {/* === CHÂN FORM: LINK QUAY VỀ TRANG KHÁCH HÀNG & GỢI Ý TÀI KHOẢN DEMO === */}
          <div className="pt-4 border-t border-surface-variant flex items-center justify-between text-body-sm">
            <Link href="/" className="text-secondary hover:underline flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Về Trang Khách Hàng</span>
            </Link>
            <span className="text-xs text-outline">Demo: admin@nmen.vn</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// === COMPONENT EXPORT CHÍNH (BỌC SUSPENSE CHO useSearchParams) ===
// Tại sao phải tách `AdminLoginContent` rồi bọc trong `<Suspense>`?
// -> Quy định bắt buộc của Next.js App Router: mọi Client Component có dùng `useSearchParams()` phải nằm trong `<Suspense>`
//    để không bị lỗi khi build production (`npm run build`).
export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
          Đang tải cổng quản trị...
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
