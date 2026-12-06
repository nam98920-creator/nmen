'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';

const NAV_LINKS = [
  { href: '/products', category: '', label: 'Sản Phẩm' },
  { href: '/products?category=ao-so-mi', category: 'ao-so-mi', label: 'Áo Sơ Mi' },
  { href: '/products?category=ao-polo', category: 'ao-polo', label: 'Áo Polo' },
  { href: '/products?category=quan-au', category: 'quan-au', label: 'Quần Âu' },
  { href: '/products?category=blazer-ao-khoac', category: 'blazer-ao-khoac', label: 'Blazer' },
  { href: '/lookbook', category: null, label: 'Lookbook' },
  { href: '/posts', category: null, label: 'Tin Tức & Liên Hệ' },
];

function checkNavActive(item, pathname, currentCategory) {
  if (item.category !== null) {
    if (item.category === '') {
      return (pathname === '/products' && !currentCategory) || pathname.startsWith('/products/');
    }
    return pathname === '/products' && currentCategory === item.category;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function DesktopNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get('category') || '';

  return (
    <nav className="hidden xl:flex items-center space-x-6">
      {NAV_LINKS.map((item) => {
        const isActive = checkNavActive(item, pathname, currentCategory);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`text-body-md pb-1 transition-colors gold-accent-hover ${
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
  const { user, wishlistIds, logout } = useAuth();
  const { totalItems } = useCart();

  const [keyword, setKeyword] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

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

      {/* Main Sticky Header */}
      <header className="bg-surface/95 backdrop-blur-md text-primary top-0 sticky z-50 border-b border-surface-variant shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="text-headline-sm font-headline-sm tracking-[0.22em] uppercase text-primary font-semibold"
            >
              NMEN
            </Link>

            <Suspense fallback={null}>
              <DesktopNav />
            </Suspense>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Search Bar */}
            <form onSubmit={handleSearchSubmit} className="relative hidden md:block w-56 lg:w-64">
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

            {/* Wishlist */}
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

            {/* Cart */}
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

            {/* User Action */}
            <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-surface-variant">
              {user ? (
                <>
                  {user.role === 'admin' && (
                    <Link
                      href="/admin"
                      className="px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-label-sm uppercase tracking-wider hover:opacity-90"
                    >
                      Admin
                    </Link>
                  )}
                  <Link
                    href="/profile"
                    className="flex items-center gap-1.5 text-label-md uppercase tracking-wider text-primary hover:text-secondary transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">person</span>
                    <span className="max-w-[110px] truncate">{user.full_name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    title="Đăng xuất"
                    className="text-outline hover:text-error transition-colors p-1"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center space-x-1.5 text-label-md uppercase tracking-wider text-primary hover:text-secondary transition-colors"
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
                    {user.role === 'admin' && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-label-sm uppercase"
                      >
                        Admin
                      </Link>
                    )}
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
