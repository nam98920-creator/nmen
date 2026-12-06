const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const Review = require('../models/Review');
const OrderDetail = require('../models/OrderDetail');

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isNonNegNumber(val) {
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) && n >= 0;
  }
  return false;
}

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
    const total_stock = pVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
    const rev = reviewMap[pid] || { sum: 0, count: 0 };
    const avg_rating = rev.count > 0 ? Number((rev.sum / rev.count).toFixed(1)) : 0;

    return {
      ...p,
      variants: pVariants,
      total_stock,
      avg_rating,
      review_count: rev.count,
    };
  });
}

/**
 * GET /api/products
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

    // Lọc theo khoảng giá bán hiệu lực (ưu tiên sale_price nếu có)
    const minP = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const maxP = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;
    if ((minP !== null && Number.isFinite(minP)) || (maxP !== null && Number.isFinite(maxP))) {
      const priceRange = {};
      if (minP !== null && Number.isFinite(minP)) priceRange.$gte = minP;
      if (maxP !== null && Number.isFinite(maxP)) priceRange.$lte = maxP;

      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { sale_price: { $ne: null, ...priceRange } },
          { sale_price: null, base_price: priceRange },
        ],
      });
    }

    let products = [];
    let total = 0;

    if (sort === 'price_asc' || sort === 'price_desc') {
      const allMatched = await Product.find(filter)
        .populate('category_id', 'name slug')
        .lean();
      allMatched.sort((a, b) => {
        const pa = a.sale_price !== null ? a.sale_price : a.base_price;
        const pb = b.sale_price !== null ? b.sale_price : b.base_price;
        return sort === 'price_asc' ? pa - pb : pb - pa;
      });
      total = allMatched.length;
      const start = (page - 1) * limit;
      products = allMatched.slice(start, start + limit);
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
 * GET /api/products/featured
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
 * GET /api/products/filters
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
 * POST /api/products/validate-cart & POST /api/cart/validate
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
 * GET /api/products/:slug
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
 * GET /api/admin/products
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
 * GET /api/admin/products/:id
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
 * POST /api/admin/products
 */
async function adminCreateProduct(req, res, next) {
  try {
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
 * PUT /api/admin/products/:id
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
 * DELETE /api/admin/products/:id (Soft Delete nếu đã có đơn hàng)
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
 * POST /api/admin/products/:id/variants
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

    const variant = await ProductVariant.create({
      product_id: id,
      sku: cleanSku,
      size: size.trim(),
      color: color.trim(),
      color_hex: typeof color_hex === 'string' && color_hex.trim() ? color_hex.trim() : '#121316',
      variant_image: typeof variant_image === 'string' ? variant_image.trim() : '',
      price: variantPrice,
      stock: Math.max(0, parseInt(stock, 10) || 0),
      status: ['active', 'inactive'].includes(status) ? status : 'active',
    });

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
 * PUT /api/admin/products/:id/variants/:variantId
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
 * DELETE /api/admin/products/:id/variants/:variantId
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
