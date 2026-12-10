/**
 * Tên file: contexts/AdminAuthContext.jsx
 * Phân hệ: Context / Quản lý xác thực Quản trị viên (Admin Portal)
 * Màn hình tương ứng trong báo cáo ĐATN: Toàn bộ phân hệ Quản trị (/admin/*) và Đăng nhập Admin (/admin/login)
 * Vai trò chính:
 *   - Duy trì trạng thái đăng nhập tách biệt cho Quản trị viên (không dùng chung session với Khách hàng).
 *   - Tự động kiểm tra phiên quản trị qua HttpOnly Cookie `nmen_admin_token` khi tải trang.
 *   - Cung cấp các hàm `loginAdmin`, `logoutAdmin`, `refreshAdmin` cho các trang và component quản trị.
 * API liên quan: GET /api/admin/auth/me, POST /api/admin/auth/login, POST /api/admin/auth/logout.
 */
'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchApi } from '@/services/api';

// Context quản lý phiên đăng nhập riêng cho Quản trị viên (độc lập với AuthContext của khách hàng)
const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  // State lưu thông tin tài khoản Admin đang đăng nhập (null nếu chưa đăng nhập)
  const [admin, setAdmin] = useState(null);
  // State đánh dấu đang kiểm tra phiên đăng nhập ban đầu để tránh nháy redirect
  const [loading, setLoading] = useState(true);

  // Kiểm tra phiên quản trị hiện tại dựa trên HttpOnly cookie nmen_admin_token
  const refreshAdmin = useCallback(async () => {
    try {
      const res = await fetchApi('/api/admin/auth/me');
      const adminData = (res.data && res.data.user) || null;
      // Chỉ chấp nhận tài khoản có vai trò 'admin'
      setAdmin(adminData && adminData.role === 'admin' ? adminData : null);
    } catch (err) {
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Tự động kiểm tra phiên Admin ngay khi Provider được mount
  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  // Đăng nhập cổng Quản trị viên (gọi API và cập nhật state `admin`)
  async function loginAdmin(email, password) {
    const res = await fetchApi('/api/admin/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    const adminData = (res.data && res.data.user) || null;
    setAdmin(adminData && adminData.role === 'admin' ? adminData : null);
    return adminData;
  }

  // Đăng xuất chỉ xóa phiên Quản trị, không ảnh hưởng phiên mua hàng của khách
  async function logoutAdmin() {
    try {
      await fetchApi('/api/admin/auth/logout', { method: 'POST' });
    } catch (err) {
      // Bỏ qua lỗi mạng nếu phiên quản trị đã hết hạn trước đó
    }
    setAdmin(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/admin/login';
    }
  }

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        refreshAdmin,
        loginAdmin,
        logoutAdmin,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

/** Custom hook để các component quản trị truy cập nhanh AdminAuthContext */
export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth phải được dùng bên trong AdminAuthProvider');
  }
  return ctx;
}
