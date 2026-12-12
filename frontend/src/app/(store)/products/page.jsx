'use client';

/**
 * Tên file: frontend/src/app/(store)/products/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /products
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 02/14 — Danh mục Sản phẩm & Bộ lọc đa tiêu chí
 * API Back-end sử dụng:
 *   - GET /api/products/filters: Lấy danh sách danh mục, kích cỡ (size) và màu sắc đang kinh doanh
 *   - GET /api/products: Lấy danh sách sản phẩm có lọc theo category, search, size, color, minPrice, maxPrice, sort và phân trang (page, limit=9)
 * Chức năng chính:
 *   - Hiển thị lưới sản phẩm (ProductCard) kèm tìm kiếm theo từ khóa/chất liệu và sắp xếp (mới nhất, bán chạy, giá tăng/giảm)
 *   - Lọc đa tiêu chí theo Danh mục, Kích cỡ, Màu sắc, Khoảng giá và đặt lại toàn bộ bộ lọc
 */

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { fetchApi } from '@/services/api';
import ProductCard from '@/components/ProductCard';

// Cấu hình các mốc khoảng giá lọc nhanh trên Sidebar
const PRICE_RANGES = [
  { label: 'Tất cả mức giá', min: '', max: '' },
  { label: 'Dưới 500.000₫', min: '', max: '500000' },
  { label: '500.000₫ – 1.000.000₫', min: '500000', max: '1000000' },
  { label: '1.000.000₫ – 2.000.000₫', min: '1000000', max: '2000000' },
  { label: 'Trên 2.000.000₫', min: '2000000', max: '' },
];

// Tại sao phải tách riêng component `ProductsContent` rồi bọc trong `<Suspense>` ở cuối file?
// -> Trong Next.js App Router, bất kỳ Client Component nào gọi `useSearchParams()` đều BẮT BUỘC phải nằm
//    bên trong `<Suspense>`, nếu không khi chạy `npm run build` Next.js sẽ báo lỗi prerender.
function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // State dữ liệu từ Back-end:
  // - filters: các lựa chọn bộ lọc (danh mục, size, màu) để vẽ Sidebar bên trái
  // - products: danh sách sản phẩm của trang hiện tại
  // - pagination: thông tin phân trang { page, total, totalPages }
  const [filters, setFilters] = useState({ categories: [], sizes: [], colors: [] });
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  // Nhóm state lưu các tiêu chí lọc hiện tại (khởi tạo giá trị ban đầu từ query string trên URL)
  // VD: URL là /products?category=ao-so-mi&sort=bestseller -> state `category` = 'ao-so-mi', `sort` = 'bestseller'
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [size, setSize] = useState(searchParams.get('size') || '');
  const [color, setColor] = useState(searchParams.get('color') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  // useEffect 1 — Đồng bộ từ URL query (`searchParams`) vào state:
  // Khi người dùng đang ở trang /products mà bấm chọn danh mục khác hoặc gõ tìm kiếm mới trên Header,
  // URL thay đổi -> useEffect này cập nhật lại state để kích hoạt gọi API lọc lại danh sách.
  useEffect(() => {
    setCategory(searchParams.get('category') || '');
    setSearch(searchParams.get('search') || '');
    setSort(searchParams.get('sort') || 'newest');
    setPage(Number(searchParams.get('page')) || 1);
  }, [searchParams]);

  // useEffect 2 — Tải danh sách giá trị bộ lọc (danh mục, size, màu) một lần duy nhất khi mở trang (`[]`)
  useEffect(() => {
    fetchApi('/api/products/filters')
      .then((res) => setFilters(res.data || { categories: [], sizes: [], colors: [] }))
      .catch(() => {});
  }, []);

  // useEffect 3 — Ghép tất cả state lọc thành `URLSearchParams` rồi gọi `GET /api/products`:
  // - Chạy lại tự động mỗi khi người dùng thay đổi bất kỳ bộ lọc nào (category, search, size, color, giá, sort, page).
  // - Chỉ đính kèm tham số nào có giá trị (if (category) ...) để URL gọi API gọn gàng.
  useEffect(() => {
    async function loadProducts() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (category) params.set('category', category);
        if (search) params.set('search', search);
        if (size) params.set('size', size);
        if (color) params.set('color', color);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (sort) params.set('sort', sort);
        params.set('page', String(page));
        // LƯU Ý CHO SINH VIÊN: `limit = 9` là số sản phẩm hiển thị trên mỗi trang (3 cột × 3 hàng).
        // Nếu giảng viên hướng dẫn yêu cầu đổi sang 12 hoặc 6 sản phẩm/trang, chỉ cần sửa số '9' ở dòng dưới!
        params.set('limit', '9');

        const res = await fetchApi(`/api/products?${params.toString()}`);
        setProducts(res.data || []);
        setPagination(res.pagination || { page: 1, total: 0, totalPages: 1 });
      } catch (err) {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    }
    loadProducts();
  }, [category, search, size, color, minPrice, maxPrice, sort, page]);

  // Đặt lại toàn bộ bộ lọc về mặc định và xóa query params trên URL
  function resetAllFilters() {
    setCategory('');
    setSearch('');
    setSize('');
    setColor('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setPage(1);
    router.push('/products');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* === HEADER BANNER, TÌM KIẾM & SẮP XẾP === */}
      {/* Header Banner */}
      <div className="border-b border-surface-variant pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-label-md uppercase tracking-widest text-secondary">
            NMEN Storefront
          </span>
          <h1 className="text-headline-lg font-headline-lg text-primary mt-1">
            Danh Mục Sản Phẩm
          </h1>
          <p className="text-body-sm text-outline mt-1">
            Tìm thấy <strong className="text-primary">{pagination.total}</strong> sản phẩm phù hợp
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên, chất liệu..."
              className="bg-surface-container-lowest border border-surface-variant rounded-lg pl-9 pr-3 py-2 text-body-sm w-56 focus:outline-none focus:border-primary"
            />
            <span className="material-symbols-outlined absolute left-2.5 top-2 text-outline text-[18px]">
              search
            </span>
          </div>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="bg-surface-container-lowest border border-surface-variant rounded-lg px-3 py-2 text-body-sm focus:outline-none focus:border-primary"
          >
            <option value="newest">Mới nhất</option>
            <option value="bestseller">Bán chạy nhất</option>
            <option value="price_asc">Giá: Thấp đến Cao</option>
            <option value="price_desc">Giá: Cao đến Thấp</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* === PHẦN 1: SIDEBAR BỘ LỌC ĐA TIÊU CHÍ (DANH MỤC, SIZE, MÀU, KHOẢNG GIÁ) === */}
        {/* Sidebar Bộ Lọc */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-5 space-y-6">
            <div className="flex items-center justify-between border-b border-surface-variant pb-3">
              <h2 className="text-title-md text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">tune</span>
                Bộ Lọc
              </h2>
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-body-sm text-secondary hover:underline"
              >
                Xóa lọc
              </button>
            </div>

            {/* Danh mục */}
            <div>
              <h3 className="text-label-md uppercase tracking-wider text-on-surface-variant mb-3">
                Danh Mục
              </h3>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCategory('');
                    setPage(1);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-body-sm transition-colors ${
                    !category
                      ? 'bg-primary text-on-primary font-medium'
                      : 'text-on-surface hover:bg-surface-container'
                  }`}
                >
                  Tất cả sản phẩm
                </button>
                {filters.categories.map((cat) => (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.slug);
                      setPage(1);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-body-sm transition-colors ${
                      category === cat.slug
                        ? 'bg-primary text-on-primary font-medium'
                        : 'text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {cat.parent_id ? `↳ ${cat.name}` : cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Kích cỡ */}
            {filters.sizes.length > 0 && (
              <div>
                <h3 className="text-label-md uppercase tracking-wider text-on-surface-variant mb-3">
                  Kích Cỡ (Size)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {filters.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSize(size === s ? '' : s);
                        setPage(1);
                      }}
                      className={`px-3 py-1 rounded border text-body-sm transition-colors ${
                        size === s
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface border-surface-variant text-on-surface hover:border-primary'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Màu sắc */}
            {filters.colors.length > 0 && (
              <div>
                <h3 className="text-label-md uppercase tracking-wider text-on-surface-variant mb-3">
                  Màu Sắc
                </h3>
                <div className="flex flex-wrap gap-2">
                  {filters.colors.map((c) => (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => {
                        setColor(color === c.color ? '' : c.color);
                        setPage(1);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-body-sm transition-colors ${
                        color === c.color
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface border-surface-variant text-on-surface hover:border-primary'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-outline-variant"
                        style={{ backgroundColor: c.color_hex }}
                      />
                      <span>{c.color}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Khoảng giá */}
            <div>
              <h3 className="text-label-md uppercase tracking-wider text-on-surface-variant mb-3">
                Khoảng Giá
              </h3>
              <div className="space-y-1.5">
                {PRICE_RANGES.map((range) => {
                  const active = minPrice === range.min && maxPrice === range.max;
                  return (
                    <button
                      key={range.label}
                      type="button"
                      onClick={() => {
                        setMinPrice(range.min);
                        setMaxPrice(range.max);
                        setPage(1);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded text-body-sm transition-colors ${
                        active
                          ? 'bg-secondary-container text-on-secondary-container font-medium'
                          : 'text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* === PHẦN 2: LƯỚI SẢN PHẨM & PHÂN TRANG === */}
        {/* Lưới Sản Phẩm */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-96 bg-surface-container rounded-lg animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-12 text-center space-y-4">
              <span className="material-symbols-outlined text-[48px] text-outline">
                inventory_2
              </span>
              <h3 className="text-title-lg text-primary">Không tìm thấy sản phẩm phù hợp</h3>
              <p className="text-body-sm text-outline">
                Hãy thử bỏ bớt điều kiện lọc hoặc tìm kiếm với từ khóa khác.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-5 py-2.5 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-wider"
              >
                Xem toàn bộ sản phẩm
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {/* === PHẦN 3: THANH PHÂN TRANG (PAGINATION) === */}
              {/* Phân trang */}
              {pagination.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded border border-surface-variant text-body-sm disabled:opacity-40 hover:border-primary"
                  >
                    Trước
                  </button>
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`w-9 h-9 rounded text-body-sm border ${
                        page === p
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-lowest border-surface-variant hover:border-primary'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="px-3 py-1.5 rounded border border-surface-variant text-body-sm disabled:opacity-40 hover:border-primary"
                  >
                    Sau
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Export trang chính bọc Suspense để tương thích useSearchParams trong Next.js App Router
export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-6 py-16 text-center text-outline">
          Đang tải danh sách sản phẩm...
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
