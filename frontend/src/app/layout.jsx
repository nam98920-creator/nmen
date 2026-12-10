/**
 * Tên file: app/layout.jsx
 * Phân hệ: App Layout / Layout gốc toàn ứng dụng Next.js (RootLayout)
 * Màn hình tương ứng trong báo cáo ĐATN: Khung HTML gốc bao bọc cả phân hệ Khách hàng (`(store)`) và Quản trị (`admin`)
 * Vai trò chính:
 *   - Khai báo metadata SEO mặc định của website NMEN.
 *   - Nạp bộ font chữ Google Fonts (`Playfair Display`, `Plus Jakarta Sans`) và bộ icon `Material Symbols Outlined`.
 *   - Bọc toàn bộ cây ứng dụng bằng `ToastProvider` để hiển thị thông báo nổi ở mọi màn hình.
 * Context sử dụng: `ToastProvider` (`@/contexts/ToastContext`).
 */
import './globals.css';
import { ToastProvider } from '@/contexts/ToastContext';

/** Metadata SEO mặc định áp dụng cho toàn website */
export const metadata = {
  title: 'NMEN — Thời Trang Nam Cao Cấp',
  description: 'Website bán hàng thời trang nam cao cấp NMEN — Sartorial Minimal',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      {/* === PHẦN KHAI BÁO FONT CHỮ & BỘ ICON TOÀN CỤC === */}
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      {/* === PHẦN BODY & TOAST PROVIDER TOÀN CỤC === */}
      <body className="bg-background text-on-surface antialiased selection:bg-secondary-fixed selection:text-on-secondary-fixed min-h-screen flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
