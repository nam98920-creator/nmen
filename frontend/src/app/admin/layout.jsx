'use client';

/**
 * Tên file: frontend/src/app/admin/layout.jsx
 * Phân hệ: Phân hệ Quản trị Admin (Layout & Bảo vệ Route)
 * Route URL: /admin/*
 * Màn hình tương ứng trong 14 màn hình ĐATN: Khung Layout & Middleware bảo vệ cho 4 màn hình Quản trị (11/14 → 14/14)
 * API Back-end sử dụng (qua AdminAuthContext):
 *   - GET /api/admin/auth/me: Kiểm tra phiên đăng nhập Quản trị viên (Cookie HttpOnly nmen_admin_token, Path=/api/admin)
 * Chức năng chính:
 *   - Bọc toàn bộ nhánh /admin bằng AdminAuthProvider (tách biệt hoàn toàn với phiên Khách hàng)
 *   - AdminGuard: Cho phép truy cập /admin/login không cần đăng nhập; các trang quản trị khác nếu chưa đăng nhập sẽ tự chuyển về /admin/login?redirect=...
 *   - Hiển thị thanh điều hướng AdminSidebar cố định bên trái và vùng nội dung chính bên phải
 */

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AdminAuthProvider, useAdminAuth } from '@/contexts/AdminAuthContext';
import AdminSidebar from '@/components/AdminSidebar';

// === COMPONENT BẢO VỆ ROUTE (ADMIN GUARD) ===
// Component này hoạt động như "người gác cổng" cho toàn bộ các trang nằm trong thư mục `/admin/*`.
// Cơ chế chặn khách hàng thường gõ thẳng URL `/admin` (hoặc `/admin/orders`, `/admin/products`...):
//   - Dùng `useAdminAuth()` để lấy thông tin phiên Admin từ Cookie `nmen_admin_token` (hoàn toàn tách biệt với Cookie `nmen_token` của khách hàng).
//   - Nếu người dùng chưa đăng nhập Admin (hoặc đang đăng nhập tài khoản khách hàng thường -> `admin` vẫn là `null`),
//     `AdminGuard` sẽ KHÔNG render nội dung quản trị mà lập tức đẩy về `/admin/login`.
//   - Ngoại lệ duy nhất: chính trang `/admin/login` được cho qua để hiển thị form đăng nhập.
function AdminGuard({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  // `admin`: thông tin tài khoản Admin hiện tại (null nếu chưa đăng nhập admin)
  // `loading`: true khi AdminAuthContext đang gọi GET /api/admin/auth/me để kiểm tra cookie
  const { admin, loading } = useAdminAuth();

  // Kiểm tra xem người dùng có đang đứng ở đúng trang đăng nhập Admin hay không
  const isLoginPage = pathname === '/admin/login';

  // useEffect theo dõi trạng thái xác thực: chạy lại mỗi khi `loading`, `admin` hoặc `pathname` thay đổi
  useEffect(() => {
    // Chỉ chuyển hướng khi: (1) KHÔNG phải trang login, (2) đã kiểm tra xong cookie (!loading), và (3) không có phiên admin (!admin)
    if (!isLoginPage && !loading && !admin) {
      // Nếu người dùng cố vào trang con (VD: /admin/orders), đính kèm `?redirect=/admin/orders`
      // để sau khi đăng nhập thành công sẽ tự đưa quay lại đúng trang đó
      const target =
        pathname && pathname.startsWith('/admin') && pathname !== '/admin'
          ? `/admin/login?redirect=${encodeURIComponent(pathname)}`
          : '/admin/login';
      // Dùng router.replace (thay vì push) để người dùng bấm nút Back trình duyệt không bị quay ngược lại trang bị chặn
      router.replace(target);
    }
  }, [isLoginPage, admin, loading, pathname, router]);

  // Nếu đang ở trang `/admin/login` -> hiển thị thẳng form đăng nhập, không bọc AdminSidebar
  if (isLoginPage) {
    return children;
  }

  // Bước chờ 1: Đang gọi API kiểm tra Cookie `nmen_admin_token` từ Back-end (tránh nháy giao diện Admin trước khi biết kết quả)
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
        Đang kiểm tra phiên quản trị...
      </div>
    );
  }

  // Bước chờ 2: Đã xác định không có quyền Admin -> hiển thị màn hình chờ trong tích tắc trước khi `router.replace` chuyển sang `/admin/login`
  if (!admin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
        Đang chuyển hướng đến cổng đăng nhập Quản trị...
      </div>
    );
  }

  // Hợp lệ (đã có `admin`): Render khung giao diện quản trị gồm Sidebar bên trái + nội dung trang con bên phải
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      {/* === SIDEBAR MENU QUẢN TRỊ === */}
      <AdminSidebar />
      {/* === VÙNG NỘI DUNG TRANG QUẢN TRỊ === */}
      <main className="flex-1 p-5 sm:p-8 overflow-x-hidden">{children}</main>
    </div>
  );
}

// === LAYOUT GỐC CHO TOÀN BỘ NHÁNH /admin/* ===
// Bọc `AdminAuthProvider` ở ngoài cùng để `AdminGuard` và tất cả trang con bên trong đều gọi được hook `useAdminAuth()`
export default function AdminLayout({ children }) {
  return (
    <AdminAuthProvider>
      <AdminGuard>{children}</AdminGuard>
    </AdminAuthProvider>
  );
}
