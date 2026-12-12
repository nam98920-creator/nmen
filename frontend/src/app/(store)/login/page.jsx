'use client';

/**
 * Tên file: frontend/src/app/(store)/login/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /login
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 06/14 — Đăng nhập & Đăng ký Thành viên
 * API Back-end sử dụng (qua AuthContext):
 *   - POST /api/auth/login: Đăng nhập tài khoản khách hàng (lưu JWT trong HttpOnly Cookie)
 *   - POST /api/auth/register: Đăng ký tài khoản khách hàng mới
 * Chức năng chính:
 *   - Chuyển đổi giữa 2 tab Đăng Nhập và Đăng Ký Thành Viên
 *   - Kiểm tra độ dài mật khẩu (>= 8 ký tự), khớp mật khẩu xác nhận trước khi gửi đăng ký
 *   - Ngăn chặn lỗ hổng Open Redirect và không cho chuyển hướng sang /admin bằng hàm getSafeRedirectTarget()
 */

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

// Hàm kiểm tra đường dẫn chuyển hướng an toàn sau khi đăng nhập (`getSafeRedirectTarget`):
// - Chống lỗ hổng Open Redirect: nếu kẻ xấu gửi link `/login?redirect=https://web-gia-mao.com` hoặc `//web-gia-mao.com`,
//   điều kiện `startsWith('/') && !startsWith('//')` sẽ chặn lại và đẩy về trang chủ `/`.
// - Chặn chuyển nhầm sang `/admin`: trang `/login` này chỉ dành cho Khách hàng (Storefront),
//   nên nếu `redirectTo` trỏ vào `/admin` cũng tự động đưa về `/`.
function getSafeRedirectTarget(redirectTo) {
  const isSafeInternalPath =
    typeof redirectTo === 'string' && redirectTo.startsWith('/') && !redirectTo.startsWith('//');

  if (isSafeInternalPath && redirectTo !== '/admin' && !redirectTo.startsWith('/admin/')) {
    return redirectTo;
  }

  return '/';
}

// Tách riêng `LoginContent` để bọc trong `<Suspense>` ở cuối file (bắt buộc khi dùng `useSearchParams` trong Next.js)
function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Lấy tham số ?redirect=... trên URL (VD: khi khách vào /checkout chưa đăng nhập sẽ bị đẩy về /login?redirect=/checkout)
  const redirectTo = searchParams.get('redirect') || '';

  const { user, login, register } = useAuth();
  const { showToast } = useToast();

  // Nhóm state điều khiển giao diện:
  // - tab: 'login' (hiện Form Đăng Nhập) hoặc 'register' (hiện Form Đăng Ký Thành Viên)
  // - submitting: khóa nút submit khi đang gọi API tránh bấm đúp
  // - errorMsg: hiển thị khung thông báo lỗi ngay phía trên form
  const [tab, setTab] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form Đăng nhập
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Form Đăng ký
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // Nếu khách hàng đã đăng nhập thì tự động điều hướng về trang đích an toàn
  useEffect(() => {
    if (user) {
      router.replace(getSafeRedirectTarget(redirectTo));
    }
  }, [user, redirectTo, router]);

  // Xử lý submit form Đăng nhập khách hàng
  async function handleLoginSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await login(loginEmail.trim(), loginPassword);
      showToast('Đăng nhập thành công!');
      router.push(getSafeRedirectTarget(redirectTo));
    } catch (err) {
      setErrorMsg(err.message || 'Đăng nhập thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  // Xử lý submit form Đăng ký tài khoản thành viên mới
  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (regPassword.length < 8) {
      setErrorMsg('Mật khẩu phải có ít nhất 8 ký tự');
      return;
    }
    if (regPassword !== regConfirm) {
      setErrorMsg('Mật khẩu xác nhận không khớp');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        address: regAddress.trim(),
        password: regPassword,
      });
      showToast('Đăng ký tài khoản thành công!');
      router.push(getSafeRedirectTarget(redirectTo));
    } catch (err) {
      setErrorMsg(err.message || 'Đăng ký thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-surface-container-lowest border border-surface-variant rounded-xl overflow-hidden shadow-sm">
        {/* === CỘT GIỚI THIỆU & TÀI KHOẢN DEMO === */}
        {/* Cột giới thiệu bên trái */}
        <div className="lg:col-span-5 bg-primary-container text-surface p-8 sm:p-10 flex flex-col justify-between">
          <div className="space-y-4">
            <span className="text-label-sm uppercase tracking-[0.2em] text-secondary-fixed">
              NMEN Membership
            </span>
            <h1 className="text-headline-md font-headline-md leading-snug">
              Trải Nghiệm Mua Sắm Dành Riêng Cho Quý Ông
            </h1>
            <p className="text-body-sm text-outline-variant leading-relaxed">
              Đăng nhập để theo dõi trạng thái đơn hàng trực tuyến, lưu sản phẩm yêu thích và nhận
              các mã ưu đãi thành viên hằng tháng.
            </p>
          </div>

          <div className="pt-8 mt-8 border-t border-tertiary-container space-y-2 text-body-sm text-outline-variant">
            <p className="text-secondary-fixed font-medium">Tài khoản demo (môi trường học tập):</p>
            <p>Khách hàng: khachhang@nmen.vn / Nmen@2026</p>
            <p className="pt-1">
              <Link href="/admin/login" className="text-secondary-fixed hover:underline">
                Đăng nhập cổng Quản trị viên →
              </Link>
            </p>
          </div>
        </div>

        {/* === CỘT FORM ĐĂNG NHẬP / ĐĂNG KÝ === */}
        {/* Cột Form bên phải */}
        <div className="lg:col-span-7 p-8 sm:p-10">
          {/* === THANH CHUYỂN TAB ĐĂNG NHẬP / ĐĂNG KÝ === */}
          {/* Tabs */}
          <div className="flex border-b border-surface-variant mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg('');
              }}
              className={`pb-3 px-4 text-title-md border-b-2 transition-colors ${
                tab === 'login'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-outline hover:text-primary'
              }`}
            >
              Đăng Nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg('');
              }}
              className={`pb-3 px-4 text-title-md border-b-2 transition-colors ${
                tab === 'register'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-outline hover:text-primary'
              }`}
            >
              Đăng Ký Thành Viên
            </button>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-error-container text-on-error-container text-body-sm">
              {errorMsg}
            </div>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {/* === PHẦN 1: FORM ĐĂNG NHẬP KHÁCH HÀNG === */}
              <div>
                <label className="block text-body-sm font-medium text-primary mb-1.5">
                  Email đăng nhập
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="khachhang@nmen.vn"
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
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-md"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-primary text-on-primary py-3 rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-50 transition-colors mt-2"
              >
                {submitting ? 'Đang xử lý...' : 'Đăng Nhập'}
              </button>

              <p className="text-center text-body-sm text-outline pt-2">
                Chưa có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => setTab('register')}
                  className="text-secondary font-semibold hover:underline"
                >
                  Đăng ký ngay
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {/* === PHẦN 2: FORM ĐĂNG KÝ THÀNH VIÊN MỚI === */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-body-sm font-medium text-primary mb-1">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                  />
                </div>
                <div>
                  <label className="block text-body-sm font-medium text-primary mb-1">
                    Số điện thoại *
                  </label>
                  <input
                    type="text"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="email@domain.com"
                  className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                />
              </div>

              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">
                  Địa chỉ nhận hàng mặc định
                </label>
                <input
                  type="text"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                  className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-body-sm font-medium text-primary mb-1">
                    Mật khẩu (từ 8 ký tự) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự"
                    className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                  />
                </div>
                <div>
                  <label className="block text-body-sm font-medium text-primary mb-1">
                    Nhập lại mật khẩu *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Xác nhận mật khẩu"
                    className="w-full px-3.5 py-2 rounded-lg border border-surface-variant bg-surface focus:outline-none focus:border-primary text-body-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-primary text-on-primary py-3 rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Đang tạo tài khoản...' : 'Đăng Ký Tài Khoản'}
              </button>

              <p className="text-center text-body-sm text-outline">
                Đã có tài khoản?{' '}
                <Link href="/login" onClick={() => setTab('login')} className="text-secondary font-semibold">
                  Đăng nhập
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// Export trang chính bọc Suspense để sử dụng useSearchParams an toàn
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-outline">Đang tải...</div>}>
      <LoginContent />
    </Suspense>
  );
}
