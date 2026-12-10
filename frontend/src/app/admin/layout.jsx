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

// Bảo vệ các trang con của /admin; riêng trang /admin/login được phép truy cập trực tiếp
function AdminGuard({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { admin, loading } = useAdminAuth();

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    // Nếu chưa có phiên quản trị, chuyển hướng về cổng /admin/login kèm đường dẫn cần quay lại
    if (!isLoginPage && !loading && !admin) {
      const target =
        pathname && pathname.startsWith('/admin') && pathname !== '/admin'
          ? `/admin/login?redirect=${encodeURIComponent(pathname)}`
          : '/admin/login';
      router.replace(target);
    }
  }, [isLoginPage, admin, loading, pathname, router]);

  if (isLoginPage) {
    return children;
  }

  // Trạng thái đang kiểm tra phiên đăng nhập từ Cookie
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
        Đang kiểm tra phiên quản trị...
      </div>
    );
  }

  // Chờ điều hướng khi chưa có tài khoản admin hợp lệ
  if (!admin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
        Đang chuyển hướng đến cổng đăng nhập Quản trị...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      {/* === SIDEBAR MENU QUẢN TRỊ === */}
      <AdminSidebar />
      {/* === VÙNG NỘI DUNG TRANG QUẢN TRỊ === */}
      <main className="flex-1 p-5 sm:p-8 overflow-x-hidden">{children}</main>
    </div>
  );
}

// Layout gốc cho toàn bộ route /admin/*
export default function AdminLayout({ children }) {
  return (
    <AdminAuthProvider>
      <AdminGuard>{children}</AdminGuard>
    </AdminAuthProvider>
  );
}
