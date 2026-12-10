/**
 * Tên file: contexts/ToastContext.jsx
 * Phân hệ: Context / Hệ thống thông báo nổi (Toast Notification) toàn cục
 * Màn hình tương ứng trong báo cáo ĐATN: Dùng chung cho toàn bộ ứng dụng (cả Storefront và Admin) thông qua RootLayout
 * Vai trò chính:
 *   - Quản lý hàng đợi thông báo góc dưới bên phải màn hình (`success`, `error`, `info`).
 *   - Tự động ẩn thông báo sau 3.2 giây hoặc cho phép người dùng đóng thủ công.
 */
'use client';

import { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  // Danh sách các thông báo toast đang hiển thị trên màn hình
  const [toasts, setToasts] = useState([]);

  /** Xóa một thông báo toast khỏi danh sách theo id */
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /** Hiển thị một thông báo mới và tự động đóng sau 3200ms */
  const showToast = useCallback(
    (message, type = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        removeToast(id);
      }, 3200);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* === PHẦN DANH SÁCH THÔNG BÁO NỔI (TOAST STACK) === */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full px-4 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg shadow-lg border text-body-sm transition-all ${
              toast.type === 'error'
                ? 'bg-error text-on-error border-error'
                : toast.type === 'info'
                ? 'bg-primary-container text-surface border-secondary'
                : 'bg-primary text-on-primary border-secondary-fixed'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                {toast.type === 'error'
                  ? 'error'
                  : toast.type === 'info'
                  ? 'info'
                  : 'check_circle'}
              </span>
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="opacity-70 hover:opacity-100"
              aria-label="Đóng thông báo"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Custom hook để gọi `showToast(message, type)` từ bất kỳ component nào */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast phải được dùng bên trong ToastProvider');
  }
  return ctx;
}
