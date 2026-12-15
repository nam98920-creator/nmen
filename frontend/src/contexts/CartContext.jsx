/**
 * Tên file: contexts/CartContext.jsx
 * Phân hệ: Context / Quản lý Giỏ hàng phía Client (Storefront)
 * Màn hình tương ứng trong báo cáo ĐATN: Header (badge giỏ hàng), Chi tiết sản phẩm (/products/[slug]), Giỏ hàng (/cart), Thanh toán (/checkout)
 * Vai trò chính:
 *   - Lưu trữ danh sách biến thể sản phẩm (SKU) trong giỏ hàng và đồng bộ xuống `localStorage` (`nmen_cart`).
 *   - Cung cấp các thao tác thêm, cập nhật số lượng (giới hạn theo tồn kho `stock`), xóa item, làm trống giỏ và đồng bộ lại dữ liệu đã validate từ server (`syncItems`).
 *   - Tính toán tổng số lượng (`totalItems`) và tạm tính (`subTotal`) hiển thị trên UI (giá thực tế khi tạo đơn vẫn do Backend tính từ DB).
 */
'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { fetchApi } from '@/services/api';

const CartContext = createContext(null);
/** Khóa lưu trữ giỏ hàng trong localStorage */
const CART_STORAGE_KEY = 'nmen_cart';

export function CartProvider({ children }) {
  // Danh sách các item biến thể (SKU) hiện có trong giỏ hàng
  const [items, setItems] = useState([]);
  // Cờ đánh dấu đã đọc xong dữ liệu từ localStorage ở phía client (tránh ghi đè lúc SSR/hydration)
  const [hydrated, setHydrated] = useState(false);

  // Ref giữ danh sách `items` mới nhất để hàm `refreshCart` không bị stale closure
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // Khôi phục giỏ hàng từ localStorage khi component mount lần đầu trên trình duyệt
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch (err) {
      setItems([]);
    } finally {
      setHydrated(true);
    }
  }, []);

  // Tự động lưu giỏ hàng xuống localStorage mỗi khi `items` thay đổi (sau khi đã hydrate)
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [items, hydrated]);

  /**
   * Thêm sản phẩm (theo `variant_id`) vào giỏ hàng.
   * Nếu biến thể đã tồn tại thì cộng dồn số lượng và giới hạn không vượt quá tồn kho `stock`.
   */
  function addToCart(newItem) {
    const qtyToAdd = Math.max(1, Number(newItem.quantity) || 1);
    const parsedStock = Number(newItem.stock);
    const maxStock = Number.isFinite(parsedStock) && parsedStock > 0 ? parsedStock : 99;

    setItems((prev) => {
      const idx = prev.findIndex((i) => i.variant_id === newItem.variant_id);
      if (idx === -1) {
        return [...prev, { ...newItem, quantity: Math.min(qtyToAdd, maxStock) }];
      }
      const next = [...prev];
      const mergedQty = Math.min(next[idx].quantity + qtyToAdd, maxStock);
      next[idx] = { ...next[idx], ...newItem, quantity: mergedQty };
      return next;
    });
  }

  /** Cập nhật số lượng của một biến thể trong giỏ, đảm bảo nằm trong khoảng [1, stock] */
  function updateQuantity(variantId, nextQty) {
    const qty = Number(nextQty) || 1;
    setItems((prev) =>
      prev.map((item) => {
        if (item.variant_id !== variantId) return item;
        const parsedStock = Number(item.stock);
        const maxStock = Number.isFinite(parsedStock) && parsedStock > 0 ? parsedStock : 1;
        return { ...item, quantity: Math.max(1, Math.min(qty, maxStock)) };
      })
    );
  }

  /** Xóa một biến thể khỏi giỏ hàng theo `variantId` */
  function removeItem(variantId) {
    setItems((prev) => prev.filter((item) => item.variant_id !== variantId));
  }

  /** Xóa toàn bộ giỏ hàng (thường gọi sau khi đặt hàng thành công) */
  function clearCart() {
    setItems([]);
  }

  /** Ghi đè danh sách giỏ hàng bằng dữ liệu giá/tồn kho mới nhất đã được Backend kiểm tra */
  const syncItems = useCallback((validatedItems) => {
    setItems(validatedItems);
  }, []);

  /** Đồng bộ lại đơn giá & tồn kho mới nhất của giỏ hàng từ Backend (`POST /api/cart/validate`) */
  const refreshCart = useCallback(async () => {
    const currentItems = itemsRef.current;
    if (!currentItems.length) {
      return { items: [], warnings: [], priceChanged: false };
    }

    const res = await fetchApi('/api/cart/validate', {
      method: 'POST',
      body: {
        items: currentItems.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      },
    });

    const checked = (res.data && res.data.items) || [];
    const warnings = checked.filter((i) => i.warning).map((i) => i.warning);
    let priceChanged = false;

    const validList = checked
      .filter((i) => i.available && i.adjusted_quantity > 0)
      .map((i) => {
        const old = currentItems.find((o) => String(o.variant_id) === String(i.variant_id)) || {};
        const nextPrice = i.unit_price !== undefined ? i.unit_price : old.price;
        if (old.price !== undefined && Number(old.price) !== Number(nextPrice)) {
          priceChanged = true;
        }
        return {
          ...old,
          variant_id: i.variant_id,
          product_id: i.product_id || old.product_id,
          name: i.product_name || old.name,
          slug: i.slug || old.slug,
          thumbnail: i.thumbnail || old.thumbnail,
          sku: i.sku || old.sku,
          size: i.size || old.size,
          color: i.color || old.color,
          price: nextPrice,
          stock: i.stock !== undefined ? i.stock : old.stock,
          quantity: i.adjusted_quantity,
        };
      });

    setItems(validList);
    return { items: validList, warnings, priceChanged };
  }, []);

  // Tổng số sản phẩm (cộng dồn quantity) hiển thị trên icon túi xách ở Header
  const totalItems = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  // Tổng tiền tạm tính hiển thị ở giỏ hàng
  const subTotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        hydrated,
        totalItems,
        subTotal,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        syncItems,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

/** Custom hook để các trang/component truy cập CartContext */
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart phải được dùng bên trong CartProvider');
  }
  return ctx;
}
