'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchApi } from '@/services/api';

// Context quản lý phiên đăng nhập riêng cho Quản trị viên (độc lập với AuthContext của khách hàng)
const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  // Kiểm tra phiên quản trị hiện tại dựa trên HttpOnly cookie nmen_admin_token
  const refreshAdmin = useCallback(async () => {
    try {
      const res = await fetchApi('/api/admin/auth/me');
      const adminData = (res.data && res.data.user) || null;
      setAdmin(adminData && adminData.role === 'admin' ? adminData : null);
    } catch (err) {
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  // Đăng nhập cổng Quản trị viên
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

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth phải được dùng bên trong AdminAuthProvider');
  }
  return ctx;
}
