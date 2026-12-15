/**
 * Tên file: components/ProductCard.jsx
 * Phân hệ: Component dùng chung / Thẻ hiển thị Sản phẩm (Storefront)
 * Màn hình tương ứng trong báo cáo ĐATN: Trang chủ (/), Danh sách sản phẩm (/products), Lookbook (/lookbook), Yêu thích (/wishlist)
 * Vai trò chính:
 *   - Hiển thị ảnh đại diện, huy hiệu giảm giá (%) hoặc hết hàng, nút thêm/bỏ yêu thích.
 *   - Hiển thị danh mục, tên sản phẩm, giá bán (giá khuyến mãi + giá gốc gạch ngang), các chấm màu sắc biến thể, điểm đánh giá sao và số lượng đã bán.
 * Context & API sử dụng: `useAuth` (`toggleWishlist`), `useToast` (`showToast`), gọi `POST /api/wishlist/:productId` thông qua AuthContext.
 */
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatPrice, FALLBACK_IMG } from '@/services/api';

export default function ProductCard({ product }) {
  const router = useRouter();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { showToast } = useToast();

  // Chuẩn hóa ID sản phẩm sang chuỗi để so sánh với danh sách wishlistIds
  const pid = String(product._id);
  const isLiked = wishlistIds.includes(pid);

  // Tính toán giá hiển thị ưu tiên từ các biến thể SKU đang hoạt động (fallback về giá sản phẩm cha)
  const activeVariantPrices = (product.variants || [])
    .filter((v) => v && v.status !== 'inactive' && typeof v.price === 'number' && Number.isFinite(v.price))
    .map((v) => v.price);

  const fallbackPrice =
    product.sale_price !== null && product.sale_price !== undefined
      ? product.sale_price
      : product.base_price;

  const minVariantPrice =
    activeVariantPrices.length > 0
      ? Math.min(...activeVariantPrices)
      : product.min_variant_price !== null && product.min_variant_price !== undefined
      ? product.min_variant_price
      : null;

  const maxVariantPrice =
    activeVariantPrices.length > 0
      ? Math.max(...activeVariantPrices)
      : product.max_variant_price !== null && product.max_variant_price !== undefined
      ? product.max_variant_price
      : null;

  const displayPrice = minVariantPrice !== null ? minVariantPrice : fallbackPrice;
  const hasPriceRange =
    minVariantPrice !== null && maxVariantPrice !== null && minVariantPrice !== maxVariantPrice;

  const hasSale =
    typeof product.base_price === 'number' &&
    product.base_price > 0 &&
    typeof displayPrice === 'number' &&
    displayPrice < product.base_price;

  const discountPercent = hasSale
    ? Math.round(((product.base_price - displayPrice) / product.base_price) * 100)
    : 0;

  // Lấy danh sách màu duy nhất để hiển thị chấm màu
  const uniqueColors = [];
  const seenColor = new Set();
  for (const v of product.variants || []) {
    if (v.color && !seenColor.has(v.color)) {
      seenColor.add(v.color);
      uniqueColors.push({ color: v.color, hex: v.color_hex || '#121316' });
    }
  }

  /** Xử lý bấm nút trái tim Yêu thích (yêu cầu đăng nhập trước khi gọi API wishlist) */
  async function handleToggleLike(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast('Vui lòng đăng nhập để lưu sản phẩm yêu thích', 'info');
      router.push('/login');
      return;
    }
    try {
      const liked = await toggleWishlist(product._id);
      showToast(liked ? 'Đã thêm vào danh sách yêu thích' : 'Đã bỏ khỏi danh sách yêu thích');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="group bg-surface-container-lowest border border-surface-variant rounded-lg overflow-hidden flex flex-col hover:border-secondary transition-all duration-200">
      {/* === PHẦN ẢNH SẢN PHẨM, HUY HIỆU GIẢM GIÁ & NÚT YÊU THÍCH === */}
      <Link href={`/products/${product.slug}`} className="relative aspect-[3/4] bg-surface-container-low overflow-hidden block">
        <img
          src={product.thumbnail || FALLBACK_IMG}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {hasSale && (
            <span className="px-2 py-0.5 bg-error text-on-error text-label-sm uppercase rounded">
              -{discountPercent}%
            </span>
          )}
          {product.status === 'out' && (
            <span className="px-2 py-0.5 bg-primary text-on-primary text-label-sm uppercase rounded">
              Hết hàng
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleToggleLike}
          title={isLiked ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-surface/90 border border-surface-variant flex items-center justify-center hover:bg-surface transition-colors"
        >
          <span
            className={`material-symbols-outlined text-[18px] ${
              isLiked ? 'text-error' : 'text-on-surface-variant'
            }`}
            style={{ fontVariationSettings: isLiked ? "'FILL' 1" : "'FILL' 0" }}
          >
            favorite
          </span>
        </button>
      </Link>

      {/* === PHẦN THÔNG TIN TÊN, GIÁ BÁN, CHẤM MÀU & ĐÁNH GIÁ === */}
      <div className="p-4 flex flex-col flex-grow justify-between gap-2">
        <div>
          {product.category_id && product.category_id.name && (
            <p className="text-label-sm uppercase tracking-wider text-outline mb-1">
              {product.category_id.name}
            </p>
          )}
          <Link
            href={`/products/${product.slug}`}
            className="text-title-md text-primary hover:text-secondary transition-colors line-clamp-2"
          >
            {product.name}
          </Link>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-title-md font-bold text-primary">
              {hasPriceRange ? `Từ ${formatPrice(displayPrice)}` : formatPrice(displayPrice)}
            </span>
            {hasSale && (
              <span className="text-body-sm text-outline line-through">
                {formatPrice(product.base_price)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between text-body-sm text-outline">
            <div className="flex items-center gap-1.5">
              {uniqueColors.slice(0, 4).map((c) => (
                <span
                  key={c.color}
                  title={c.color}
                  className="w-3.5 h-3.5 rounded-full border border-outline-variant"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              {product.avg_rating > 0 && (
                <>
                  <span
                    className="material-symbols-outlined text-secondary text-[14px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span>{product.avg_rating}</span>
                  <span>·</span>
                </>
              )}
              <span>Đã bán {product.sold_count || 0}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
