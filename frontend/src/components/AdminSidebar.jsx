'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

const ADMIN_MENU = [
  { href: '/admin', label: 'Tổng quan & Thống kê', icon: 'dashboard' },
  { href: '/admin/products', label: 'Danh mục, SP & SKU', icon: 'inventory_2' },
  { href: '/admin/orders', label: 'Đơn hàng & Voucher', icon: 'shopping_bag' },
  { href: '/admin/users', label: 'Khách hàng & Nội dung', icon: 'group' },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="w-full lg:w-64 shrink-0 bg-surface-container border-b lg:border-b-0 lg:border-r border-outline-variant flex flex-col justify-between">
      <div className="p-5 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/admin" className="text-title-lg font-bold text-primary tracking-wider">
            NMEN ADMIN
          </Link>
          <span className="text-label-sm uppercase bg-secondary-fixed text-on-secondary-fixed px-2 py-0.5 rounded">
            CMS
          </span>
        </div>

        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible">
          {ADMIN_MENU.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2.5 rounded-lg flex items-center gap-2.5 text-body-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-primary text-on-primary font-medium'
                    : 'text-on-surface-variant hover:bg-surface-container-highest hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}

          <Link
            href="/"
            className="px-3 py-2.5 rounded-lg flex items-center gap-2.5 text-body-sm text-secondary hover:bg-surface-container-highest whitespace-nowrap lg:mt-4 lg:border-t lg:border-outline-variant/60 lg:pt-4"
          >
            <span className="material-symbols-outlined text-[20px]">storefront</span>
            <span>Về Trang Khách Hàng</span>
          </Link>
        </nav>
      </div>

      <div className="hidden lg:flex p-5 border-t border-outline-variant items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-body-sm font-semibold text-primary truncate">
            {(user && user.full_name) || 'Quản trị viên'}
          </p>
          <p className="text-[11px] text-outline truncate">{user && user.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          title="Đăng xuất"
          className="text-outline hover:text-error p-1.5 rounded-lg hover:bg-surface-container-highest"
        >
          <span className="material-symbols-outlined text-[20px]">logout</span>
        </button>
      </div>
    </aside>
  );
}
