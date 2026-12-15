'use client';

/**
 * Tên file: frontend/src/app/(store)/products/[slug]/page.jsx
 * Phân hệ: Trang Khách hàng (Storefront)
 * Route URL: /products/[slug]
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 04/14 — Chi tiết Sản phẩm & Chọn biến thể SKU
 * API Back-end sử dụng:
 *   - GET /api/products/:slug: Lấy chi tiết sản phẩm, danh sách biến thể SKU, đánh giá khách hàng và sản phẩm liên quan
 *   - POST /api/wishlist/toggle (qua AuthContext.toggleWishlist): Thêm hoặc bỏ sản phẩm khỏi danh sách yêu thích
 * Chức năng chính:
 *   - Hiển thị thư viện ảnh sản phẩm và cập nhật ảnh theo biến thể màu sắc được chọn
 *   - Chọn cặp biến thể Màu sắc + Kích cỡ -> xác định đúng mã SKU, đơn giá và số lượng tồn kho (stock)
 *   - Chặn vượt quá tồn kho, thêm sản phẩm vào Giỏ hàng (CartContext) hoặc Mua ngay (/cart)
 *   - Hiển thị đánh giá khách hàng và danh sách sản phẩm liên quan
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { fetchApi, formatPrice, formatDate, FALLBACK_IMG } from '@/services/api';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import ProductCard from '@/components/ProductCard';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const router = useRouter();
  const { addToCart } = useCart();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { showToast } = useToast();

  // Nhóm state của trang chi tiết sản phẩm:
  // - data: gói dữ liệu trả về từ GET /api/products/:slug gồm { product, variants, reviews, review_summary, related }
  // - activeImage: đường dẫn ảnh đang phóng to ở khung chính bên trái
  // - selectedColor, selectedSize: cặp màu & size khách đang bấm chọn (dùng để tìm ra đúng 1 biến thể SKU)
  // - quantity: số lượng khách muốn mua (luôn nằm trong khoảng 1 .. currentVariant.stock)
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [activeImage, setActiveImage] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);

  // useEffect: Chạy mỗi khi `slug` trên URL thay đổi (VD: từ /products/ao-so-mi-a sang /products/ao-polo-b).
  // Tải thông tin chi tiết sản phẩm và tự động chọn sẵn biến thể còn hàng đầu tiên (stock > 0) để khách dễ mua ngay.
  useEffect(() => {
    async function loadDetail() {
      setLoading(true);
      setQuantity(1);
      try {
        const res = await fetchApi(`/api/products/${slug}`);
        const detail = res.data;
        setData(detail);
        setActiveImage(detail.product.thumbnail || FALLBACK_IMG);

        if (detail.variants && detail.variants.length > 0) {
          const firstAvailable =
            detail.variants.find((v) => v.stock > 0) || detail.variants[0];
          setSelectedColor(firstAvailable.color);
          setSelectedSize(firstAvailable.size);
          const colorImg =
            firstAvailable.variant_image ||
            (detail.variants.find((v) => v.color === firstAvailable.color && v.variant_image) || {})
              .variant_image ||
            detail.product.thumbnail ||
            FALLBACK_IMG;
          setActiveImage(colorImg);
        }
      } catch (err) {
        setData(null);
      } finally {
        setLoading(false);
      }
    }
    if (slug) loadDetail();
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-16 text-center text-outline">
        Đang tải thông tin sản phẩm...
      </div>
    );
  }

  if (!data || !data.product) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="text-headline-md font-headline-md text-primary">Không tìm thấy sản phẩm</h1>
        <Link
          href="/products"
          className="inline-block px-6 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase"
        >
          Quay lại danh sách sản phẩm
        </Link>
      </div>
    );
  }

  const { product, variants = [], reviews = [], review_summary, related = [] } = data;
  const isLiked = wishlistIds.includes(String(product._id));

  // BƯỚC 1 — Tách danh sách MÀU SẮC duy nhất từ mảng `variants`:
  // Vì trong DB có nhiều biến thể cùng màu nhưng khác size (VD: Trắng-S, Trắng-M, Trắng-L),
  // ta dùng `Set` (seenColors) để ghi nhớ màu đã gặp, giúp nút chọn màu không bị lặp lại.
  const colors = [];
  const seenColors = new Set();
  for (const v of variants) {
    if (!seenColors.has(v.color)) {
      seenColors.add(v.color);
      colors.push({ color: v.color, hex: v.color_hex || '#121316' });
    }
  }

  // BƯỚC 2 — Tách danh sách SIZE và tìm đúng biến thể SKU (`currentVariant`) khớp 2 điều kiện:
  // - sizesForColor: các size thuộc màu đang chọn (dùng để đánh dấu nút size nào đang active).
  // - allSizes: tất cả các size có ở sản phẩm này (dùng `new Set` để loại trùng, hiển thị đầy đủ dãy nút size;
  //   size nào không có ở màu đang chọn hoặc stock <= 0 sẽ bị làm mờ `disabled`).
  const sizesForColor = variants
    .filter((v) => v.color === selectedColor)
    .map((v) => v.size);
  const allSizes = Array.from(new Set(variants.map((v) => v.size)));

  // Tìm chính xác 1 object biến thể SKU khớp đồng thời `selectedColor` VÀ `selectedSize`
  // -> từ `currentVariant` này ta lấy được mã SKU, đơn giá riêng và số lượng tồn kho (stock).
  const currentVariant = variants.find(
    (v) => v.color === selectedColor && v.size === selectedSize
  );

  // BƯỚC 3 — Tính giá hiển thị (`displayPrice`) theo thứ tự ưu tiên fallback:
  // 1) Nếu đã chọn được `currentVariant` có giá riêng -> dùng `currentVariant.price` (kể cả khi giá = 0)
  // 2) Nếu chưa có biến thể -> fallback về `product.sale_price` (nếu có khuyến mãi), cuối cùng là `product.base_price`
  const fallbackProductPrice =
    product.sale_price !== null && product.sale_price !== undefined
      ? product.sale_price
      : product.base_price;
  const displayPrice =
    currentVariant && currentVariant.price !== null && currentVariant.price !== undefined
      ? currentVariant.price
      : fallbackProductPrice;
  const showBasePriceStrike =
    typeof product.base_price === 'number' &&
    typeof displayPrice === 'number' &&
    displayPrice < product.base_price;

  // BƯỚC 4 — Gom toàn bộ ảnh cho thanh thumbnail bên dưới khung ảnh chính:
  // Kết hợp ảnh đại diện (thumbnail) + mảng ảnh phụ (gallery) + ảnh riêng từng biến thể màu (variant_image),
  // sau đó lọc bỏ giá trị rỗng (`.filter(Boolean)`) và dùng `new Set(...)` để loại bỏ các URL trùng nhau.
  const galleryImages = Array.from(
    new Set(
      [
        product.thumbnail,
        ...(product.gallery || []),
        ...variants.map((v) => v.variant_image).filter(Boolean),
      ].filter(Boolean)
    )
  );

  // Xử lý khi người dùng bấm chọn một MÀU SẮC mới:
  // 1) Cập nhật `selectedColor` sang màu mới.
  // 2) Tìm biến thể phù hợp nhất ở màu mới theo thứ tự ưu tiên:
  //    cùng `selectedSize` hiện tại -> biến thể đầu tiên còn hàng (`stock > 0`) -> biến thể đầu tiên bất kỳ.
  // 3) Nếu biến thể đó có ảnh riêng (`variant_image`) thì đổi luôn ảnh chính bên trái và reset `quantity` về 1.
  function handleSelectColor(colorName) {
    setSelectedColor(colorName);
    const matching = variants.filter((v) => v.color === colorName);
    const sameSize = matching.find((v) => v.size === selectedSize);
    const chosen = sameSize || matching.find((v) => v.stock > 0) || matching[0];
    if (chosen) {
      setSelectedSize(chosen.size);
    }
    const colorImg =
      (chosen && chosen.variant_image) ||
      (matching.find((v) => v.variant_image) || {}).variant_image ||
      product.thumbnail ||
      FALLBACK_IMG;
    setActiveImage(colorImg);
    setQuantity(1);
  }

  // Xử lý nút "Thêm Vào Giỏ Hàng" (redirectToCheckout = false) và nút "Mua Ngay" (redirectToCheckout = true):
  // - Chặn nếu chưa tìm thấy `currentVariant` hợp lệ hoặc biến thể đã hết hàng (`currentVariant.stock <= 0`).
  // - Đẩy đầy đủ thông tin biến thể SKU vào CartContext (tự lưu xuống localStorage).
  // - Nếu bấm "Mua Ngay" thì chuyển thẳng sang trang /cart để khách kiểm tra và tiến hành đặt hàng.
  function handleAddToCart(redirectToCheckout = false) {
    if (!currentVariant) {
      showToast('Vui lòng chọn đầy đủ màu sắc và kích cỡ', 'error');
      return;
    }
    if (currentVariant.stock <= 0) {
      showToast('Biến thể này hiện đã hết hàng', 'error');
      return;
    }
    const variantThumb =
      currentVariant.variant_image ||
      (variants.find((v) => v.color === currentVariant.color && v.variant_image) || {})
        .variant_image ||
      product.thumbnail;
    addToCart({
      variant_id: currentVariant._id,
      product_id: product._id,
      name: product.name,
      slug: product.slug,
      thumbnail: variantThumb,
      sku: currentVariant.sku,
      size: currentVariant.size,
      color: currentVariant.color,
      price: currentVariant.price,
      stock: currentVariant.stock,
      quantity,
    });
    showToast('Đã thêm sản phẩm vào giỏ hàng');
    if (redirectToCheckout) {
      router.push('/cart');
    }
  }

  // Thêm/bỏ sản phẩm khỏi danh sách yêu thích (yêu cầu đăng nhập)
  async function handleToggleWishlist() {
    if (!user) {
      showToast('Vui lòng đăng nhập để lưu sản phẩm yêu thích', 'info');
      router.push('/login');
      return;
    }
    try {
      const liked = await toggleWishlist(product._id);
      showToast(liked ? 'Đã thêm vào yêu thích' : 'Đã bỏ khỏi yêu thích');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-14">
      {/* === THANH ĐIỀU HƯỚNG BREADCRUMB === */}
      {/* Breadcrumb */}
      <nav className="text-body-sm text-outline flex items-center gap-2 flex-wrap">
        <Link href="/" className="hover:text-primary">
          Trang chủ
        </Link>
        <span>/</span>
        <Link href="/products" className="hover:text-primary">
          Sản phẩm
        </Link>
        {product.category_id && (
          <>
            <span>/</span>
            <Link
              href={`/products?category=${product.category_id.slug}`}
              className="hover:text-primary"
            >
              {product.category_id.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-primary font-medium">{product.name}</span>
      </nav>

      {/* === KHU VỰC CHI TIẾT SẢN PHẨM & CHỌN BIẾN THỂ SKU === */}
      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* === PHẦN 1: THƯ VIỆN ẢNH SẢN PHẨM === */}
        {/* Ảnh sản phẩm */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[4/5] bg-surface-container-lowest border border-surface-variant rounded-lg overflow-hidden">
            <img
              src={activeImage || FALLBACK_IMG}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {galleryImages.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(img)}
                  className={`aspect-square rounded-lg overflow-hidden border-2 ${
                    activeImage === img ? 'border-primary' : 'border-surface-variant'
                  }`}
                >
                  <img src={img} alt={`Ảnh ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* === PHẦN 2: THÔNG TIN GIÁ, CHỌN MÀU/SIZE SKU & NÚT ĐẶT MUA === */}
        {/* Thông tin & Chọn biến thể SKU */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2 border-b border-surface-variant pb-5">
            {product.category_id && (
              <p className="text-label-md uppercase tracking-widest text-secondary">
                {product.category_id.name}
              </p>
            )}
            <h1 className="text-headline-md sm:text-headline-lg font-headline-md text-primary">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-body-sm text-outline">
              <span className="flex items-center gap-1 text-primary font-medium">
                <span
                  className="material-symbols-outlined text-secondary text-[16px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  star
                </span>
                {review_summary && review_summary.avg_rating > 0
                  ? `${review_summary.avg_rating} (${review_summary.total_reviews} đánh giá)`
                  : 'Chưa có đánh giá'}
              </span>
              <span>|</span>
              <span>Đã bán: {product.sold_count || 0}</span>
              <span>|</span>
              <span>
                SKU:{' '}
                <strong className="text-primary">
                  {(currentVariant && currentVariant.sku) || 'Chưa chọn'}
                </strong>
              </span>
            </div>
          </div>

          {/* Giá */}
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-primary">{formatPrice(displayPrice)}</span>
            {showBasePriceStrike && (
              <span className="text-body-lg text-outline line-through">
                {formatPrice(product.base_price)}
              </span>
            )}
          </div>

          {/* Chọn màu sắc */}
          <div className="space-y-2.5">
            <p className="text-body-sm font-semibold text-primary">
              Màu sắc: <span className="font-normal text-on-surface-variant">{selectedColor}</span>
            </p>
            <div className="flex flex-wrap gap-2.5">
              {colors.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  onClick={() => handleSelectColor(c.color)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-body-sm transition-colors ${
                    selectedColor === c.color
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-surface-variant bg-surface-container-lowest hover:border-primary'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-outline-variant"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.color}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Chọn kích cỡ */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-body-sm font-semibold text-primary">
                Kích cỡ (Size): <span className="font-normal text-on-surface-variant">{selectedSize}</span>
              </p>
              <span className="text-body-sm text-outline">
                {currentVariant
                  ? currentVariant.stock > 0
                    ? `Còn ${currentVariant.stock} sản phẩm`
                    : 'Tạm hết hàng'
                  : 'Không có sẵn biến thể này'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {allSizes.map((sz) => {
                const variantForSize = variants.find(
                  (v) => v.color === selectedColor && v.size === sz
                );
                const disabled = !variantForSize || variantForSize.stock <= 0;
                const active = selectedSize === sz && sizesForColor.includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedSize(sz);
                      setQuantity(1);
                    }}
                    className={`min-w-[48px] px-4 py-2 rounded-lg border text-body-sm font-medium transition-colors disabled:opacity-35 disabled:line-through ${
                      active
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-surface-variant bg-surface-container-lowest hover:border-primary'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Số lượng & Nút mua */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="inline-flex items-center border border-surface-variant rounded-lg bg-surface-container-lowest">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 hover:bg-surface-container text-primary"
              >
                −
              </button>
              <span className="px-4 py-2.5 text-body-md font-semibold min-w-[44px] text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) =>
                    Math.min((currentVariant && currentVariant.stock) || 1, q + 1)
                  )
                }
                className="px-3.5 py-2.5 hover:bg-surface-container text-primary"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!currentVariant || currentVariant.stock <= 0}
              onClick={() => handleAddToCart(false)}
              className="flex-1 bg-primary text-on-primary py-3 px-6 rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-40 transition-colors"
            >
              Thêm Vào Giỏ Hàng
            </button>

            <button
              type="button"
              onClick={handleToggleWishlist}
              className="p-3 rounded-lg border border-surface-variant bg-surface-container-lowest hover:border-primary"
              title="Yêu thích"
            >
              <span
                className={`material-symbols-outlined text-[22px] ${
                  isLiked ? 'text-error' : 'text-on-surface-variant'
                }`}
                style={{ fontVariationSettings: isLiked ? "'FILL' 1" : "'FILL' 0" }}
              >
                favorite
              </span>
            </button>
          </div>

          <button
            type="button"
            disabled={!currentVariant || currentVariant.stock <= 0}
            onClick={() => handleAddToCart(true)}
            className="w-full border border-primary text-primary py-3 rounded-lg text-label-md uppercase tracking-widest hover:bg-primary hover:text-on-primary disabled:opacity-40 transition-colors"
          >
            Mua Ngay &amp; Thanh Toán
          </button>

          {/* === MÔ TẢ CHI TIẾT & CHẤT LIỆU SẢN PHẨM === */}
          {/* Chất liệu & Mô tả */}
          <div className="pt-4 border-t border-surface-variant space-y-3 text-body-md text-on-surface-variant">
            {product.material && (
              <p>
                <strong className="text-primary">Chất liệu:</strong> {product.material}
              </p>
            )}
            <p className="leading-relaxed whitespace-pre-line">{product.description}</p>
          </div>
        </div>
      </div>

      {/* === PHẦN 3: ĐÁNH GIÁ TỪ KHÁCH HÀNG === */}
      {/* Đánh giá từ khách hàng */}
      <section className="pt-10 border-t border-surface-variant space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-headline-sm font-headline-sm text-primary">
              Đánh Giá Từ Khách Hàng ({reviews.length})
            </h2>
            <p className="text-body-sm text-outline">
              Chỉ khách hàng đã mua và hoàn thành đơn hàng mới có thể gửi đánh giá trong trang Cá nhân.
            </p>
          </div>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-8 text-center text-outline text-body-sm">
            Sản phẩm chưa có đánh giá nào.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div
                key={rev._id}
                className="bg-surface-container-lowest border border-surface-variant rounded-lg p-5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-primary">
                    {(rev.user_id && rev.user_id.full_name) || 'Khách hàng NMEN'}
                  </p>
                  <span className="text-body-sm text-outline">{formatDate(rev.created_at)}</span>
                </div>
                <div className="flex items-center text-secondary">
                  {Array.from({ length: 5 }, (_, i) => (
                    <span
                      key={i}
                      className="material-symbols-outlined text-[16px]"
                      style={{
                        fontVariationSettings: i < rev.rating ? "'FILL' 1" : "'FILL' 0",
                      }}
                    >
                      star
                    </span>
                  ))}
                </div>
                <p className="text-body-sm text-on-surface-variant">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* === PHẦN 4: DANH SÁCH SẢN PHẨM LIÊN QUAN === */}
      {/* Sản phẩm liên quan */}
      {related.length > 0 && (
        <section className="pt-10 border-t border-surface-variant space-y-6">
          <h2 className="text-headline-sm font-headline-sm text-primary">Sản Phẩm Liên Quan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
