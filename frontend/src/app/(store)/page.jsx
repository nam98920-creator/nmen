/**
 * Tên file: app/(store)/page.jsx
 * Phân hệ: Trang Khách hàng / Trang chủ Storefront
 * Route URL: /
 * Màn hình tương ứng trong báo cáo ĐATN: Màn hình Trang chủ (Landing / Home Page)
 * Vai trò chính:
 *   - Tải song song dữ liệu Banner, Voucher công khai, Danh mục gốc, Sản phẩm bán chạy/mới nhất và Bài viết cẩm nang.
 *   - Hiển thị 6 khối nội dung: Hero Editorial, Đặc quyền Voucher (cho phép sao chép mã), Danh mục nổi bật, Sản phẩm bán chạy, Hàng mới về, và Cẩm nang phối đồ.
 * API & Context sử dụng:
 *   - GET /api/banners, GET /api/vouchers/public, GET /api/categories, GET /api/products/featured, GET /api/posts?limit=3
 *   - `useToast` (`@/contexts/ToastContext`), component `ProductCard`.
 */
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi, formatPrice, formatDate, FALLBACK_IMG } from '@/services/api';
import ProductCard from '@/components/ProductCard';
import { useToast } from '@/contexts/ToastContext';

export default function HomePage() {
  const { showToast } = useToast();
  // Trạng thái đang tải dữ liệu trang chủ (hiển thị skeleton cho phần sản phẩm)
  const [loading, setLoading] = useState(true);
  // Danh sách banner quảng cáo từ CMS
  const [banners, setBanners] = useState([]);
  // Danh sách mã giảm giá công khai còn hiệu lực
  const [vouchers, setVouchers] = useState([]);
  // Danh sách danh mục cấp cha (parent_id === null)
  const [categories, setCategories] = useState([]);
  // Danh sách sản phẩm bán chạy nhất
  const [bestSellers, setBestSellers] = useState([]);
  // Danh sách sản phẩm mới ra mắt
  const [newest, setNewest] = useState([]);
  // Danh sách 3 bài viết cẩm nang mới nhất
  const [posts, setPosts] = useState([]);

  // useEffect — Gọi song song 5 API trang chủ bằng `Promise.all` ngay khi người dùng mở trang `/`:
  // - Tại sao dùng `Promise.all` thay vì `await` từng dòng một?
  //   -> Vì 5 API này độc lập nhau; chạy song song giúp thời gian tải trang chủ nhanh gấp ~3-5 lần
  //      thay vì phải chờ API trước xong mới gọi API sau.
  useEffect(() => {
    async function loadHomeData() {
      try {
        const [bannerRes, voucherRes, catRes, featuredRes, postRes] = await Promise.all([
          fetchApi('/api/banners'),
          fetchApi('/api/vouchers/public'),
          fetchApi('/api/categories'),
          fetchApi('/api/products/featured'),
          fetchApi('/api/posts?limit=3'),
        ]);
        setBanners(bannerRes.data || []);
        setVouchers(voucherRes.data || []);
        // Chỉ lọc lấy danh mục cấp cha (`!c.parent_id`) để hiển thị 4 thẻ danh mục lớn ở PHẦN 3
        setCategories((catRes.data || []).filter((c) => !c.parent_id));
        setBestSellers((featuredRes.data && featuredRes.data.bestSellers) || []);
        setNewest((featuredRes.data && featuredRes.data.newest) || []);
        setPosts(postRes.data || []);
      } catch (err) {
        showToast(err.message || 'Không thể tải dữ liệu trang chủ', 'error');
      } finally {
        setLoading(false);
      }
    }
    loadHomeData();
  }, [showToast]);

  // Xử lý nút "Sao chép" trên mỗi thẻ Voucher (PHẦN 2):
  // Dùng Web Clipboard API (`navigator.clipboard.writeText`) để copy mã (VD: NMEN50) vào bộ nhớ tạm
  // giúp khách dán nhanh vào ô nhập mã ở trang `/checkout`, rồi bật thông báo Toast xác nhận.
  function handleCopyVoucher(code) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code);
    }
    showToast(`Đã sao chép mã giảm giá: ${code}`);
  }

  // Ưu tiên chọn banner có vị trí `home_main` hoặc `hero`; nếu không có thì lấy banner đầu tiên
  const heroBanner =
    banners.find((b) => b.position === 'home_main' || b.position === 'hero') || banners[0];

  return (
    <div>
      {/* === PHẦN 1: HERO EDITORIAL & CHỈ SỐ THƯƠNG HIỆU === */}
      {/* 1. Hero Editorial Section */}
      <section className="relative bg-surface-container-low border-b border-surface-variant overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center space-x-2.5 px-3 py-1 bg-surface-container-high border border-surface-variant rounded-lg">
              <span className="w-2 h-2 rounded-full bg-secondary" />
              <span className="text-label-sm uppercase tracking-widest text-on-surface-variant">
                Sartorial Minimal Collection 2026
              </span>
            </div>

            <h1 className="text-4xl sm:text-display-lg font-display-lg text-primary leading-tight">
              BST THU ĐÔNG 2026
              <br />
              <span className="italic font-normal text-secondary">Đẳng Cấp Phái Mạnh</span>
            </h1>

            <p className="text-body-lg text-on-surface-variant max-w-xl">
              Nghệ thuật may đo chuẩn xác kết hợp chất liệu cotton Ai Cập, len lông cừu &amp; lụa
              thượng hạng dành riêng cho quý ông hiện đại.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/products"
                className="bg-primary text-on-primary px-8 py-3.5 rounded-lg text-label-md tracking-widest uppercase hover:bg-tertiary-container transition-colors"
              >
                Khám Phá Ngay
              </Link>
              <Link
                href="/lookbook"
                className="inline-flex items-center space-x-2 border border-primary px-7 py-3.5 rounded-lg text-label-md tracking-widest uppercase text-primary hover:bg-primary hover:text-on-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                <span>Xem Lookbook</span>
              </Link>
            </div>

            <div className="pt-6 border-t border-surface-variant flex flex-wrap items-center gap-8">
              <div>
                <div className="text-title-lg text-primary font-semibold">100.000+</div>
                <div className="text-body-sm text-outline">Quý ông tin dùng</div>
              </div>
              <div className="w-px h-8 bg-surface-variant hidden sm:block" />
              <div>
                <div className="text-title-lg text-primary font-semibold flex items-center">
                  98.6%
                  <span
                    className="material-symbols-outlined text-secondary text-[18px] ml-1"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                </div>
                <div className="text-body-sm text-outline">Đánh giá hài lòng</div>
              </div>
              <div className="w-px h-8 bg-surface-variant hidden sm:block" />
              <div>
                <div className="text-title-lg text-primary font-semibold">Đổi trả 7 ngày</div>
                <div className="text-body-sm text-outline">Hỗ trợ đổi size tận nhà</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative bg-surface-container-lowest p-2 border border-surface-variant shadow-sm rounded-lg">
              <div className="aspect-[4/5] overflow-hidden rounded">
                <img
                  src={(heroBanner && heroBanner.image_url) || FALLBACK_IMG}
                  alt={(heroBanner && heroBanner.title) || 'NMEN BST Thu Đông 2026'}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute -bottom-4 -left-4 bg-primary text-surface p-4 border border-secondary-fixed rounded shadow-lg max-w-[220px]">
                <span className="text-label-sm text-secondary-fixed uppercase tracking-wider block">
                  Thiết Kế Độc Quyền
                </span>
                <p className="text-body-sm text-inverse-on-surface mt-1">
                  {(heroBanner && heroBanner.title) || 'Đường cắt tinh gọn, tôn dáng quý ông Việt.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* === PHẦN 2: VOUCHER & ƯU ĐÃI MUA SẮM THÁNG NÀY === */}
      {/* 2. Voucher & Privilege Ribbon */}
      {vouchers.length > 0 && (
        <section className="py-12 bg-surface border-b border-surface-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 pb-3 border-b border-surface-variant">
              <div>
                <span className="text-label-md uppercase tracking-widest text-secondary block mb-1">
                  Privilege &amp; Offers
                </span>
                <h2 className="text-headline-md font-headline-md text-primary">
                  ĐẶC QUYỀN MUA SẮM THÁNG NÀY
                </h2>
              </div>
              <p className="text-body-sm text-outline mt-2 md:mt-0">
                Sao chép mã và áp dụng trực tiếp tại bước thanh toán
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {vouchers.slice(0, 4).map((v) => (
                <div
                  key={v._id}
                  className="bg-surface-container-lowest p-5 border border-surface-variant rounded-lg flex flex-col justify-between hover:border-secondary transition-colors"
                >
                  <div>
                    <div className="flex justify-between items-start mb-3">
                      <span className="px-2 py-0.5 bg-secondary-container text-on-secondary-container text-label-sm uppercase rounded">
                        {v.discount_type === 'percent'
                          ? `Giảm ${v.discount_value}%`
                          : `Giảm ${formatPrice(v.discount_value)}`}
                      </span>
                      <span className="material-symbols-outlined text-outline">
                        confirmation_number
                      </span>
                    </div>
                    <h3 className="text-title-md text-primary font-bold tracking-wider">{v.code}</h3>
                    <p className="text-body-sm text-on-surface-variant mt-1 line-clamp-2">
                      {v.description || `Áp dụng cho đơn tối thiểu ${formatPrice(v.min_order_value)}`}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-surface-variant flex items-center justify-between">
                    <span className="text-body-sm text-outline">
                      Đơn từ {formatPrice(v.min_order_value)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyVoucher(v.code)}
                      className="text-label-md uppercase text-secondary hover:text-primary font-semibold"
                    >
                      Sao chép
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* === PHẦN 3: DANH MỤC THỜI TRANG NAM NỔI BẬT === */}
      {/* 3. Danh Mục Nổi Bật */}
      {categories.length > 0 && (
        <section className="py-14 bg-surface-container-low border-b border-surface-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-end justify-between mb-8">
              <div>
                <span className="text-label-md uppercase tracking-widest text-secondary block mb-1">
                  Categories
                </span>
                <h2 className="text-headline-md font-headline-md text-primary">
                  DANH MỤC THỜI TRANG NAM
                </h2>
              </div>
              <Link
                href="/products"
                className="text-label-md uppercase tracking-wider text-primary hover:text-secondary flex items-center gap-1"
              >
                <span>Xem tất cả</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {categories.slice(0, 4).map((cat) => (
                <Link
                  key={cat._id}
                  href={`/products?category=${cat.slug}`}
                  className="group relative aspect-[4/5] rounded-lg overflow-hidden border border-surface-variant bg-surface-container-lowest"
                >
                  <img
                    src={cat.image_url || FALLBACK_IMG}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-5 text-white">
                    <h3 className="text-headline-sm font-headline-sm">{cat.name}</h3>
                    <p className="text-body-sm text-white/80 mt-1">
                      {cat.product_count || 0} thiết kế
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* === PHẦN 4: SẢN PHẨM BÁN CHẠY NHẤT === */}
      {/* 4. Sản Phẩm Bán Chạy */}
      <section className="py-14 bg-surface border-b border-surface-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-label-md uppercase tracking-widest text-secondary block mb-1">
                Best Sellers
              </span>
              <h2 className="text-headline-md font-headline-md text-primary">
                SẢN PHẨM BÁN CHẠY NHẤT
              </h2>
            </div>
            <Link
              href="/products?sort=bestseller"
              className="text-label-md uppercase tracking-wider text-primary hover:text-secondary flex items-center gap-1"
            >
              <span>Xem thêm</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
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
              {bestSellers.slice(0, 4).map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* === PHẦN 5: THIẾT KẾ MỚI RA MẮT === */}
      {/* 5. Hàng Mới Về */}
      <section className="py-14 bg-surface-container-low border-b border-surface-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-label-md uppercase tracking-widest text-secondary block mb-1">
                New Arrivals
              </span>
              <h2 className="text-headline-md font-headline-md text-primary">
                THIẾT KẾ MỚI RA MẮT
              </h2>
            </div>
            <Link
              href="/products?sort=newest"
              className="text-label-md uppercase tracking-wider text-primary hover:text-secondary flex items-center gap-1"
            >
              <span>Khám phá tất cả</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {newest.slice(0, 4).map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* === PHẦN 6: TIN TỨC & CẨM NANG PHỐI ĐỒ QUÝ ÔNG === */}
      {/* 6. Tin Tức & Cẩm Nang Phối Đồ */}
      {posts.length > 0 && (
        <section className="py-14 bg-surface">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-end justify-between mb-8">
              <div>
                <span className="text-label-md uppercase tracking-widest text-secondary block mb-1">
                  Editorial Journal
                </span>
                <h2 className="text-headline-md font-headline-md text-primary">
                  CẨM NANG PHỐI ĐỒ QUÝ ÔNG
                </h2>
              </div>
              <Link
                href="/posts"
                className="text-label-md uppercase tracking-wider text-primary hover:text-secondary flex items-center gap-1"
              >
                <span>Đọc thêm</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {posts.map((post) => (
                <Link
                  key={post._id}
                  href={`/posts/${post.slug}`}
                  className="group bg-surface-container-lowest border border-surface-variant rounded-lg overflow-hidden hover:border-secondary transition-colors"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-surface-container">
                    <img
                      src={post.thumbnail || FALLBACK_IMG}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-body-sm text-outline">{formatDate(post.created_at)}</p>
                    <h3 className="text-title-md text-primary group-hover:text-secondary line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant line-clamp-2">
                      {post.summary}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
