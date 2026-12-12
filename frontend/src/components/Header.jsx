/**
 * Tên file: components/Header.jsx
 * Phân hệ: Component dùng chung / Thanh đầu trang & Điều hướng Storefront
 * Màn hình tương ứng trong báo cáo ĐATN: Header cố định trên toàn bộ các trang Khách hàng (`app/(store)/layout.jsx`)
 * Vai trò chính:
 *   - Thanh thông báo khuyến mãi miễn phí vận chuyển & tra cứu đơn hàng.
 *   - Menu điều hướng danh mục sản phẩm, Lookbook, Tin tức & Liên hệ (Desktop + Mobile Drawer).
 *   - Thanh tìm kiếm sản phẩm theo từ khóa (điều hướng tới `/products?search=...`).
 *   - Hiển thị số lượng sản phẩm Yêu thích (`wishlistIds`), số lượng Giỏ hàng (`totalItems`) và trạng thái tài khoản khách hàng.
 * Context sử dụng: `useAuth` (`@/contexts/AuthContext`), `useCart` (`@/contexts/CartContext`).
 */
'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';

/** Danh sách các liên kết điều hướng chính trên Header (category=null cho các trang không lọc danh mục) */
const NAV_LINKS = [
  { href: '/products', category: '', label: 'Sản Phẩm' },
  { href: '/products?category=ao-so-mi', category: 'ao-so-mi', label: 'Áo Sơ Mi' },
  { href: '/products?category=ao-polo', category: 'ao-polo', label: 'Áo Polo' },
  { href: '/products?category=quan-au', category: 'quan-au', label: 'Quần Âu' },
  { href: '/products?category=blazer-ao-khoac', category: 'blazer-ao-khoac', label: 'Blazer' },
  { href: '/lookbook', category: null, label: 'Lookbook' },
  { href: '/posts', category: null, label: 'Tin Tức & Liên Hệ' },
];

/** Kiểm tra một mục menu có đang khớp với URL (`pathname` và query `category`) hiện tại hay không */
function checkNavActive(item, pathname, currentCategory) {
  if (item.category !== null) {
    if (item.category === '') {
      return (pathname === '/products' && !currentCategory) || pathname.startsWith('/products/');
    }
    return pathname === '/products' && currentCategory === item.category;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Menu điều hướng trên màn hình lớn (tách riêng để bọc trong Suspense vì dùng `useSearchParams`) */
function DesktopNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get('category') || '';

  return (
    <nav className="hidden xl:flex items-center gap-5 2xl:gap-6">
      {NAV_LINKS.map((item) => {
        const isActive = checkNavActive(item, pathname, currentCategory);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap text-body-md pb-1 transition-colors gold-accent-hover ${
              isActive
                ? 'text-primary font-semibold border-b-2 border-primary'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Menu điều hướng dạng lưới 2 cột bên trong ngăn kéo Mobile (tự đóng drawer khi bấm chọn link) */
function MobileNav({ onClose }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get('category') || '';

  return (
    <nav className="grid grid-cols-2 gap-2">
      {NAV_LINKS.map((item) => {
        const isActive = checkNavActive(item, pathname, currentCategory);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            className={`px-3 py-2 rounded-lg text-body-md transition-colors ${
              isActive
                ? 'bg-primary text-on-primary font-medium'
                : 'text-on-surface hover:bg-surface-container'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default function Header() {
  const router = useRouter();
  // Lấy thông tin tài khoản (`user`), mảng ID sản phẩm yêu thích (`wishlistIds`) và hàm đăng xuất (`logout`) từ AuthContext
  // -> Mọi thay đổi đăng nhập/yêu thích ở bất kỳ trang nào đều tự động cập nhật ngay lên Header này.
  const { user, wishlistIds, logout } = useAuth();
  // Lấy tổng số lượng sản phẩm đang có trong giỏ (`totalItems`) từ CartContext để hiển thị huy hiệu số tròn trên icon túi mua sắm
  const { totalItems } = useCart();

  // State lưu từ khóa đang gõ ở thanh tìm kiếm và trạng thái đóng/mở menu ngăn kéo trên màn hình Mobile
  const [keyword, setKeyword] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Xử lý khi khách nhấn Enter hoặc bấm kính lúp ở thanh tìm kiếm:
  // - Đẩy từ khóa sang trang `/products?search=...` (dùng `encodeURIComponent` để không lỗi dấu tiếng Việt/khoảng trắng).
  // - Nếu ô tìm kiếm trống -> mở trang `/products` hiển thị toàn bộ sản phẩm; đồng thời đóng Mobile Drawer nếu đang mở.
  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = keyword.trim();
    if (trimmed) {
      router.push(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/products');
    }
    setMobileOpen(false);
  }

  return (
    <>
      {/* === PHẦN THANH THÔNG BÁO ĐẦU TRANG (TOP ANNOUNCEMENT BAR) === */}
      {/* Top Announcement Bar */}
      <div className="bg-primary-container text-surface border-b border-tertiary-container text-body-sm py-2 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-1.5">
          <div className="flex items-center space-x-2">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-secondary-fixed-dim" />
            <p className="font-label-md text-label-md text-surface tracking-wider text-center md:text-left">
              MIỄN PHÍ VẬN CHUYỂN TOÀN QUỐC CHO ĐƠN TỪ 500.000Đ | ĐỔI SIZE MIỄN PHÍ TRONG 7 NGÀY
            </p>
          </div>
          <div className="hidden md:flex items-center space-x-5 text-outline-variant text-label-md">
            <a className="flex items-center space-x-1 hover:text-surface transition-colors" href="tel:19006868">
              <span className="material-symbols-outlined text-[15px]">call</span>
              <span>Hotline VIP: 1900 6868</span>
            </a>
            <span className="text-tertiary-container">|</span>
            <Link className="flex items-center space-x-1 hover:text-surface transition-colors" href="/profile">
              <span className="material-symbols-outlined text-[15px]">local_shipping</span>
              <span>Tra cứu đơn hàng</span>
            </Link>
          </div>
        </div>
      </div>

      {/* === PHẦN HEADER CHÍNH (LOGO, MENU, TÌM KIẾM, YÊU THÍCH, GIỎ HÀNG, TÀI KHOẢN) === */}
      {/* Main Sticky Header */}
      <header className="bg-surface/95 backdrop-blur-md text-primary top-0 sticky z-50 border-b border-surface-variant shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 2xl:gap-8 shrink-0">
            <Link
              href="/"
              className="whitespace-nowrap shrink-0 text-headline-sm font-headline-sm tracking-[0.22em] uppercase text-primary font-semibold"
            >
              NMEN
            </Link>

            <Suspense fallback={null}>
              <DesktopNav />
            </Suspense>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            {/* Thanh tìm kiếm Desktop: đẩy từ khóa sang /products?search=... */}
            <form onSubmit={handleSearchSubmit} className="relative hidden md:block w-44 xl:w-48 2xl:w-60">
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm sơ mi, polo, blazer..."
                className="w-full bg-surface-container-low border border-surface-variant rounded-lg pl-9 pr-3 py-1.5 text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary transition-colors"
              />
              <button
                type="submit"
                aria-label="Tìm kiếm"
                className="absolute left-2.5 top-1.5 text-outline hover:text-primary"
              >
                <span className="material-symbols-outlined text-[18px]">search</span>
              </button>
            </form>

            {/* Biểu tượng Yêu thích kèm huy hiệu số lượng `wishlistIds.length` (chỉ hiện khi > 0) */}
            <Link
              href="/wishlist"
              title="Danh sách yêu thích"
              className="relative text-on-surface-variant hover:text-primary transition-colors p-1"
            >
              <span className="material-symbols-outlined text-[22px]">favorite</span>
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-secondary text-on-secondary text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Biểu tượng Giỏ hàng kèm huy hiệu tổng số sản phẩm `totalItems` từ CartContext (chỉ hiện khi > 0) */}
            <Link
              href="/cart"
              title="Giỏ hàng"
              className="relative text-on-surface-variant hover:text-primary transition-colors p-1"
            >
              <span className="material-symbols-outlined text-[22px]">shopping_bag</span>
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary text-on-primary text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold border border-secondary-fixed">
                  {totalItems}
                </span>
              )}
            </Link>

            {/* Khu vực Tài khoản: đã đăng nhập thì hiện tên (link sang /profile) + nút Đăng xuất (`logout`); chưa đăng nhập thì hiện link /login */}
            <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-surface-variant shrink-0">
              {user ? (
                <>
                  <Link
                    href="/profile"
                    className="flex items-center gap-1.5 whitespace-nowrap text-label-md uppercase tracking-wider text-primary hover:text-secondary transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">person</span>
                    <span className="max-w-[96px] 2xl:max-w-[120px] truncate">{user.full_name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    title="Đăng xuất"
                    className="text-outline hover:text-error transition-colors p-1 shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center space-x-1.5 whitespace-nowrap text-label-md uppercase tracking-wider text-primary hover:text-secondary transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">person</span>
                  <span>Đăng nhập</span>
                </Link>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="xl:hidden p-1.5 text-primary hover:bg-surface-container rounded-lg"
              aria-label="Mở menu"
            >
              <span className="material-symbols-outlined text-[24px]">
                {mobileOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* === PHẦN NGĂN KÉO MENU MOBILE (MOBILE DRAWER) === */}
        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-surface-variant bg-surface px-4 py-4 space-y-3">
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm kiếm sản phẩm..."
                className="w-full bg-surface-container-low border border-surface-variant rounded-lg pl-9 pr-3 py-2 text-body-sm"
              />
              <span className="material-symbols-outlined absolute left-2.5 top-2 text-outline text-[18px]">
                search
              </span>
            </form>
            <Suspense fallback={null}>
              <MobileNav onClose={() => setMobileOpen(false)} />
            </Suspense>
            <div className="pt-2 border-t border-surface-variant flex items-center justify-between">
              {user ? (
                <>
                  <div className="flex items-center gap-3">
                    <Link
                      href="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="text-body-md font-semibold text-primary"
                    >
                      {user.full_name}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    className="text-body-sm text-error font-medium"
                  >
                    Đăng xuất
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-body-md font-semibold text-primary"
                >
                  Đăng nhập / Đăng ký
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
