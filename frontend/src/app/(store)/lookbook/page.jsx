/**
 * Tên file: app/(store)/lookbook/page.jsx
 * Phân hệ: Trang Khách hàng / Bộ sưu tập Lookbook
 * Route URL: /lookbook
 * Màn hình tương ứng trong báo cáo ĐATN: Màn hình Lookbook Bộ sưu tập Thu Đông
 * Vai trò chính:
 *   - Tải danh sách banner Lookbook (`position === 'lookbook'`) và 8 sản phẩm bán chạy đại diện cho bộ sưu tập.
 *   - Hiển thị thư viện ảnh phối đồ (Shop The Look) kèm nút điều hướng nhanh sang sản phẩm tương ứng.
 * API & Component sử dụng: GET /api/banners, GET /api/products?limit=8&sort=bestseller, `ProductCard`.
 */
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi, FALLBACK_IMG } from '@/services/api';
import ProductCard from '@/components/ProductCard';

export default function LookbookPage() {
  // Danh sách banner lấy từ API
  const [banners, setBanners] = useState([]);
  // Danh sách sản phẩm tiêu biểu trong bộ sưu tập
  const [products, setProducts] = useState([]);
  // Trạng thái loading dữ liệu
  const [loading, setLoading] = useState(true);

  // Tải song song banner và danh sách sản phẩm bán chạy khi mở trang Lookbook
  useEffect(() => {
    async function loadLookbook() {
      try {
        const [bannerRes, productRes] = await Promise.all([
          fetchApi('/api/banners'),
          fetchApi('/api/products?limit=8&sort=bestseller'),
        ]);
        setBanners(bannerRes.data || []);
        setProducts(productRes.data || []);
      } catch (err) {
        // Bỏ qua lỗi phụ
      } finally {
        setLoading(false);
      }
    }
    loadLookbook();
  }, []);

  // Lọc các banner gắn vị trí 'lookbook'; nếu chưa có thì dùng tối đa 3 banner đầu tiên
  const lookbookBanners = banners.filter((b) => b.position === 'lookbook');
  const displayBanners = lookbookBanners.length > 0 ? lookbookBanners : banners.slice(0, 3);

  return (
    <div>
      {/* === PHẦN GIỚI THIỆU BỘ SƯU TẬP (EDITORIAL INTRO) === */}
      {/* Editorial Intro */}
      <section className="bg-primary-container text-surface py-16 px-4 sm:px-6 border-b border-tertiary-container">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <span className="text-label-md uppercase tracking-[0.2em] text-secondary-fixed">
            Autumn / Winter 2026 Editorial
          </span>
          <h1 className="text-4xl sm:text-display-lg font-display-lg">
            BỘ SƯU TẬP SARTORIAL MINIMAL
          </h1>
          <p className="text-body-lg text-outline-variant max-w-2xl mx-auto">
            Cảm hứng tối giản tinh tế từ kiến trúc đương đại kết hợp nghệ thuật cắt may chuẩn mực
            dành cho quý ông công sở và dạo phố.
          </p>
        </div>
      </section>

      {/* === PHẦN THƯ VIỆN ẢNH LOOKBOOK & SẢN PHẨM TRONG BỘ SƯU TẬP === */}
      {/* Gallery Lookbook */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-12">
        {/* Lưới ảnh Lookbook */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayBanners.map((item, idx) => (
            <div
              key={item._id || idx}
              className="bg-surface-container-lowest border border-surface-variant rounded-lg overflow-hidden flex flex-col"
            >
              <div className="aspect-[3/4] overflow-hidden bg-surface-container">
                <img
                  src={item.image_url || FALLBACK_IMG}
                  alt={item.title || `Look ${idx + 1}`}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-5 flex items-center justify-between gap-2">
                <div>
                  <span className="text-label-sm uppercase text-secondary tracking-widest">
                    Look 0{idx + 1}
                  </span>
                  <h2 className="text-title-md text-primary mt-0.5">{item.title}</h2>
                </div>
                <Link
                  href={item.link_url || '/products'}
                  className="text-label-md uppercase text-primary hover:text-secondary shrink-0"
                >
                  Mua ngay →
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* === PHẦN DANH SÁCH SẢN PHẨM SHOP THE LOOK === */}
        {/* Sản phẩm trong Bộ sưu tập */}
        <div className="pt-8 border-t border-surface-variant">
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-label-md uppercase tracking-widest text-secondary">
                Shop The Look
              </span>
              <h2 className="text-headline-md font-headline-md text-primary mt-1">
                SẢN PHẨM TRONG BỘ SƯU TẬP
              </h2>
            </div>
            <Link
              href="/products"
              className="text-label-md uppercase tracking-wider text-primary hover:text-secondary"
            >
              Xem toàn bộ cửa hàng →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-96 bg-surface-container rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {products.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
