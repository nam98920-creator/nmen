/**
 * Tên file: app/(store)/wishlist/page.jsx
 * Phân hệ: Trang Khách hàng / Danh sách sản phẩm yêu thích
 * Route URL: /wishlist
 * Màn hình tương ứng trong báo cáo ĐATN: Màn hình Sản phẩm Yêu thích (Wishlist)
 * Vai trò chính:
 *   - Bảo vệ route: nếu khách hàng chưa đăng nhập thì chuyển hướng sang `/login?redirect=/wishlist`.
 *   - Tải danh sách sản phẩm đã yêu thích từ API `/api/wishlist` và tự cập nhật khi người dùng bỏ thích trên `ProductCard`.
 * API & Context sử dụng: GET /api/wishlist, `useAuth` (`@/contexts/AuthContext`), component `ProductCard`.
 */
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { fetchApi } from '@/services/api';
import ProductCard from '@/components/ProductCard';

export default function WishlistPage() {
  const router = useRouter();
  const { user, loading: authLoading, wishlistIds } = useAuth();
  // Danh sách object sản phẩm đã được populate từ bảng Wishlist
  const [products, setProducts] = useState([]);
  // Trạng thái đang tải danh sách sản phẩm yêu thích
  const [loading, setLoading] = useState(true);

  // Kiểm tra quyền truy cập và tải lại danh sách sản phẩm yêu thích khi `user` hoặc `wishlistIds.length` thay đổi
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/wishlist');
      return;
    }
    async function loadWishlistItems() {
      if (!user) return;
      setLoading(true);
      try {
        const res = await fetchApi('/api/wishlist');
        const list = (res.data || [])
          .map((item) => item.product || item.product_id)
          .filter((p) => p && typeof p === 'object');
        setProducts(list);
      } catch (err) {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    }
    loadWishlistItems();
  }, [user, authLoading, wishlistIds.length, router]);

  // Chờ xác thực hoặc đang chuyển hướng về /login
  if (authLoading || !user) {
    return <div className="py-16 text-center text-outline">Đang tải danh sách yêu thích...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* === PHẦN TIÊU ĐỀ TRANG YÊU THÍCH === */}
      <div className="border-b border-surface-variant pb-5 mb-8">
        <span className="text-label-md uppercase tracking-widest text-secondary">Wishlist</span>
        <h1 className="text-headline-lg font-headline-lg text-primary mt-1">
          Sản Phẩm Yêu Thích ({products.length})
        </h1>
      </div>

      {/* === PHẦN LƯỚI SẢN PHẨM YÊU THÍCH / TRẠNG THÁI TRỐNG === */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-96 bg-surface-container rounded-lg animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-14 text-center space-y-4">
          <span className="material-symbols-outlined text-[48px] text-outline">favorite</span>
          <h2 className="text-title-lg text-primary">Chưa có sản phẩm yêu thích nào</h2>
          <Link
            href="/products"
            className="inline-block px-6 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-widest"
          >
            Khám Phá Sản Phẩm
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
