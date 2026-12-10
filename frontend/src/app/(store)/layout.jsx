/**
 * Tên file: app/(store)/layout.jsx
 * Phân hệ: App Layout / Khung giao diện chung của phân hệ Khách hàng (Storefront)
 * Màn hình tương ứng trong báo cáo ĐATN: Layout dùng chung cho toàn bộ các trang mua sắm của Khách hàng
 * Vai trò chính:
 *   - Bọc các trang Storefront trong `AuthProvider` (phiên khách hàng + wishlist) và `CartProvider` (giỏ hàng).
 *   - Gắn cố định `Header` ở trên cùng, `main` ở giữa và `Footer` ở dưới cùng.
 * Component & Context sử dụng: `Header`, `Footer`, `AuthProvider`, `CartProvider`.
 */
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';

export default function StoreLayout({ children }) {
  return (
    <AuthProvider>
      <CartProvider>
        {/* === PHẦN KHUNG LAYOUT STOREFRONT (HEADER - MAIN - FOOTER) === */}
        <div className="min-h-screen flex flex-col bg-background text-on-surface">
          <Header />
          <main className="flex-grow">{children}</main>
          <Footer />
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
