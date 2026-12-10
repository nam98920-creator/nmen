/**
 * Tên file: contexts/AuthContext.jsx
 * Phân hệ: Context / Quản lý xác thực Khách hàng & Danh sách yêu thích (Storefront)
 * Màn hình tương ứng trong báo cáo ĐATN: Toàn bộ các màn hình Storefront (Header, Đăng nhập, Đăng ký, Hồ sơ, Yêu thích, Sản phẩm)
 * Vai trò chính:
 *   - Quản lý thông tin khách hàng đang đăng nhập qua HttpOnly Cookie.
 *   - Đồng bộ danh sách ID sản phẩm yêu thích (`wishlistIds`) để hiển thị badge trên Header và nút tim trên ProductCard.
 *   - Cung cấp các phương thức `login`, `register`, `logout`, `refreshUser`, `toggleWishlist`, `loadWishlist`.
 * API liên quan: GET /api/auth/me, POST /api/auth/login, POST /api/auth/register, POST /api/auth/logout, GET /api/wishlist, POST /api/wishlist/:productId.
 */
'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchApi } from '@/services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Thông tin tài khoản khách hàng hiện tại (null nếu chưa đăng nhập)
  const [user, setUser] = useState(null);
  // Trạng thái đang tải thông tin phiên đăng nhập ban đầu
  const [loading, setLoading] = useState(true);
  // Mảng chuỗi ID các sản phẩm người dùng đã thêm vào mục Yêu thích
  const [wishlistIds, setWishlistIds] = useState([]);

  /** Tải danh sách sản phẩm yêu thích của người dùng và trích xuất mảng productId dạng chuỗi */
  const loadWishlist = useCallback(async () => {
    try {
      const res = await fetchApi('/api/wishlist');
      const items = Array.isArray(res.data) ? res.data : [];
      const ids = items
        .map((item) => (item.product && item.product._id) || (item.product_id && item.product_id._id) || item.product_id)
        .filter(Boolean)
        .map(String);
      setWishlistIds(ids);
    } catch (err) {
      setWishlistIds([]);
    }
  }, []);

  /** Kiểm tra phiên đăng nhập khách hàng hiện tại và đồng bộ wishlist nếu đã đăng nhập */
  const refreshUser = useCallback(async () => {
    try {
      const res = await fetchApi('/api/auth/me');
      const userData = (res.data && res.data.user) || null;
      setUser(userData);
      if (userData) {
        await loadWishlist();
      } else {
        setWishlistIds([]);
      }
    } catch (err) {
      setUser(null);
      setWishlistIds([]);
    } finally {
      setLoading(false);
    }
  }, [loadWishlist]);

  // Gọi kiểm tra phiên người dùng ngay khi StoreLayout mount
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  /** Đăng nhập khách hàng bằng email và mật khẩu, sau đó nạp danh sách yêu thích */
  async function login(email, password) {
    const res = await fetchApi('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    const userData = (res.data && res.data.user) || null;
    setUser(userData);
    await loadWishlist();
    return userData;
  }

  /** Đăng ký tài khoản mới và tự động cập nhật trạng thái đã đăng nhập */
  async function register(payload) {
    const res = await fetchApi('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    const userData = (res.data && res.data.user) || null;
    setUser(userData);
    setWishlistIds([]);
    return userData;
  }

  /** Đăng xuất tài khoản khách hàng, xóa state cục bộ và điều hướng về trang /login */
  async function logout() {
    try {
      await fetchApi('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      // Bỏ qua lỗi mạng nếu phiên đã hết hạn trước đó
    }
    setUser(null);
    setWishlistIds([]);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }

  /** Thêm hoặc bỏ một sản phẩm khỏi danh sách yêu thích, trả về true nếu đã thích */
  async function toggleWishlist(productId) {
    const res = await fetchApi(`/api/wishlist/${productId}`, {
      method: 'POST',
    });
    const pid = String(productId);
    const liked = Boolean(res.data && res.data.wishlisted);
    setWishlistIds((prev) => {
      if (liked) {
        return prev.includes(pid) ? prev : [...prev, pid];
      }
      return prev.filter((id) => id !== pid);
    });
    return liked;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        wishlistIds,
        setUser,
        refreshUser,
        login,
        register,
        logout,
        toggleWishlist,
        loadWishlist,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Custom hook để các trang/component Storefront truy cập AuthContext */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider');
  }
  return ctx;
}
