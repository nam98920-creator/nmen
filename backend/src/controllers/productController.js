/**
 * @file productController.js
 * @description Phân hệ: Controller Quản lý Sản phẩm & Biến thể SKU (Product Controller).
 *
 * Vai trò chính:
 * - Cung cấp API Storefront: lọc/tìm kiếm/phân trang sản phẩm, lấy sản phẩm nổi bật (mới nhất & bán chạy), lấy bộ lọc kích cỡ/màu sắc/danh mục, kiểm tra tồn kho giỏ hàng (`validateCart`), và xem chi tiết sản phẩm theo `slug`.
 * - Cung cấp API Admin CMS: danh sách sản phẩm kèm cảnh báo sắp hết hàng (`low_stock_variants`), tạo/sửa/xóa sản phẩm (Soft Delete nếu đã phát sinh đơn hàng) và thêm/sửa/xóa biến thể SKU (tự động đồng bộ trạng thái `out`/`active`).
 *
 * Collection sử dụng:
 * - `Product` (`products`): thông tin sản phẩm gốc (`base_price`, `sale_price`, `sold_count`, `status`).
 * - `ProductVariant` (`productvariants`): biến thể theo `sku`, `size`, `color`, `price`, `stock`, `status`.
 * - `Category` (`categories`): liên kết danh mục cha/con khi lọc và tạo/sửa sản phẩm.
 * - `Review` (`reviews`): tính điểm đánh giá trung bình (`avg_rating`) và thống kê số sao.
 * - `OrderDetail` (`orderdetails`): kiểm tra sản phẩm/biến thể đã có đơn hàng chưa để quyết định Soft Delete hay Hard Delete.
 *
 * Màn hình / Route liên quan:
 * - Storefront (Trang chủ, `/products`, `/products/[slug]`, `/cart`):
 *   `GET /api/products`, `GET /api/products/featured`, `GET /api/products/filters`,
 *   `POST /api/products/validate-cart`, `POST /api/cart/validate`, `GET /api/products/:slug`
 * - Admin CMS (`/admin/products`, `/admin/products/[id]`):
 *   `GET/POST /api/admin/products`, `GET/PUT/DELETE /api/admin/products/:id`,
 *   `POST/PUT/DELETE /api/admin/products/:id/variants(/:variantId)`
 *
 * Danh sách hàm export:
 * - Storefront: `getProducts`, `getFeaturedProducts`, `getProductFilters`, `validateCart`, `getProductBySlug`
 * - Admin: `adminGetProducts`, `adminGetProductById`, `adminCreateProduct`, `adminUpdateProduct`, `adminDeleteProduct`, `adminAddVariant`, `adminUpdateVariant`, `adminDeleteVariant`
 */

const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const Review = require('../models/Review');
const OrderDetail = require('../models/OrderDetail');

/**
 * Helper thoát ký tự đặc biệt của RegExp để tìm kiếm chuỗi an toàn (chống lỗi Regex / ReDoS).
 *
 * @param {string} text - Từ khóa tìm kiếm thô.
 * @returns {string} Chuỗi đã escape ký tự đặc biệt.
 */
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Helper kiểm tra giá trị có phải là số không âm hợp lệ (>= 0) hay không.
 * Hỗ trợ cả kiểu `number` lẫn `string` số từ form/JSON.
 *
 * @param {number|string} val - Giá trị cần kiểm tra (giá bán, tồn kho).
 * @returns {boolean} `true` nếu là số hữu hạn >= 0.
 */
function isNonNegNumber(val) {
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) && n >= 0;
  }
  return false;
}

/**
 * Helper chuyển tên sản phẩm tiếng Việt có dấu thành URL slug chuẩn SEO.
 *
 * @param {string} text - Chuỗi đầu vào.
 * @returns {string} Chuỗi slug chữ thường.
 */
function makeSlug(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Helper bổ sung metadata cho danh sách sản phẩm: danh sách biến thể (`variants`),
 * tổng tồn kho (`total_stock`), điểm đánh giá trung bình (`avg_rating`) và số lượt đánh giá (`review_count`).
 *
 * @param {Array<object>} products - Mảng document Product (lean).
 * @param {boolean} [includeInactiveVariants=false] - `true` ở trang Admin để hiển thị cả biến thể ngừng bán.
 * @returns {Promise<Array<object>>} Mảng sản phẩm đã được làm giàu dữ liệu.
 */
/**
 * Helper tính giá hiệu lực hiển thị của sản phẩm dựa trên các biến thể đang hoạt động (`status === 'active'`).
 * Nếu sản phẩm chưa có biến thể active thì fallback về `sale_price` (nếu có) hoặc `base_price`.
 */
function computeEffectivePriceInfo(product, variants = []) {
  const activePrices = (variants || [])
    .filter((v) => v && v.status !== 'inactive' && typeof v.price === 'number' && Number.isFinite(v.price))
    .map((v) => v.price);

  const fallbackPrice =
    product.sale_price !== null && product.sale_price !== undefined
      ? product.sale_price
      : product.base_price;

  if (activePrices.length > 0) {
    const min_variant_price = Math.min(...activePrices);
    const max_variant_price = Math.max(...activePrices);
    return {
      effective_price: min_variant_price,
      min_variant_price,
      max_variant_price,
    };
  }

  return {
    effective_price: fallbackPrice,
    min_variant_price: null,
    max_variant_price: null,
  };
}

/**
 * Gắn thêm danh sách biến thể, tổng tồn kho và điểm đánh giá cho danh sách sản phẩm.
 */
async function attachProductMeta(products, includeInactiveVariants = false) {
  if (!products.length) return [];

  const productIds = products.map((p) => p._id);
  const variantFilter = { product_id: { $in: productIds } };
  if (!includeInactiveVariants) {
    variantFilter.status = 'active';
  }

  const [variants, reviews] = await Promise.all([
    ProductVariant.find(variantFilter).lean(),
    Review.find({ product_id: { $in: productIds }, status: 'visible' }).select('product_id rating').lean(),
  ]);

  const variantMap = {};
  for (const v of variants) {
    const pid = String(v.product_id);
    if (!variantMap[pid]) variantMap[pid] = [];
    variantMap[pid].push(v);
  }

  const reviewMap = {};
  for (const r of reviews) {
    const pid = String(r.product_id);
    if (!reviewMap[pid]) reviewMap[pid] = { sum: 0, count: 0 };
    reviewMap[pid].sum += r.rating;
    reviewMap[pid].count += 1;
  }

  return products.map((p) => {
    const pid = String(p._id);
    const pVariants = variantMap[pid] || [];
    const activeVariants = includeInactiveVariants
      ? pVariants.filter((v) => v.status === 'active')
      : pVariants;
    const total_stock = pVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
    const rev = reviewMap[pid] || { sum: 0, count: 0 };
    const avg_rating = rev.count > 0 ? Number((rev.sum / rev.count).toFixed(1)) : 0;
    const priceInfo = computeEffectivePriceInfo(p, activeVariants);

    return {
      ...p,
      variants: pVariants,
      total_stock,
      avg_rating,
      review_count: rev.count,
      ...priceInfo,
    };
  });
}

/**
 * Lấy danh sách sản phẩm công khai cho Storefront với bộ lọc đa tiêu chí, sắp xếp và phân trang.
 *
 * - Route: `GET /api/products`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào (`req.query`): `{ page?, limit?, category? (slug|id), search?, size?, color?, minPrice?, maxPrice?, sort? ('price_asc'|'price_desc'|'best_seller'|...) }`
 * - Luồng xử lý:
 *   1. Mặc định loại bỏ sản phẩm `status: 'hidden'`.
 *   2. Nếu có `category`: hỗ trợ tra cứu theo `ObjectId` hoặc `slug` và gom luôn sản phẩm của các danh mục con trực thuộc.
 *   3. Nếu có `size`/`color`: lọc các `product_id` thỏa mãn từ `ProductVariant`.
 *   4. Nếu có `minPrice`/`maxPrice`: lọc theo giá hiệu lực (`sale_price` nếu có, ngược lại `base_price`).
 *   5. Nếu sắp xếp theo giá (`price_asc`/`price_desc`): sắp xếp theo giá hiệu lực trên tập kết quả rồi cắt trang; các kiểu khác sắp xếp trực tiếp trong MongoDB, sau đó gắn metadata qua `attachProductMeta`.
 */
async function getProducts(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const { category, search, size, color, minPrice, maxPrice, sort } = req.query;

    const filter = { status: { $ne: 'hidden' } };

    // Lọc theo danh mục (hỗ trợ cả slug và id, gồm cả danh mục con)
    if (typeof category === 'string' && category.trim()) {
      const catKey = category.trim();
      const catQuery = mongoose.isValidObjectId(catKey)
        ? { _id: catKey, status: 'active' }
        : { slug: catKey, status: 'active' };
      const cat = await Category.findOne(catQuery).lean();
      if (!cat) {
        return res.json({
          success: true,
          message: 'Không tìm thấy sản phẩm phù hợp',
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        });
      }
      const childCats = await Category.find({ parent_id: cat._id, status: 'active' }).select('_id').lean();
      const catIds = [cat._id, ...childCats.map((c) => c._id)];
      filter.category_id = { $in: catIds };
    }

    // Tìm kiếm theo tên hoặc chất liệu
    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { material: regex }];
    }

    // Lọc theo size / color qua Product_Variants
    if ((typeof size === 'string' && size.trim()) || (typeof color === 'string' && color.trim())) {
      const variantFilter = { status: 'active' };
      if (typeof size === 'string' && size.trim()) {
        variantFilter.size = size.trim();
      }
      if (typeof color === 'string' && color.trim()) {
        variantFilter.color = new RegExp(`^${escapeRegex(color.trim())}$`, 'i');
      }
      const matchedProductIds = await ProductVariant.distinct('product_id', variantFilter);
      filter._id = { $in: matchedProductIds };
    }

    // Lọc theo khoảng giá bán hiệu lực (tính từ giá biến thể SKU active, fallback về sale_price/base_price)
    const minP = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const maxP = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;
    const hasMinP = minP !== null && Number.isFinite(minP);
    const hasMaxP = maxP !== null && Number.isFinite(maxP);
    const hasPriceFilter = hasMinP || hasMaxP;

    let products = [];
    let total = 0;

    if (hasPriceFilter || sort === 'price_asc' || sort === 'price_desc') {
      const allMatched = await Product.find(filter)
        .populate('category_id', 'name slug')
        .lean();

      const matchedIds = allMatched.map((p) => p._id);
      const activeVariants = matchedIds.length
        ? await ProductVariant.find({ product_id: { $in: matchedIds }, status: 'active' })
            .select('product_id price status')
            .lean()
        : [];

      const activeVariantMap = {};
      for (const v of activeVariants) {
        const pid = String(v.product_id);
        if (!activeVariantMap[pid]) activeVariantMap[pid] = [];
        activeVariantMap[pid].push(v);
      }

      let scored = allMatched.map((p) => {
        const pInfo = computeEffectivePriceInfo(p, activeVariantMap[String(p._id)] || []);
        return { product: p, effectivePrice: pInfo.effective_price };
      });

      if (hasMinP) {
        scored = scored.filter((item) => item.effectivePrice >= minP);
      }
      if (hasMaxP) {
        scored = scored.filter((item) => item.effectivePrice <= maxP);
      }

      if (sort === 'price_asc' || sort === 'price_desc') {
        scored.sort((a, b) =>
          sort === 'price_asc'
            ? a.effectivePrice - b.effectivePrice
            : b.effectivePrice - a.effectivePrice
        );
      } else if (sort === 'best_seller' || sort === 'bestseller') {
        scored.sort((a, b) => {
          const soldDiff = (b.product.sold_count || 0) - (a.product.sold_count || 0);
          if (soldDiff !== 0) return soldDiff;
          return new Date(b.product.created_at) - new Date(a.product.created_at);
        });
      } else {
        scored.sort((a, b) => new Date(b.product.created_at) - new Date(a.product.created_at));
      }

      total = scored.length;
      const start = (page - 1) * limit;
      products = scored.slice(start, start + limit).map((item) => item.product);
    } else {
      let sortOption = { created_at: -1 };
      if (sort === 'best_seller' || sort === 'bestseller') sortOption = { sold_count: -1, created_at: -1 };

      const skip = (page - 1) * limit;
      [products, total] = await Promise.all([
        Product.find(filter)
          .populate('category_id', 'name slug')
          .sort(sortOption)
          .skip(skip)
          .limit(limit)
          .lean(),
        Product.countDocuments(filter),
      ]);
    }

    const enriched = await attachProductMeta(products);

    return res.json({
      success: true,
      message: 'Lấy danh sách sản phẩm thành công',
      data: enriched,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy danh sách sản phẩm nổi bật hiển thị trên Trang chủ (8 sản phẩm mới nhất & 8 sản phẩm bán chạy nhất).
 *
 * - Route: `GET /api/products/featured`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý: Truy vấn song song top 8 `newest` (`created_at: -1`) và top 8 `bestSellers` (`sold_count: -1`) có `status: 'active'`, sau đó gắn metadata qua `attachProductMeta`.
 */
async function getFeaturedProducts(req, res, next) {
  try {
    const [newestRaw, bestSellersRaw] = await Promise.all([
      Product.find({ status: 'active' })
        .populate('category_id', 'name slug')
        .sort({ created_at: -1 })
        .limit(8)
        .lean(),
      Product.find({ status: 'active' })
        .populate('category_id', 'name slug')
        .sort({ sold_count: -1, created_at: -1 })
        .limit(8)
        .lean(),
    ]);

    const [newest, bestSellers] = await Promise.all([
      attachProductMeta(newestRaw),
      attachProductMeta(bestSellersRaw),
    ]);

    return res.json({
      success: true,
      message: 'Lấy sản phẩm nổi bật thành công',
      data: { newest, bestSellers },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy dữ liệu tùy chọn bộ lọc (Danh mục, Danh sách Size, Danh sách Màu sắc kèm mã hex) cho trang Sản phẩm.
 *
 * - Route: `GET /api/products/filters`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý: Chỉ lấy các `size` và `color` thuộc các biến thể `active` của các sản phẩm đang hiển thị (`status !== 'hidden'`).
 */
async function getProductFilters(req, res, next) {
  try {
    const visibleProducts = await Product.find({ status: { $ne: 'hidden' } })
      .select('_id')
      .lean();
    const visibleProductIds = visibleProducts.map((p) => p._id);

    const [categories, variants] = await Promise.all([
      Category.find({ status: 'active' }).sort({ sort_order: 1 }).lean(),
      ProductVariant.find({
        product_id: { $in: visibleProductIds },
        status: 'active',
      })
        .select('size color color_hex')
        .lean(),
    ]);

    const sizeSet = new Set();
    const colorMap = new Map();

    for (const v of variants) {
      if (v.size) sizeSet.add(v.size);
      if (v.color && !colorMap.has(v.color)) {
        colorMap.set(v.color, v.color_hex || '#121316');
      }
    }

    const colors = Array.from(colorMap.entries()).map(([color, color_hex]) => ({
      color,
      color_hex,
    }));

    return res.json({
      success: true,
      message: 'Lấy dữ liệu bộ lọc sản phẩm thành công',
      data: {
        categories,
        sizes: Array.from(sizeSet),
        colors,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Kiểm tra và chuẩn hóa giỏ hàng từ client đối chiếu với tồn kho & giá thật trong DB.
 *
 * - Route: `POST /api/products/validate-cart` và `POST /api/cart/validate`
 * - Quyền truy cập: Công khai (Public) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ items: [{ variant_id, quantity }] }`
 * - Luồng xử lý:
 *   1. Duyệt từng dòng giỏ hàng, bỏ qua `variant_id` không phải `ObjectId` hợp lệ.
 *   2. Kiểm tra trạng thái hoạt động của biến thể và sản phẩm gốc (`active`).
 *   3. Tự động điều chỉnh số lượng (`adjusted_quantity = Math.min(qty, variant.stock)`), tính `unit_price` theo DB và trả về cảnh báo (`warning`) nếu hết hàng hoặc không đủ số lượng.
 */
async function validateCart(req, res, next) {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items)) {
      return res.status(400).json({
        success: false,
        message: 'Danh sách giỏ hàng không hợp lệ',
      });
    }

    const validatedItems = [];
    let sub_total = 0;

    for (const item of items) {
      if (!item || !mongoose.isValidObjectId(item.variant_id)) continue;
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);

      const variant = await ProductVariant.findById(item.variant_id).lean();
      if (!variant) {
        validatedItems.push({
          variant_id: item.variant_id,
          available: false,
          warning: 'Biến thể sản phẩm không còn tồn tại',
        });
        continue;
      }

      const product = await Product.findById(variant.product_id).lean();
      if (!product || product.status !== 'active' || variant.status !== 'active') {
        validatedItems.push({
          variant_id: variant._id,
          product_id: variant.product_id,
          sku: variant.sku,
          available: false,
          stock: 0,
          warning: 'Sản phẩm hoặc biến thể đã ngừng kinh doanh',
        });
        continue;
      }

      const adjusted_quantity = Math.min(qty, variant.stock);
      const available = variant.stock > 0;
      const lineTotal = available ? adjusted_quantity * variant.price : 0;
      sub_total += lineTotal;

      let warning = '';
      if (!available) {
        warning = `${product.name} (${variant.color} - ${variant.size}) đã hết hàng`;
      } else if (qty > variant.stock) {
        warning = `Số lượng sản phẩm trong kho chỉ còn ${variant.stock} sản phẩm`;
      }

      validatedItems.push({
        variant_id: variant._id,
        product_id: product._id,
        product_name: product.name,
        slug: product.slug,
        thumbnail: variant.variant_image || product.thumbnail,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        color_hex: variant.color_hex,
        unit_price: variant.price,
        stock: variant.stock,
        requested_quantity: qty,
        adjusted_quantity,
        total_price: lineTotal,
        available,
        warning,
      });
    }

    return res.json({
      success: true,
      message: 'Kiểm tra giỏ hàng thành công',
      data: {
        items: validatedItems,
        sub_total,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy thông tin chi tiết sản phẩm theo `slug` kèm biến thể, đánh giá và sản phẩm liên quan.
 *
 * - Route: `GET /api/products/:slug`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào (`req.params`): `{ slug }`
 * - Luồng xử lý:
 *   1. Tìm sản phẩm theo `slug` (`status !== 'hidden'`).
 *   2. Truy vấn song song biến thể `active`, đánh giá `visible` (populate người đánh giá) và tối đa 4 sản phẩm liên quan cùng danh mục.
 *   3. Tổng hợp `review_summary` (điểm trung bình, số lượt đánh giá theo từng mức 1-5 sao) và `total_stock`.
 */
async function getProductBySlug(req, res, next) {
  try {
    const slug = String(req.params.slug || '').trim();
    const product = await Product.findOne({ slug, status: { $ne: 'hidden' } })
      .populate('category_id', 'name slug')
      .lean();

    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    const catId = product.category_id && (product.category_id._id || product.category_id);

    const [variants, reviews, relatedRaw] = await Promise.all([
      ProductVariant.find({ product_id: product._id, status: 'active' }).lean(),
      Review.find({ product_id: product._id, status: 'visible' })
        .populate('user_id', 'full_name avatar')
        .sort({ created_at: -1 })
        .lean(),
      catId
        ? Product.find({
            _id: { $ne: product._id },
            category_id: catId,
            status: 'active',
          })
            .sort({ sold_count: -1 })
            .limit(4)
            .lean()
        : Promise.resolve([]),
    ]);

    const rating_counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let ratingSum = 0;
    for (const r of reviews) {
      ratingSum += r.rating;
      if (rating_counts[r.rating] !== undefined) {
        rating_counts[r.rating] += 1;
      }
    }

    const avg_rating = reviews.length > 0 ? Number((ratingSum / reviews.length).toFixed(1)) : 0;
    const total_stock = variants.reduce((sum, v) => sum + (v.stock || 0), 0);
    const related = await attachProductMeta(relatedRaw);

    return res.json({
      success: true,
      message: 'Lấy chi tiết sản phẩm thành công',
      data: {
        product: { ...product, total_stock },
        variants,
        reviews,
        review_summary: {
          avg_rating,
          total_reviews: reviews.length,
          rating_counts,
        },
        related,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy danh sách sản phẩm cho Admin CMS kèm lọc, tìm kiếm, phân trang và thống kê tổng quan kho.
 *
 * - Route: `GET /api/admin/products`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào (`req.query`): `{ page?, limit?, category?, status?, search? }`
 * - Luồng xử lý:
 *   1. Lọc theo `category` (`ObjectId` hợp lệ), `status` (`active`|`hidden`|`out`) và từ khóa tìm kiếm (`name`, `slug`, `material`).
 *   2. Tính thêm các chỉ số `summary`: tổng sản phẩm, tổng biến thể SKU và số biến thể sắp hết hàng (`stock <= 5` thuộc sản phẩm không bị ẩn).
 *   3. Gắn đầy đủ cả biến thể ngừng bán qua `attachProductMeta(products, true)`.
 */
async function adminGetProducts(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (typeof req.query.category === 'string' && mongoose.isValidObjectId(req.query.category)) {
      filter.category_id = req.query.category;
    }
    if (typeof req.query.status === 'string' && ['active', 'hidden', 'out'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ name: regex }, { slug: regex }, { material: regex }];
    }

    const visibleProducts = await Product.find({ status: { $ne: 'hidden' } }).select('_id').lean();
    const visibleProductIds = visibleProducts.map((p) => p._id);

    const [products, total, total_products, total_variants, low_stock_variants] = await Promise.all([
      Product.find(filter)
        .populate('category_id', 'name slug')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
      Product.countDocuments(),
      ProductVariant.countDocuments(),
      ProductVariant.countDocuments({
        product_id: { $in: visibleProductIds },
        stock: { $lte: 5 },
        status: 'active',
      }),
    ]);

    const items = await attachProductMeta(products, true);

    return res.json({
      success: true,
      message: 'Lấy danh sách sản phẩm quản trị thành công',
      data: {
        items,
        summary: {
          total_products,
          total_variants,
          low_stock_variants,
        },
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy chi tiết một sản phẩm và toàn bộ biến thể SKU của nó theo ID cho Admin CMS.
 *
 * - Route: `GET /api/admin/products/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào (`req.params`): `{ id }`
 * - Luồng xử lý: Kiểm tra `ObjectId` hợp lệ, tìm sản phẩm (404 nếu không thấy) và lấy tất cả biến thể thuộc sản phẩm đó.
 */
async function adminGetProductById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    const product = await Product.findById(id).populate('category_id', 'name slug').lean();
    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    const variants = await ProductVariant.find({ product_id: product._id }).lean();

    return res.json({
      success: true,
      message: 'Lấy chi tiết sản phẩm quản trị thành công',
      data: { ...product, variants },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Tạo mới sản phẩm kèm danh sách biến thể SKU ban đầu trong Admin CMS.
 *
 * - Route: `POST /api/admin/products`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ category_id, name, slug?, base_price, sale_price?, thumbnail, gallery?, material?, description?, status?, variants? }`
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` của `category_id`, giá niêm yết & giá khuyến mãi không âm (`sale_price <= base_price`), xác nhận danh mục tồn tại và `slug` không trùng.
 *   2. Kiểm tra mảng `variants`: không trùng `sku` nội bộ, không trùng cặp `(size, color)` trong sản phẩm, và chưa tồn tại `sku` trong collection `ProductVariant`.
 *   3. Tạo `Product` trước rồi lần lượt tạo các `ProductVariant` liên kết với `product_id` (lấy giá mặc định là giá hiệu lực nếu biến thể không nhập giá riêng).
 */
async function adminCreateProduct(req, res, next) {
  try {
    // === 1. VALIDATE DỮ LIỆU SẢN PHẨM & RÀNG BUỘC GIÁ ===
    const {
      category_id,
      name,
      slug,
      base_price,
      sale_price,
      thumbnail,
      gallery,
      material,
      description,
      status,
      variants,
    } = req.body || {};

    if (!mongoose.isValidObjectId(category_id)) {
      return res.status(400).json({ success: false, message: 'Danh mục sản phẩm không hợp lệ' });
    }
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Tên sản phẩm không được để trống' });
    }
    if (typeof thumbnail !== 'string' || !thumbnail.trim()) {
      return res.status(400).json({ success: false, message: 'Ảnh đại diện sản phẩm không được để trống' });
    }
    if (!isNonNegNumber(base_price)) {
      return res.status(400).json({ success: false, message: 'Giá niêm yết gốc không hợp lệ' });
    }

    let parsedSalePrice = null;
    if (sale_price !== null && sale_price !== '' && sale_price !== undefined) {
      if (!isNonNegNumber(sale_price)) {
        return res.status(400).json({ success: false, message: 'Giá khuyến mãi không hợp lệ' });
      }
      parsedSalePrice = Number(sale_price);
      if (parsedSalePrice > Number(base_price)) {
        return res.status(400).json({
          success: false,
          message: 'Giá khuyến mãi không được lớn hơn giá niêm yết gốc',
        });
      }
    }

    const category = await Category.findById(category_id);
    if (!category) {
      return res.status(400).json({ success: false, message: 'Danh mục không tồn tại' });
    }

    const finalSlug = typeof slug === 'string' && slug.trim() ? makeSlug(slug) : makeSlug(name);
    if (!finalSlug) {
      return res.status(400).json({
        success: false,
        message: 'Đường dẫn slug sản phẩm không hợp lệ',
      });
    }

    const dupSlug = await Product.findOne({ slug: finalSlug });
    if (dupSlug) {
      return res.status(400).json({
        success: false,
        message: 'Mã SKU hoặc đường dẫn sản phẩm đã tồn tại trong hệ thống!',
      });
    }

    // === 2. KIỂM TRA TRÙNG LẶP SKU VÀ CẶP (SIZE, COLOR) TRƯỚC KHI LƯU DB ===
    // Kiểm tra trùng SKU, cặp (size, color) và giá biến thể trước khi tạo sản phẩm
    const variantList = Array.isArray(variants) ? variants : [];
    const seenSkus = new Set();
    const seenPairs = new Set();
    for (const v of variantList) {
      if (
        !v ||
        typeof v.sku !== 'string' ||
        !v.sku.trim() ||
        typeof v.size !== 'string' ||
        !v.size.trim() ||
        typeof v.color !== 'string' ||
        !v.color.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Thông tin biến thể SKU, size và màu sắc không hợp lệ',
        });
      }
      if (v.price !== undefined && v.price !== '' && v.price !== null) {
        if (!isNonNegNumber(v.price)) {
          return res.status(400).json({
            success: false,
            message: 'Giá bán biến thể không hợp lệ',
          });
        }
      }

      const cleanSku = v.sku.trim().toUpperCase();
      if (seenSkus.has(cleanSku)) {
        return res.status(400).json({
          success: false,
          message: 'Mã SKU bị trùng lặp trong danh sách biến thể!',
        });
      }
      seenSkus.add(cleanSku);

      const pairKey = `${v.size.trim()}::${v.color.trim()}`;
      if (seenPairs.has(pairKey)) {
        return res.status(400).json({
          success: false,
          message: 'Cặp kích cỡ và màu sắc bị trùng lặp trong danh sách biến thể!',
        });
      }
      seenPairs.add(pairKey);

      const existedSku = await ProductVariant.findOne({ sku: cleanSku });
      if (existedSku) {
        return res.status(400).json({
          success: false,
          message: `Mã SKU (${cleanSku}) hoặc đường dẫn sản phẩm đã tồn tại trong hệ thống!`,
        });
      }
    }

    // === 3. TẠO DOCUMENT PRODUCT VÀ CÁC BIẾN THỂ SKU ===
    const product = await Product.create({
      category_id,
      name: name.trim(),
      slug: finalSlug,
      base_price: Number(base_price),
      sale_price: parsedSalePrice,
      thumbnail: thumbnail.trim(),
      gallery: Array.isArray(gallery) ? gallery.map((g) => String(g)) : [],
      material: typeof material === 'string' ? material.trim() : '',
      description: typeof description === 'string' ? description.trim() : '',
      status: ['active', 'hidden', 'out'].includes(status) ? status : 'active',
    });

    const defaultVariantPrice = parsedSalePrice !== null ? parsedSalePrice : Number(base_price);
    const createdVariants = [];
    for (const v of variantList) {
      const createdV = await ProductVariant.create({
        product_id: product._id,
        sku: String(v.sku).trim().toUpperCase(),
        size: String(v.size).trim(),
        color: String(v.color).trim(),
        color_hex: typeof v.color_hex === 'string' && v.color_hex.trim() ? v.color_hex.trim() : '#121316',
        variant_image: typeof v.variant_image === 'string' ? v.variant_image.trim() : '',
        price:
          v.price !== undefined && v.price !== '' && v.price !== null
            ? Number(v.price)
            : defaultVariantPrice,
        stock: Math.max(0, parseInt(v.stock, 10) || 0),
        status: ['active', 'inactive'].includes(v.status) ? v.status : 'active',
      });
      createdVariants.push(createdV);
    }

    return res.status(201).json({
      success: true,
      message: 'Tạo sản phẩm và biến thể SKU thành công',
      data: { product, variants: createdVariants },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cập nhật thông tin chung của sản phẩm theo ID (không cập nhật biến thể ở endpoint này).
 *
 * - Route: `PUT /api/admin/products/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: `req.params.id`, `req.body` (`category_id?`, `name?`, `slug?`, `base_price?`, `sale_price?`, `thumbnail?`, `gallery?`, `material?`, `description?`, `status?`)
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` sản phẩm và tìm bản ghi hiện tại.
 *   2. Validate `category_id` (nếu đổi), check trùng `slug` (loại trừ chính nó), kiểm tra giá `sale_price <= base_price`.
 *   3. Cập nhật và lưu lại `Product`.
 */
async function adminUpdateProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    const {
      category_id,
      name,
      slug,
      base_price,
      sale_price,
      thumbnail,
      gallery,
      material,
      description,
      status,
    } = req.body || {};

    // Lưu giá hiệu lực cũ trước khi cập nhật để kiểm tra xem giá có thay đổi không
    const oldEffectivePrice =
      product.sale_price !== null && product.sale_price !== undefined
        ? product.sale_price
        : product.base_price;

    if (category_id !== undefined) {
      if (!mongoose.isValidObjectId(category_id)) {
        return res.status(400).json({ success: false, message: 'Danh mục không hợp lệ' });
      }
      const categoryExists = await Category.findById(category_id);
      if (!categoryExists) {
        return res.status(400).json({ success: false, message: 'Danh mục không tồn tại' });
      }
      product.category_id = category_id;
    }
    if (typeof name === 'string' && name.trim()) product.name = name.trim();
    if (typeof slug === 'string' && slug.trim()) {
      const nextSlug = makeSlug(slug);
      if (!nextSlug) {
        return res.status(400).json({ success: false, message: 'Đường dẫn slug sản phẩm không hợp lệ' });
      }
      const dup = await Product.findOne({ slug: nextSlug, _id: { $ne: id } });
      if (dup) {
        return res.status(400).json({
          success: false,
          message: 'Mã SKU hoặc đường dẫn sản phẩm đã tồn tại trong hệ thống!',
        });
      }
      product.slug = nextSlug;
    }
    if (base_price !== undefined) {
      if (!isNonNegNumber(base_price)) {
        return res.status(400).json({ success: false, message: 'Giá niêm yết gốc không hợp lệ' });
      }
      product.base_price = Number(base_price);
    }
    if (sale_price !== undefined) {
      if (sale_price === null || sale_price === '') {
        product.sale_price = null;
      } else {
        if (!isNonNegNumber(sale_price)) {
          return res.status(400).json({ success: false, message: 'Giá khuyến mãi không hợp lệ' });
        }
        product.sale_price = Number(sale_price);
      }
    }
    if (product.sale_price !== null && product.sale_price > product.base_price) {
      return res.status(400).json({
        success: false,
        message: 'Giá khuyến mãi không được lớn hơn giá niêm yết gốc',
      });
    }
    if (typeof thumbnail === 'string' && thumbnail.trim()) product.thumbnail = thumbnail.trim();
    if (Array.isArray(gallery)) product.gallery = gallery.map((g) => String(g));
    if (typeof material === 'string') product.material = material.trim();
    if (typeof description === 'string') product.description = description.trim();
    if (['active', 'hidden', 'out'].includes(status)) product.status = status;

    await product.save();

    // Nếu giá sản phẩm thay đổi -> tự động đồng bộ giá mới sang các biến thể SKU
    const newEffectivePrice =
      product.sale_price !== null && product.sale_price !== undefined
        ? product.sale_price
        : product.base_price;

    if (newEffectivePrice !== oldEffectivePrice) {
      await ProductVariant.updateMany(
        { product_id: product._id },
        { $set: { price: newEffectivePrice } }
      );
    }

    return res.json({
      success: true,
      message: 'Cập nhật sản phẩm thành công',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Xóa sản phẩm theo ID (áp dụng Soft Delete nếu sản phẩm đã từng phát sinh đơn hàng).
 *
 * - Route: `DELETE /api/admin/products/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.params`): `{ id }`
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` hợp lệ và tìm sản phẩm.
 *   2. Kiểm tra trong `OrderDetail` xem sản phẩm đã từng được đặt mua chưa:
 *      - Nếu ĐÃ có đơn hàng (`usedInOrder`): chỉ chuyển `product.status = 'hidden'` (Soft Delete) để giữ nguyên lịch sử đơn hàng/hóa đơn.
 *      - Nếu CHƯA có đơn hàng: xóa toàn bộ `ProductVariant` liên quan và xóa vĩnh viễn `Product`.
 */
async function adminDeleteProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    // === KIỂM TRA LỊCH SỬ ĐƠN HÀNG ĐỂ QUYẾT ĐỊNH SOFT DELETE HAY HARD DELETE ===
    const usedInOrder = await OrderDetail.findOne({ product_id: id });
    if (usedInOrder) {
      product.status = 'hidden';
      await product.save();
      return res.json({
        success: true,
        message: 'Sản phẩm đã phát sinh đơn hàng nên được chuyển sang trạng thái ẩn (Soft Delete)',
        data: { softDeleted: true, product },
      });
    }

    await ProductVariant.deleteMany({ product_id: id });
    await Product.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: 'Đã xóa sản phẩm và các biến thể thành công',
      data: { softDeleted: false },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Helper đồng bộ tự động trạng thái `active` / `out` (hết hàng) cho một sản phẩm
 * dựa trên tổng tồn kho của các biến thể đang `active` (giữ nguyên nếu sản phẩm đang `hidden`).
 *
 * @param {string|ObjectId} productId - ID sản phẩm cần đồng bộ.
 */
async function syncSingleProductStockStatus(productId) {
  const product = await Product.findById(productId);
  if (product && product.status !== 'hidden') {
    const allActive = await ProductVariant.find({ product_id: productId, status: 'active' })
      .select('stock')
      .lean();
    const totalStock = allActive.reduce((s, item) => s + item.stock, 0);
    product.status = totalStock > 0 ? 'active' : 'out';
    await product.save();
  }
}

/**
 * Thêm biến thể SKU mới cho một sản phẩm đã tồn tại.
 *
 * - Route: `POST /api/admin/products/:id/variants`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: `req.params.id`, `req.body` (`sku`, `size`, `color`, `color_hex?`, `variant_image?`, `price?`, `stock?`, `status?`)
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` sản phẩm và xác nhận sản phẩm tồn tại.
 *   2. Kiểm tra `sku` (duy nhất toàn hệ thống) và cặp `(size, color)` (duy nhất trong sản phẩm).
 *   3. Tạo biến thể mới và gọi `syncSingleProductStockStatus` để cập nhật lại trạng thái `active`/`out` cho sản phẩm cha.
 */
async function adminAddVariant(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    const { sku, size, color, color_hex, variant_image, price, stock, status } = req.body || {};
    if (
      typeof sku !== 'string' ||
      !sku.trim() ||
      typeof size !== 'string' ||
      !size.trim() ||
      typeof color !== 'string' ||
      !color.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ mã SKU, kích cỡ và màu sắc',
      });
    }

    let variantPrice = product.sale_price !== null ? product.sale_price : product.base_price;
    if (price !== undefined && price !== '' && price !== null) {
      if (!isNonNegNumber(price)) {
        return res.status(400).json({ success: false, message: 'Giá bán biến thể không hợp lệ' });
      }
      variantPrice = Number(price);
    }

    const cleanSku = sku.trim().toUpperCase();
    const dupSku = await ProductVariant.findOne({ sku: cleanSku });
    if (dupSku) {
      return res.status(400).json({
        success: false,
        message: 'Mã SKU hoặc đường dẫn sản phẩm đã tồn tại trong hệ thống!',
      });
    }

    const dupPair = await ProductVariant.findOne({
      product_id: id,
      size: size.trim(),
      color: color.trim(),
    });
    if (dupPair) {
      return res.status(400).json({
        success: false,
        message: 'Biến thể kích cỡ và màu sắc này đã tồn tại ở sản phẩm',
      });
    }

    let resolvedVariantImage = typeof variant_image === 'string' ? variant_image.trim() : '';
    if (!resolvedVariantImage) {
      const siblingWithImg = await ProductVariant.findOne({
        product_id: id,
        color: color.trim(),
        variant_image: { $nin: ['', null] },
      })
        .select('variant_image')
        .lean();
      if (siblingWithImg && siblingWithImg.variant_image) {
        resolvedVariantImage = siblingWithImg.variant_image;
      }
    }

    const variant = await ProductVariant.create({
      product_id: id,
      sku: cleanSku,
      size: size.trim(),
      color: color.trim(),
      color_hex: typeof color_hex === 'string' && color_hex.trim() ? color_hex.trim() : '#121316',
      variant_image: resolvedVariantImage,
      price: variantPrice,
      stock: Math.max(0, parseInt(stock, 10) || 0),
      status: ['active', 'inactive'].includes(status) ? status : 'active',
    });

    // Đồng bộ ảnh cho các biến thể khác cùng màu của sản phẩm (nếu có gắn ảnh riêng)
    if (variant.variant_image) {
      await ProductVariant.updateMany(
        { product_id: id, color: variant.color, _id: { $ne: variant._id } },
        { $set: { variant_image: variant.variant_image } }
      );
    }

    await syncSingleProductStockStatus(id);

    return res.status(201).json({
      success: true,
      message: 'Thêm biến thể SKU thành công',
      data: variant,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cập nhật thông tin một biến thể SKU của sản phẩm (giá, tồn kho, màu, size, trạng thái).
 *
 * - Route: `PUT /api/admin/products/:id/variants/:variantId`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: `req.params` (`{ id, variantId }`), `req.body` (`sku?`, `size?`, `color?`, `color_hex?`, `variant_image?`, `price?`, `stock?`, `status?`)
 * - Luồng xử lý:
 *   1. Kiểm tra hợp lệ cả 2 `ObjectId` (`id` và `variantId`) và xác nhận biến thể thuộc đúng sản phẩm.
 *   2. Kiểm tra không trùng `sku` toàn hệ thống và không trùng cặp `(size, color)` trong sản phẩm (loại trừ chính biến thể đang sửa).
 *   3. Lưu biến thể và gọi `syncSingleProductStockStatus(id)` để đồng bộ trạng thái còn/hết hàng cho sản phẩm gốc.
 */
async function adminUpdateVariant(req, res, next) {
  try {
    const { id, variantId } = req.params;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(variantId)) {
      return res.status(400).json({ success: false, message: 'ID không hợp lệ' });
    }

    const variant = await ProductVariant.findOne({ _id: variantId, product_id: id });
    if (!variant) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy biến thể sản phẩm' });
    }

    const { sku, size, color, color_hex, variant_image, price, stock, status } = req.body || {};

    if (typeof sku === 'string' && sku.trim()) {
      const cleanSku = sku.trim().toUpperCase();
      const dupSku = await ProductVariant.findOne({ sku: cleanSku, _id: { $ne: variantId } });
      if (dupSku) {
        return res.status(400).json({
          success: false,
          message: 'Mã SKU đã tồn tại trong hệ thống!',
        });
      }
      variant.sku = cleanSku;
    }

    if (typeof size === 'string' && size.trim()) variant.size = size.trim();
    if (typeof color === 'string' && color.trim()) variant.color = color.trim();

    const dupPair = await ProductVariant.findOne({
      product_id: id,
      size: variant.size,
      color: variant.color,
      _id: { $ne: variantId },
    });
    if (dupPair) {
      return res.status(400).json({
        success: false,
        message: 'Biến thể kích cỡ và màu sắc này đã tồn tại ở sản phẩm',
      });
    }

    if (typeof color_hex === 'string' && color_hex.trim()) variant.color_hex = color_hex.trim();
    if (typeof variant_image === 'string') variant.variant_image = variant_image.trim();
    if (price !== undefined) {
      if (!isNonNegNumber(price)) {
        return res.status(400).json({ success: false, message: 'Giá bán biến thể không hợp lệ' });
      }
      variant.price = Number(price);
    }
    if (stock !== undefined) {
      if (!isNonNegNumber(stock) || !Number.isInteger(Number(stock))) {
        return res.status(400).json({ success: false, message: 'Số lượng tồn kho không hợp lệ' });
      }
      variant.stock = Number(stock);
    }
    if (['active', 'inactive'].includes(status)) variant.status = status;

    await variant.save();

    // Nếu Admin cập nhật ảnh biến thể -> đồng bộ luôn ảnh đó cho các size còn lại cùng màu
    if (typeof variant_image === 'string') {
      await ProductVariant.updateMany(
        { product_id: id, color: variant.color, _id: { $ne: variant._id } },
        { $set: { variant_image: variant.variant_image } }
      );
    }

    await syncSingleProductStockStatus(id);

    return res.json({
      success: true,
      message: 'Cập nhật biến thể SKU thành công',
      data: variant,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Xóa hoặc ngừng bán một biến thể SKU của sản phẩm.
 *
 * - Route: `DELETE /api/admin/products/:id/variants/:variantId`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.params`): `{ id, variantId }`
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` và xác nhận biến thể thuộc sản phẩm `id`.
 *   2. Nếu biến thể đã từng xuất hiện trong `OrderDetail`: chuyển `status = 'inactive'` (Soft Delete) thay vì xóa mất dữ liệu đơn hàng.
 *   3. Nếu chưa có đơn hàng: xóa vĩnh viễn biến thể, sau đó luôn gọi `syncSingleProductStockStatus(id)` để đồng bộ lại trạng thái `active`/`out` cho sản phẩm cha.
 */
async function adminDeleteVariant(req, res, next) {
  try {
    const { id, variantId } = req.params;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(variantId)) {
      return res.status(400).json({ success: false, message: 'ID không hợp lệ' });
    }

    const variant = await ProductVariant.findOne({ _id: variantId, product_id: id });
    if (!variant) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy biến thể' });
    }

    const usedInOrder = await OrderDetail.findOne({ variant_id: variantId });
    if (usedInOrder) {
      variant.status = 'inactive';
      await variant.save();
      await syncSingleProductStockStatus(id);
      return res.json({
        success: true,
        message: 'Biến thể đã có trong đơn hàng nên được chuyển sang trạng thái ngừng bán',
        data: { softDeleted: true, variant },
      });
    }

    await ProductVariant.findByIdAndDelete(variantId);
    await syncSingleProductStockStatus(id);

    return res.json({
      success: true,
      message: 'Đã xóa biến thể SKU thành công',
      data: { softDeleted: false },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getProducts,
  getFeaturedProducts,
  getProductFilters,
  validateCart,
  getProductBySlug,
  adminGetProducts,
  adminGetProductById,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminAddVariant,
  adminUpdateVariant,
  adminDeleteVariant,
};
