'use client';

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
        Đang kiểm tra phiên quản trị...
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-outline">
        Đang chuyển hướng đến cổng đăng nhập Quản trị...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      <AdminSidebar />
      <main className="flex-1 p-5 sm:p-8 overflow-x-hidden">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }) {
  return (
    <AdminAuthProvider>
      <AdminGuard>{children}</AdminGuard>
    </AdminAuthProvider>
  );
}
