'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { fetchApi } from '@/services/api';
import ProductCard from '@/components/ProductCard';

const PRICE_RANGES = [
  { label: 'Tất cả mức giá', min: '', max: '' },
  { label: 'Dưới 500.000₫', min: '', max: '500000' },
  { label: '500.000₫ – 1.000.000₫', min: '500000', max: '1000000' },
  { label: '1.000.000₫ – 2.000.000₫', min: '1000000', max: '2000000' },
  { label: 'Trên 2.000.000₫', min: '2000000', max: '' },
];

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [filters, setFilters] = useState({ categories: [], sizes: [], colors: [] });
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [size, setSize] = useState(searchParams.get('size') || '');
  const [color, setColor] = useState(searchParams.get('color') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  // Đồng bộ khi người dùng bấm link danh mục hoặc tìm kiếm trên Header
  useEffect(() => {
    setCategory(searchParams.get('category') || '');
    setSearch(searchParams.get('search') || '');
    setSort(searchParams.get('sort') || 'newest');
    setPage(Number(searchParams.get('page')) || 1);
  }, [searchParams]);

  useEffect(() => {
    fetchApi('/api/products/filters')
      .then((res) => setFilters(res.data || { categories: [], sizes: [], colors: [] }))
      .catch(() => {});
  }, []);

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
