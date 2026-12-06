'use client';

import { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'nmen_cart';

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);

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

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [items, hydrated]);

  function addToCart(newItem) {
    const qtyToAdd = Math.max(1, Number(newItem.quantity) || 1);
    const maxStock = Number(newItem.stock) || 99;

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

  function updateQuantity(variantId, nextQty) {
    const qty = Number(nextQty) || 1;
    setItems((prev) =>
      prev.map((item) => {
        if (item.variant_id !== variantId) return item;
        const maxStock = Math.max(1, Number(item.stock) || 99);
        return { ...item, quantity: Math.max(1, Math.min(qty, maxStock)) };
      })
    );
  }

  function removeItem(variantId) {
    setItems((prev) => prev.filter((item) => item.variant_id !== variantId));
  }

  function clearCart() {
    setItems([]);
  }

  function syncItems(validatedItems) {
    setItems(validatedItems);
  }

  const totalItems = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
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
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart phải được dùng bên trong CartProvider');
  }
  return ctx;
}
