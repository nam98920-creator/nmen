'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchApi } from '@/services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState([]);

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

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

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

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider');
  }
  return ctx;
}
