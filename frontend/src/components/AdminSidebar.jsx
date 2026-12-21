/**
 * Tên file: components/AdminSidebar.jsx
 * Phân hệ: Component dùng chung / Thanh điều hướng Quản trị (Admin CMS)
 * Màn hình tương ứng trong báo cáo ĐATN: Layout chung cho các trang quản trị (/admin, /admin/products, /admin/orders, /admin/users)
 * Vai trò chính:
 *   - Hiển thị menu điều hướng giữa 4 nhóm chức năng quản trị và liên kết quay về Storefront.
 *   - Hiển thị tên & email đã che bớt (`maskEmail`) của Quản trị viên đang đăng nhập cùng nút Đăng xuất.
 * Context sử dụng: `useAdminAuth` (từ `@/contexts/AdminAuthContext`).
 */
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminAuth } from '@/contexts/AdminAuthContext';

// Che bớt phần tên email để hạn chế lộ thông tin cá nhân trên giao diện
function maskEmail(email) {
  if (!email || typeof email !== 'string' || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/** Danh sách các mục menu chính trong phân hệ Admin CMS */
const ADMIN_MENU = [
  { href: '/admin', label: 'Tổng quan & Thống kê', icon: 'dashboard' },
  { href: '/admin/products', label: 'Danh mục, SP & SKU', icon: 'inventory_2' },
  { href: '/admin/orders', label: 'Đơn hàng & Voucher', icon: 'shopping_bag' },
  { href: '/admin/users', label: 'Khách hàng & Nội dung', icon: 'group' },
];

export default function AdminSidebar() {
  // Lấy đường dẫn hiện tại để đánh dấu mục menu đang active
  const pathname = usePathname();
  // Lấy thông tin Admin đang đăng nhập và hàm đăng xuất riêng của phân hệ Admin
  const { admin, logoutAdmin } = useAdminAuth();

  return (
    <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface-container border-b lg:border-b-0 lg:border-r border-outline-variant flex flex-col justify-between">
      {/* === PHẦN LOGO & MENU ĐIỀU HƯỚNG ADMIN === */}
      <div className="p-5 space-y-6 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
        <div className="flex items-center justify-between">
          <Link href="/admin" className="text-title-lg font-bold text-primary tracking-wider">
            NMEN ADMIN
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-label-sm uppercase bg-secondary-fixed text-on-secondary-fixed px-2 py-0.5 rounded">
              CMS
            </span>
            <button
              type="button"
              onClick={logoutAdmin}
              title="Đăng xuất Quản trị"
              aria-label="Đăng xuất Quản trị"
              className="lg:hidden text-outline hover:text-error p-1.5 rounded-lg hover:bg-surface-container-highest"
            >
              <span className="material-symbols-outlined text-[20px]">logout</span>
            </button>
          </div>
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

      {/* === PHẦN THÔNG TIN QUẢN TRỊ VIÊN & NÚT ĐĂNG XUẤT === */}
      <div className="hidden lg:flex shrink-0 p-5 border-t border-outline-variant items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-body-sm font-semibold text-primary truncate">
            {(admin && admin.full_name) || 'Quản trị viên'}
          </p>
          <p className="text-[11px] text-outline truncate">
            {admin ? maskEmail(admin.email) : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={logoutAdmin}
          title="Đăng xuất Quản trị"
          aria-label="Đăng xuất Quản trị"
          className="text-outline hover:text-error p-1.5 rounded-lg hover:bg-surface-container-highest"
        >
          <span className="material-symbols-outlined text-[20px]">logout</span>
        </button>
      </div>
    </aside>
  );
}
