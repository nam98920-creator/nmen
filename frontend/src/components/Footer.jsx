/**
 * Tên file: components/Footer.jsx
 * Phân hệ: Component dùng chung / Chân trang Storefront (Server Component)
 * Màn hình tương ứng trong báo cáo ĐATN: Layout chung cho toàn bộ các trang Khách hàng (`app/(store)/layout.jsx`)
 * Vai trò chính:
 *   - Hiển thị thông tin giới thiệu thương hiệu NMEN, hotline CSKH.
 *   - Cung cấp liên kết nhanh tới các danh mục sản phẩm, Lookbook, Hỗ trợ khách hàng (Tra cứu đơn, Giỏ hàng, Yêu thích, Tin tức).
 *   - Hiển thị địa chỉ hệ thống Boutique và thông tin bản quyền đồ án.
 */
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-primary-container text-inverse-on-surface border-t border-tertiary-container mt-auto">
      {/* === PHẦN NỘI DUNG 4 CỘT THÔNG TIN CHÂN TRANG === */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Cột 1: Giới thiệu thương hiệu & Hotline */}
        <div className="space-y-4">
          <Link
            href="/"
            className="text-headline-sm font-headline-sm tracking-[0.22em] uppercase text-surface block"
          >
            NMEN
          </Link>
          <p className="text-body-sm text-outline-variant leading-relaxed">
            Thương hiệu thời trang nam thiết kế tối giản, lịch lãm dành cho quý ông hiện đại.
            Đề cao phom dáng chuẩn xác và chất liệu bền bỉ.
          </p>
          <p className="text-body-sm text-secondary-fixed-dim">
            Hotline VIP: 1900 6868 (8:30 – 21:30)
          </p>
        </div>

        {/* Cột 2: Liên kết nhanh danh mục sản phẩm */}
        <div className="space-y-3">
          <h4 className="text-label-md uppercase tracking-widest text-secondary-fixed">
            Danh Mục Sản Phẩm
          </h4>
          <ul className="space-y-2 text-body-sm text-outline-variant">
            <li>
              <Link href="/products?category=ao-so-mi" className="hover:text-surface transition-colors">
                Áo Sơ Mi Nam
              </Link>
            </li>
            <li>
              <Link href="/products?category=ao-polo" className="hover:text-surface transition-colors">
                Áo Polo Cao Cấp
              </Link>
            </li>
            <li>
              <Link href="/products?category=quan-au" className="hover:text-surface transition-colors">
                Quần Âu &amp; Chino
              </Link>
            </li>
            <li>
              <Link href="/products?category=blazer-ao-khoac" className="hover:text-surface transition-colors">
                Áo Khoác &amp; Blazer
              </Link>
            </li>
            <li>
              <Link href="/lookbook" className="hover:text-surface transition-colors">
                Lookbook Thu Đông 2026
              </Link>
            </li>
          </ul>
        </div>

        {/* Cột 3: Hỗ trợ khách hàng & Tiện ích tài khoản */}
        <div className="space-y-3">
          <h4 className="text-label-md uppercase tracking-widest text-secondary-fixed">
            Hỗ Trợ Khách Hàng
          </h4>
          <ul className="space-y-2 text-body-sm text-outline-variant">
            <li>
              <Link href="/profile" className="hover:text-surface transition-colors">
                Tra cứu &amp; Theo dõi đơn hàng
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-surface transition-colors">
                Giỏ hàng trực tuyến
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="hover:text-surface transition-colors">
                Sản phẩm yêu thích
              </Link>
            </li>
            <li>
              <Link href="/posts" className="hover:text-surface transition-colors">
                Cẩm nang phối đồ &amp; Liên hệ
              </Link>
            </li>
          </ul>
        </div>

        {/* Cột 4: Địa chỉ Showroom / Boutique */}
        <div className="space-y-3">
          <h4 className="text-label-md uppercase tracking-widest text-secondary-fixed">
            Hệ Thống Boutique
          </h4>
          <ul className="space-y-2 text-body-sm text-outline-variant">
            <li>Flagship Hà Nội: 12 Tràng Tiền, Q. Hoàn Kiếm</li>
            <li>Boutique TP.HCM: 67 Lê Lợi, Q. 1</li>
            <li>Email: cskh@nmen.vn</li>
          </ul>
        </div>
      </div>

      {/* === PHẦN BẢN QUYỀN & PHƯƠNG THỨC THANH TOÁN === */}
      <div className="border-t border-tertiary-container py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-body-sm text-outline">
          <p>© 2026 NMEN Menswear — Đồ án Tốt nghiệp K22 CNTT.</p>
          <p>Thanh toán hỗ trợ COD &amp; Chuyển khoản VietQR</p>
        </div>
      </div>
    </footer>
  );
}
