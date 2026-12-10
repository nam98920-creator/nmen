'use client';

/**
 * Tên file: frontend/src/app/admin/products/page.jsx
 * Phân hệ: Phân hệ Quản trị Admin
 * Route URL: /admin/products
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 12/14 — Admin: Quản lý Danh mục, Sản phẩm & Biến thể SKU
 * API Back-end sử dụng:
 *   - GET /api/admin/products & GET /api/admin/products/:id: Lấy danh sách và chi tiết sản phẩm kèm biến thể SKU
 *   - POST / PUT / DELETE /api/admin/products(/:id): Thêm, sửa, xóa sản phẩm
 *   - POST / PUT / DELETE /api/admin/products/:id/variants(/:variantId): Thêm, sửa, xóa biến thể SKU (màu, size, giá, tồn kho)
 *   - GET / POST / PUT / DELETE /api/admin/categories(/:id): Quản lý danh mục cha-con
 *   - POST /api/admin/upload: Tải ảnh sản phẩm lên máy chủ Back-end (FormData)
 * Chức năng chính:
 *   - Chuyển đổi 2 tab Quản lý Sản phẩm & SKU và Quản lý Danh mục, tìm kiếm sản phẩm theo tên
 *   - Thêm/sửa/xóa sản phẩm (có upload ảnh thumbnail) qua Modal
 *   - Quản lý danh sách biến thể SKU của từng sản phẩm (thêm/sửa/xóa SKU, cập nhật tồn kho & mã màu) qua Modal
 *   - Thêm/sửa/xóa danh mục 2 cấp (danh mục cha - con) qua Modal
 */

import { useEffect, useState, useCallback } from 'react';
import { fetchApi, formatPrice, FALLBACK_IMG } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import Modal from '@/components/Modal';

// Giá trị khởi tạo mặc định cho form Sản phẩm
const EMPTY_PRODUCT = {
  name: '',
  category_id: '',
  base_price: '',
  sale_price: '',
  material: '',
  thumbnail: '',
  description: '',
  status: 'active',
};

// Giá trị khởi tạo mặc định cho form Biến thể SKU
const EMPTY_VARIANT = {
  sku: '',
  size: 'L',
  color: 'Đen',
  color_hex: '#121316',
  price: '',
  stock: '10',
  variant_image: '',
  status: 'active',
};

// Giá trị khởi tạo mặc định cho form Danh mục
const EMPTY_CATEGORY = {
  name: '',
  parent_id: '',
  description: '',
  image_url: '',
  sort_order: '0',
  status: 'active',
};

export default function AdminProductsPage() {
  const { showToast } = useToast();
  // State chuyển tab (products | categories), danh sách dữ liệu, tìm kiếm và trạng thái tải
  const [tab, setTab] = useState('products');

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal Sản phẩm
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Modal Quản lý SKU
  const [skuProduct, setSkuProduct] = useState(null);
  const [variantForm, setVariantForm] = useState(EMPTY_VARIANT);
  const [editingVariantId, setEditingVariantId] = useState(null);

  // Modal Danh mục
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState(null);
  const [catForm, setCatForm] = useState(EMPTY_CATEGORY);

  // Tải song song danh sách sản phẩm (theo từ khóa tìm kiếm) và danh sách danh mục
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}&limit=50` : '?limit=50';
      const [prodRes, catRes] = await Promise.all([
        fetchApi(`/api/admin/products${q}`),
        fetchApi('/api/admin/categories'),
      ]);
      setProducts((prodRes.data && prodRes.data.items) || []);
      setCategories(catRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Upload ảnh lên Backend (/api/admin/upload)
  async function handleUploadImage(file, onUploaded) {
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetchApi('/api/admin/upload', { method: 'POST', body: fd });
      if (res.data && res.data.url) {
        onUploaded(res.data.url);
        showToast('Tải ảnh lên thành công!');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingImg(false);
    }
  }

  // --- CRUD SẢN PHẨM ---
  // Mở Modal thêm mới sản phẩm và gán sẵn danh mục đầu tiên
  function openCreateProduct() {
    setEditingProductId(null);
    setProductForm({
      ...EMPTY_PRODUCT,
      category_id: categories[0] ? categories[0]._id : '',
    });
    setProductModalOpen(true);
  }

  // Mở Modal chỉnh sửa sản phẩm và nạp dữ liệu hiện tại vào form
  function openEditProduct(p) {
    setEditingProductId(p._id);
    setProductForm({
      name: p.name || '',
      category_id: (p.category_id && p.category_id._id) || p.category_id || '',
      base_price: String(p.base_price || ''),
      sale_price: p.sale_price !== null && p.sale_price !== undefined ? String(p.sale_price) : '',
      material: p.material || '',
      thumbnail: p.thumbnail || '',
      description: p.description || '',
      status: p.status || 'active',
    });
    setProductModalOpen(true);
  }

  // Lưu thông tin sản phẩm (POST tạo mới hoặc PUT cập nhật)
  async function handleSaveProduct(e) {
    e.preventDefault();
    try {
      const payload = {
        name: productForm.name.trim(),
        category_id: productForm.category_id,
        base_price: Number(productForm.base_price),
        sale_price: productForm.sale_price !== '' ? Number(productForm.sale_price) : null,
        material: productForm.material.trim(),
        thumbnail: productForm.thumbnail.trim(),
        description: productForm.description.trim(),
        status: productForm.status,
      };
      if (editingProductId) {
        await fetchApi(`/api/admin/products/${editingProductId}`, { method: 'PUT', body: payload });
        showToast('Cập nhật sản phẩm thành công!');
      } else {
        await fetchApi('/api/admin/products', { method: 'POST', body: payload });
        showToast('Thêm sản phẩm mới thành công!');
      }
      setProductModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa sản phẩm theo ID và tải lại danh sách
  async function handleDeleteProduct(id) {
    try {
      await fetchApi(`/api/admin/products/${id}`, { method: 'DELETE' });
      showToast('Đã xóa sản phẩm');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // --- CRUD BIẾN THỂ SKU ---
  // Mở Modal quản lý biến thể SKU cho sản phẩm được chọn
  async function openSkuModal(p) {
    setSkuProduct(p);
    setEditingVariantId(null);
    setVariantForm({
      ...EMPTY_VARIANT,
      price: String(p.sale_price !== null ? p.sale_price : p.base_price),
    });
  }

  // Tải lại chi tiết sản phẩm trong Modal SKU và đồng bộ lại bảng sản phẩm (cập nhật tổng tồn kho)
  async function refreshSkuProduct(productId) {
    const res = await fetchApi(`/api/admin/products/${productId}`);
    if (res.data) {
      setSkuProduct(res.data);
    }
    loadData();
  }

  // Lưu biến thể SKU (thêm mới hoặc cập nhật tồn kho/giá/màu/size)
  async function handleSaveVariant(e) {
    e.preventDefault();
    if (!skuProduct) return;
    try {
      const payload = {
        sku: variantForm.sku.trim().toUpperCase(),
        size: variantForm.size.trim(),
        color: variantForm.color.trim(),
        color_hex: variantForm.color_hex || '#121316',
        price: Number(variantForm.price),
        stock: Number(variantForm.stock),
        variant_image: variantForm.variant_image.trim(),
        status: variantForm.status,
      };

      if (editingVariantId) {
        await fetchApi(`/api/admin/products/${skuProduct._id}/variants/${editingVariantId}`, {
          method: 'PUT',
          body: payload,
        });
        showToast('Cập nhật biến thể SKU thành công!');
      } else {
        await fetchApi(`/api/admin/products/${skuProduct._id}/variants`, {
          method: 'POST',
          body: payload,
        });
        showToast('Thêm biến thể SKU thành công!');
      }
      setEditingVariantId(null);
      setVariantForm({
        ...EMPTY_VARIANT,
        price: String(skuProduct.sale_price !== null ? skuProduct.sale_price : skuProduct.base_price),
      });
      await refreshSkuProduct(skuProduct._id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa một biến thể SKU khỏi sản phẩm
  async function handleDeleteVariant(variantId) {
    if (!skuProduct) return;
    try {
      await fetchApi(`/api/admin/products/${skuProduct._id}/variants/${variantId}`, {
        method: 'DELETE',
      });
      showToast('Đã xóa biến thể SKU');
      await refreshSkuProduct(skuProduct._id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // --- CRUD DANH MỤC ---
  // Mở Modal thêm danh mục mới
  function openCreateCat() {
    setEditingCatId(null);
    setCatForm(EMPTY_CATEGORY);
    setCatModalOpen(true);
  }

  // Mở Modal chỉnh sửa danh mục hiện có
  function openEditCat(c) {
    setEditingCatId(c._id);
    setCatForm({
      name: c.name || '',
      parent_id: (c.parent_id && c.parent_id._id) || c.parent_id || '',
      description: c.description || '',
      image_url: c.image_url || '',
      sort_order: String(c.sort_order || 0),
      status: c.status || 'active',
    });
    setCatModalOpen(true);
  }

  // Lưu danh mục (POST tạo mới hoặc PUT cập nhật)
  async function handleSaveCategory(e) {
    e.preventDefault();
    try {
      const payload = {
        name: catForm.name.trim(),
        parent_id: catForm.parent_id || null,
        description: catForm.description.trim(),
        image_url: catForm.image_url.trim(),
        sort_order: Number(catForm.sort_order) || 0,
        status: catForm.status,
      };
      if (editingCatId) {
        await fetchApi(`/api/admin/categories/${editingCatId}`, { method: 'PUT', body: payload });
        showToast('Cập nhật danh mục thành công!');
      } else {
        await fetchApi('/api/admin/categories', { method: 'POST', body: payload });
        showToast('Thêm danh mục mới thành công!');
      }
      setCatModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa danh mục theo ID
  async function handleDeleteCategory(id) {
    try {
      await fetchApi(`/api/admin/categories/${id}`, { method: 'DELETE' });
      showToast('Đã xóa danh mục');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* === HEADER QUẢN LÝ DANH MỤC, SẢN PHẨM & SKU === */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-variant pb-4">
        <div>
          <span className="text-label-md uppercase tracking-widest text-secondary">Catalog CMS</span>
          <h1 className="text-headline-md font-headline-md text-primary">
            Quản Lý Danh Mục, Sản Phẩm &amp; Biến Thể SKU
          </h1>
        </div>
        <div className="flex gap-2">
          {tab === 'products' ? (
            <button
              type="button"
              onClick={openCreateProduct}
              className="px-4 py-2.5 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-wider"
            >
              + Thêm Sản Phẩm
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateCat}
              className="px-4 py-2.5 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-wider"
            >
              + Thêm Danh Mục
            </button>
          )}
        </div>
      </div>

      {/* === THANH CHUYỂN TAB & Ô TÌM KIẾM === */}
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-4 py-2 rounded-lg text-body-sm font-medium ${
              tab === 'products'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-surface-variant'
            }`}
          >
            Sản phẩm &amp; SKU ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('categories')}
            className={`px-4 py-2 rounded-lg text-body-sm font-medium ${
              tab === 'categories'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-surface-variant'
            }`}
          >
            Danh mục ({categories.length})
          </button>
        </div>

        {tab === 'products' && (
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên sản phẩm..."
            className="px-3.5 py-2 rounded-lg border border-surface-variant bg-surface-container-lowest text-body-sm w-64"
          />
        )}
      </div>

      {/* === BẢNG DANH SÁCH SẢN PHẨM & TỔNG TỒN KHO SKU === */}
      {/* Bảng Sản phẩm */}
      {tab === 'products' && (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
              <tr>
                <th className="p-4">Sản phẩm</th>
                <th className="p-4">Danh mục</th>
                <th className="p-4 text-right">Giá bán</th>
                <th className="p-4 text-center">SKU / Tồn</th>
                <th className="p-4 text-center">Trạng thái</th>
                <th className="p-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-outline">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p._id} className="hover:bg-surface-container-low/50">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.thumbnail || FALLBACK_IMG}
                          alt={p.name}
                          className="w-12 h-14 rounded object-cover border border-surface-variant shrink-0"
                        />
                        <div>
                          <p className="font-semibold text-primary">{p.name}</p>
                          <p className="text-xs text-outline">{p.material}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">{(p.category_id && p.category_id.name) || '—'}</td>
                    <td className="p-4 text-right">
                      <p className="font-semibold text-primary">
                        {formatPrice(p.sale_price !== null ? p.sale_price : p.base_price)}
                      </p>
                      {p.sale_price !== null && (
                        <p className="text-xs text-outline line-through">
                          {formatPrice(p.base_price)}
                        </p>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      <span className="font-semibold">{(p.variants || []).length} SKU</span>
                      <span className="block text-xs text-outline">Tồn: {p.total_stock || 0}</span>
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-xs ${
                          p.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'out'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-surface-container-highest text-outline'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSkuModal(p)}
                        className="px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-xs font-medium"
                      >
                        Biến thể SKU
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="px-2.5 py-1 rounded border border-surface-variant text-xs hover:border-primary"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p._id)}
                        className="px-2.5 py-1 rounded border border-error text-error text-xs hover:bg-error hover:text-on-error"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* === BẢNG DANH SÁCH DANH MỤC CHA - CON === */}
      {/* Bảng Danh mục */}
      {tab === 'categories' && (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
              <tr>
                <th className="p-4">Tên danh mục</th>
                <th className="p-4">Slug</th>
                <th className="p-4 text-center">Thứ tự</th>
                <th className="p-4 text-center">Trạng thái</th>
                <th className="p-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {categories.map((c) => (
                <tr key={c._id}>
                  <td className="p-4 font-semibold text-primary">
                    {c.parent_id ? `↳ ${c.name}` : c.name}
                  </td>
                  <td className="p-4 font-mono text-xs text-outline">{c.slug}</td>
                  <td className="p-4 text-center">{c.sort_order}</td>
                  <td className="p-4 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        c.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-surface-container-highest text-outline'
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEditCat(c)}
                      className="px-2.5 py-1 rounded border border-surface-variant text-xs"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c._id)}
                      className="px-2.5 py-1 rounded border border-error text-error text-xs"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* === MODAL THÊM / SỬA SẢN PHẨM (CÓ UPLOAD ẢNH) === */}
      {/* Modal Thêm / Sửa Sản phẩm */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProductId ? 'Chỉnh Sửa Sản Phẩm' : 'Thêm Sản Phẩm Mới'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-body-sm font-medium mb-1">Tên sản phẩm *</label>
              <input
                type="text"
                required
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-body-sm font-medium mb-1">Danh mục *</label>
              <select
                required
                value={productForm.category_id}
                onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              >
                <option value="">-- Chọn danh mục --</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-body-sm font-medium mb-1">Giá gốc (VNĐ) *</label>
              <input
                type="number"
                required
                min={0}
                value={productForm.base_price}
                onChange={(e) => setProductForm({ ...productForm, base_price: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-body-sm font-medium mb-1">Giá khuyến mãi</label>
              <input
                type="number"
                min={0}
                value={productForm.sale_price}
                onChange={(e) => setProductForm({ ...productForm, sale_price: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-body-sm font-medium mb-1">Trạng thái</label>
              <select
                value={productForm.status}
                onChange={(e) => setProductForm({ ...productForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              >
                <option value="active">Đang bán (active)</option>
                <option value="hidden">Ẩn (hidden)</option>
                <option value="out">Hết hàng (out)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-body-sm font-medium mb-1">Chất liệu</label>
            <input
              type="text"
              value={productForm.material}
              onChange={(e) => setProductForm({ ...productForm, material: e.target.value })}
              placeholder="VD: 100% Cotton Poplin Ý"
              className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>

          <div>
            <label className="block text-body-sm font-medium mb-1">Ảnh đại diện (URL hoặc Upload) *</label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={productForm.thumbnail}
                onChange={(e) => setProductForm({ ...productForm, thumbnail: e.target.value })}
                placeholder="https://... hoặc /api/uploads/..."
                className="flex-1 px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              />
              <label className="px-3.5 py-2 rounded-lg border border-primary text-primary text-body-sm cursor-pointer hover:bg-primary hover:text-on-primary">
                {uploadingImg ? 'Đang tải...' : 'Chọn ảnh'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleUploadImage(e.target.files && e.target.files[0], (url) =>
                      setProductForm((prev) => ({ ...prev, thumbnail: url }))
                    )
                  }
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-body-sm font-medium mb-1">Mô tả sản phẩm</label>
            <textarea
              rows={3}
              value={productForm.description}
              onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setProductModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm font-medium"
            >
              Lưu sản phẩm
            </button>
          </div>
        </form>
      </Modal>

      {/* === MODAL QUẢN LÝ BIẾN THỂ SKU THEO SẢN PHẨM === */}
      {/* Modal Quản lý Biến thể SKU */}
      <Modal
        open={Boolean(skuProduct)}
        onClose={() => setSkuProduct(null)}
        title={`Biến thể SKU — ${skuProduct ? skuProduct.name : ''}`}
        maxWidth="max-w-3xl"
      >
        {skuProduct && (
          <div className="space-y-6">
            {/* Danh sách SKU hiện có */}
            <div className="overflow-x-auto border border-surface-variant rounded-lg">
              <table className="w-full text-left text-body-sm">
                <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
                  <tr>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Màu / Size</th>
                    <th className="p-2.5 text-right">Giá</th>
                    <th className="p-2.5 text-right">Tồn kho</th>
                    <th className="p-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant">
                  {(skuProduct.variants || []).map((v) => (
                    <tr key={v._id}>
                      <td className="p-2.5 font-mono text-xs">{v.sku}</td>
                      <td className="p-2.5">
                        {v.color} / {v.size}
                      </td>
                      <td className="p-2.5 text-right">{formatPrice(v.price)}</td>
                      <td className="p-2.5 text-right font-semibold">{v.stock}</td>
                      <td className="p-2.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVariantId(v._id);
                            setVariantForm({
                              sku: v.sku,
                              size: v.size,
                              color: v.color,
                              color_hex: v.color_hex || '#121316',
                              price: String(v.price),
                              stock: String(v.stock),
                              variant_image: v.variant_image || '',
                              status: v.status || 'active',
                            });
                          }}
                          className="text-secondary hover:underline text-xs"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVariant(v._id)}
                          className="text-error hover:underline text-xs"
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Form Thêm / Sửa SKU */}
            <form
              onSubmit={handleSaveVariant}
              className="bg-surface-container-low p-4 rounded-lg border border-surface-variant space-y-3"
            >
              <h4 className="text-body-sm font-bold text-primary">
                {editingVariantId ? 'Cập nhật biến thể SKU' : 'Thêm biến thể SKU mới'}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Mã SKU (VD: SM-WHT-L)"
                  value={variantForm.sku}
                  onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                  className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Màu sắc (VD: Trắng)"
                  value={variantForm.color}
                  onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })}
                  className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Size (S, M, L, XL)"
                  value={variantForm.size}
                  onChange={(e) => setVariantForm({ ...variantForm, size: e.target.value })}
                  className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Giá bán"
                  value={variantForm.price}
                  onChange={(e) => setVariantForm({ ...variantForm, price: e.target.value })}
                  className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Tồn kho"
                  value={variantForm.stock}
                  onChange={(e) => setVariantForm({ ...variantForm, stock: e.target.value })}
                  className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                />
                <input
                  type="color"
                  title="Mã màu hiển thị"
                  value={variantForm.color_hex}
                  onChange={(e) => setVariantForm({ ...variantForm, color_hex: e.target.value })}
                  className="h-9 w-full rounded border border-surface-variant bg-surface p-1"
                />
              </div>
              <div className="flex justify-end gap-2">
                {editingVariantId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVariantId(null);
                      setVariantForm(EMPTY_VARIANT);
                    }}
                    className="px-3 py-1.5 rounded border border-surface-variant text-xs"
                  >
                    Hủy sửa
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-primary text-on-primary text-xs font-medium"
                >
                  {editingVariantId ? 'Lưu SKU' : '+ Thêm SKU'}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* === MODAL THÊM / SỬA DANH MỤC === */}
      {/* Modal Thêm / Sửa Danh mục */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCatId ? 'Sửa Danh Mục' : 'Thêm Danh Mục Mới'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="block text-body-sm font-medium mb-1">Tên danh mục *</label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-body-sm font-medium mb-1">Danh mục cha</label>
              <select
                value={catForm.parent_id}
                onChange={(e) => setCatForm({ ...catForm, parent_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              >
                <option value="">Không có (Cấp 1)</option>
                {categories
                  .filter((c) => c._id !== editingCatId && !c.parent_id)
                  .map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-body-sm font-medium mb-1">Trạng thái</label>
              <select
                value={catForm.status}
                onChange={(e) => setCatForm({ ...catForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
              >
                <option value="active">Hiển thị (active)</option>
                <option value="hidden">Ẩn (hidden)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-body-sm font-medium mb-1">Mô tả ngắn</label>
            <textarea
              rows={2}
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm font-medium"
            >
              Lưu danh mục
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
