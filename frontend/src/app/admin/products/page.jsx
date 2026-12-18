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

// Giá trị khởi tạo mặc định (form trắng) khi mở Modal thêm Sản phẩm mới
// Lưu ý: Các trường số (base_price, sale_price) lưu dạng chuỗi '' để khớp với thẻ <input> HTML, khi gửi API mới ép kiểu Number()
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

// Giá trị khởi tạo mặc định cho form thêm Biến thể SKU mới (1 sản phẩm có nhiều SKU theo cặp Màu + Size)
const EMPTY_VARIANT = {
  sku: '',
  size: 'L',
  color: 'Đen',
  color_hex: '#121316',
  stock: '10',
  variant_image: '',
  status: 'active',
};

// Giá trị khởi tạo mặc định cho form thêm Danh mục mới (parent_id = '' nghĩa là danh mục cấp 1)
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
  // --- NHÓM STATE 1: ĐIỀU HƯỚNG TAB, DỮ LIỆU CHÍNH & TÌM KIẾM ---
  // tab: quyết định đang hiển thị bảng 'products' (Sản phẩm & SKU) hay 'categories' (Danh mục)
  const [tab, setTab] = useState('products');

  // products: danh sách sản phẩm lấy từ Back-end | categories: danh sách danh mục cha-con
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  // search: từ khóa gõ vào ô tìm kiếm sản phẩm (mỗi khi đổi -> useEffect tự gọi lại API lọc)
  const [search, setSearch] = useState('');
  // loading: bật trạng thái "Đang tải dữ liệu..." trong lúc chờ API trả về
  const [loading, setLoading] = useState(true);

  // --- NHÓM STATE 2: MODAL THÊM / SỬA SẢN PHẨM ---
  // productModalOpen: true thì hiện Modal sản phẩm, false thì ẩn
  const [productModalOpen, setProductModalOpen] = useState(false);
  // editingProductId: nếu null => đang ở chế độ THÊM MỚI (POST); nếu có ID => đang ở chế độ SỬA (PUT)
  const [editingProductId, setEditingProductId] = useState(null);
  // productForm: object lưu toàn bộ dữ liệu người dùng đang nhập trong form sản phẩm
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  // uploadingImg: true trong lúc đang tải file ảnh lên server để đổi chữ nút thành "Đang tải..."
  const [uploadingImg, setUploadingImg] = useState(false);

  // --- NHÓM STATE 3: MODAL QUẢN LÝ BIẾN THỂ SKU ---
  // skuProduct: lưu object sản phẩm đang mở xem/sửa SKU (khác null thì Modal SKU tự mở)
  const [skuProduct, setSkuProduct] = useState(null);
  // variantForm: dữ liệu form thêm/sửa 1 dòng SKU (mã SKU, màu, size, giá, tồn kho)
  const [variantForm, setVariantForm] = useState(EMPTY_VARIANT);
  // editingVariantId: null => thêm SKU mới; có ID => đang sửa 1 SKU hiện có
  const [editingVariantId, setEditingVariantId] = useState(null);

  // --- NHÓM STATE 4: MODAL THÊM / SỬA DANH MỤC ---
  // catModalOpen: bật/tắt Modal danh mục | editingCatId: null là thêm mới, có ID là sửa
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState(null);
  // catForm: dữ liệu form danh mục (tên, danh mục cha, mô tả, trạng thái)
  const [catForm, setCatForm] = useState(EMPTY_CATEGORY);

  // Hàm tải dữ liệu chính, bọc trong useCallback để ghi nhớ tham chiếu hàm,
  // chỉ tạo lại hàm khi `search` (hoặc `showToast`) thay đổi -> tránh useEffect chạy lặp vô hạn.
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Nếu có từ khóa tìm kiếm thì mã hóa URL (encodeURIComponent) để tránh lỗi ký tự đặc biệt/dấu tiếng Việt
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}&limit=50` : '?limit=50';
      // Dùng Promise.all để gọi SONG SONG 2 API cùng lúc (nhanh hơn gọi tuần tự từng cái)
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

  // Chạy loadData() ngay lần đầu mở trang và tự động chạy lại mỗi khi `search` thay đổi
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Cơ chế Upload ảnh lên Backend (/api/admin/upload) bằng FormData:
  // - Vì file ảnh là dữ liệu nhị phân (binary), không gửi được bằng JSON bình thường.
  // - Ta tạo `new FormData()` và gắn file vào key `'image'` (khớp với middleware Multer bên Back-end).
  // - Khi server lưu xong và trả về `res.data.url`, gọi callback `onUploaded(url)` để điền link ảnh vào form.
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

  // =========================================================================
  // NHÓM HÀM CRUD SẢN PHẨM (Thêm mới / Sửa / Lưu / Xóa)
  // =========================================================================

  // Mở Modal ở chế độ THÊM MỚI sản phẩm: reset editingProductId = null và chọn sẵn danh mục đầu tiên
  function openCreateProduct() {
    setEditingProductId(null);
    setProductForm({
      ...EMPTY_PRODUCT,
      category_id: categories[0] ? categories[0]._id : '',
    });
    setProductModalOpen(true);
  }

  // Mở Modal ở chế độ CHỈNH SỬA: lưu ID sản phẩm đang sửa và đổ dữ liệu cũ vào form
  function openEditProduct(p) {
    setEditingProductId(p._id);
    setProductForm({
      name: p.name || '',
      // category_id từ API có thể đã populate thành object {_id, name} hoặc chỉ là chuỗi ID
      category_id: (p.category_id && p.category_id._id) || p.category_id || '',
      base_price: p.base_price !== null && p.base_price !== undefined ? String(p.base_price) : '',
      sale_price: p.sale_price !== null && p.sale_price !== undefined ? String(p.sale_price) : '',
      material: p.material || '',
      thumbnail: p.thumbnail || '',
      description: p.description || '',
      status: p.status || 'active',
    });
    setProductModalOpen(true);
  }

  // Xử lý submit form Sản phẩm: chuẩn hóa dữ liệu (trim chuỗi, ép kiểu Number cho giá) rồi gọi POST hoặc PUT
  async function handleSaveProduct(e) {
    e.preventDefault();
    try {
      const payload = {
        name: productForm.name.trim(),
        category_id: productForm.category_id,
        base_price: Number(productForm.base_price),
        // Nếu để trống giá khuyến mãi thì gửi null (nghĩa là sản phẩm không giảm giá)
        sale_price: productForm.sale_price !== '' ? Number(productForm.sale_price) : null,
        material: productForm.material.trim(),
        thumbnail: productForm.thumbnail.trim(),
        description: productForm.description.trim(),
        status: productForm.status,
      };
      if (editingProductId) {
        // Có editingProductId -> gọi PUT cập nhật sản phẩm cũ
        await fetchApi(`/api/admin/products/${editingProductId}`, { method: 'PUT', body: payload });
        showToast('Cập nhật sản phẩm thành công!');
      } else {
        // Không có editingProductId -> gọi POST tạo sản phẩm mới
        await fetchApi('/api/admin/products', { method: 'POST', body: payload });
        showToast('Thêm sản phẩm mới thành công! Đã tự tạo kèm 1 biến thể mặc định (Free Size / Mặc định, tồn kho 1).');
      }
      setProductModalOpen(false);
      // Tải lại danh sách để bảng ngoài cập nhật ngay dữ liệu mới
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa sản phẩm theo ID (Back-end sẽ xóa kèm các biến thể SKU liên quan) rồi tải lại bảng
  async function handleDeleteProduct(id) {
    try {
      await fetchApi(`/api/admin/products/${id}`, { method: 'DELETE' });
      showToast('Đã xóa sản phẩm');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // NHÓM HÀM CRUD BIẾN THỂ SKU (Màu sắc / Kích cỡ / Giá / Tồn kho)
  // =========================================================================

  // Mở Modal quản lý SKU cho sản phẩm `p` và điền sẵn giá bán mặc định từ sản phẩm cha
  async function openSkuModal(p) {
    setSkuProduct(p);
    setEditingVariantId(null);
    setVariantForm({ ...EMPTY_VARIANT });
  }

  // Sau khi thêm/sửa/xóa 1 SKU:
  // 1) Gọi GET chi tiết sản phẩm để danh sách SKU bên trong Modal cập nhật ngay lập tức.
  // 2) Gọi loadData() để bảng Sản phẩm bên ngoài cũng cập nhật lại cột "Số SKU / Tổng tồn kho".
  async function refreshSkuProduct(productId) {
    const res = await fetchApi(`/api/admin/products/${productId}`);
    if (res.data) {
      setSkuProduct(res.data);
    }
    loadData();
  }

  // Lưu biến thể SKU (POST thêm SKU mới hoặc PUT cập nhật SKU đang chọn sửa)
  async function handleSaveVariant(e) {
    e.preventDefault();
    if (!skuProduct) return;
    try {
      const payload = {
        // Mã SKU luôn tự động viết HOA để đồng nhất (VD: SM-WHT-L)
        sku: variantForm.sku.trim().toUpperCase(),
        size: variantForm.size.trim(),
        color: variantForm.color.trim(),
        color_hex: variantForm.color_hex || '#121316',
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
      // Reset form SKU về trạng thái thêm mới để admin có thể nhập tiếp SKU khác nhanh chóng
      setEditingVariantId(null);
      setVariantForm({ ...EMPTY_VARIANT });
      await refreshSkuProduct(skuProduct._id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa một biến thể SKU khỏi sản phẩm đang mở và đồng bộ lại tồn kho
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

  // =========================================================================
  // NHÓM HÀM CRUD DANH MỤC (Hỗ trợ 2 cấp: Danh mục Cha & Danh mục Con)
  // =========================================================================

  // Mở Modal thêm danh mục mới với form rỗng
  function openCreateCat() {
    setEditingCatId(null);
    setCatForm(EMPTY_CATEGORY);
    setCatModalOpen(true);
  }

  // Mở Modal chỉnh sửa danh mục và nạp dữ liệu hiện tại của danh mục `c` vào form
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
        // Nếu không chọn danh mục cha (chuỗi rỗng) thì gửi null để đánh dấu là danh mục cấp 1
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

  // Xóa danh mục theo ID rồi tải lại dữ liệu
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

      {/* === KHU VỰC 1: THANH CHUYỂN TAB & TÌM KIẾM === */}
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

      {/* === TAB 1: DANH SÁCH SẢN PHẨM === */}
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

      {/* === TAB 2: DANH SÁCH DANH MỤC === */}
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

      {/* === MODAL 1: THÊM / SỬA SẢN PHẨM === */}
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
              {/* Nút Chọn ảnh: bọc thẻ <input type="file" className="hidden"> bên trong <label> để bấm vào nút đẹp vẫn mở được cửa sổ chọn file */}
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

      {/* === MODAL 2: QUẢN LÝ BIẾN THỂ SKU === */}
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
                    <th className="p-2.5">Ảnh</th>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Màu / Size</th>
                    <th className="p-2.5 text-right">Tồn kho</th>
                    <th className="p-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant">
                  {(skuProduct.variants || []).map((v) => (
                    <tr key={v._id}>
                      <td className="p-2.5">
                        <img
                          src={v.variant_image || skuProduct.thumbnail || FALLBACK_IMG}
                          alt={v.color}
                          className="w-9 h-10 rounded object-cover border border-surface-variant"
                        />
                      </td>
                      <td className="p-2.5 font-mono text-xs">{v.sku}</td>
                      <td className="p-2.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full border border-outline-variant shrink-0"
                            style={{ backgroundColor: v.color_hex || '#121316' }}
                          />
                          <span>
                            {v.color} / {v.size}
                          </span>
                        </span>
                      </td>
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
                <label className="flex flex-col gap-1 self-start">
                  <span className="text-xs font-medium text-primary">Mã SKU</span>
                  <input
                    type="text"
                    required
                    placeholder="Mã SKU (VD: SM-WHT-L)"
                    value={variantForm.sku}
                    onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                    className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                  />
                  <span className="text-[11px] leading-tight text-outline">Mã quản lý kho, duy nhất (VD: SM-WHT-L)</span>
                </label>
                <label className="flex flex-col gap-1 self-start">
                  <span className="text-xs font-medium text-primary">Màu sắc</span>
                  <input
                    type="text"
                    required
                    placeholder="Màu sắc (VD: Trắng)"
                    value={variantForm.color}
                    onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })}
                    onBlur={() => {
                      if (editingVariantId) return;
                      const colorKey = variantForm.color.trim().toLowerCase();
                      if (!colorKey) return;
                      const sameColor = (skuProduct.variants || []).find(
                        (v) => v.color && v.color.trim().toLowerCase() === colorKey
                      );
                      if (sameColor) {
                        setVariantForm((prev) => ({
                          ...prev,
                          color_hex: sameColor.color_hex || prev.color_hex,
                          variant_image: prev.variant_image || sameColor.variant_image || '',
                        }));
                      }
                    }}
                    className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                  />
                  <span className="text-[11px] leading-tight text-outline">Tên màu hiển thị cho khách (VD: Trắng)</span>
                </label>
                <label className="flex flex-col gap-1 self-start">
                  <span className="text-xs font-medium text-primary">Size</span>
                  <input
                    type="text"
                    required
                    placeholder="Size (S, M, L, XL)"
                    value={variantForm.size}
                    onChange={(e) => setVariantForm({ ...variantForm, size: e.target.value })}
                    className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                  />
                  <span className="text-[11px] leading-tight text-outline">Kích cỡ (S, M, L, XL...)</span>
                </label>
                <label className="flex flex-col gap-1 self-start">
                  <span className="text-xs font-medium text-primary">Tồn kho</span>
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="Tồn kho"
                    value={variantForm.stock}
                    onChange={(e) => setVariantForm({ ...variantForm, stock: e.target.value })}
                    className="px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                  />
                  <span className="text-[11px] leading-tight text-outline">Số lượng còn trong kho</span>
                </label>
                <label className="flex flex-col gap-1 self-start">
                  <span className="text-xs font-medium text-primary">Mã màu hiển thị</span>
                  <input
                    type="color"
                    title="Mã màu hiển thị"
                    value={variantForm.color_hex}
                    onChange={(e) => setVariantForm({ ...variantForm, color_hex: e.target.value })}
                    className="h-9 w-full rounded border border-surface-variant bg-surface p-1"
                  />
                  <span className="text-[11px] leading-tight text-outline">Chấm màu trên trang sản phẩm</span>
                </label>
              </div>
              <p className="text-xs font-medium text-primary">
                Ảnh theo màu
              </p>
              <div className="flex items-center gap-2">
                <img
                  src={variantForm.variant_image || skuProduct.thumbnail || FALLBACK_IMG}
                  alt="Xem trước ảnh màu"
                  className="w-10 h-11 rounded object-cover border border-surface-variant shrink-0"
                />
                <input
                  type="text"
                  placeholder="Link ảnh theo màu (để trống = dùng ảnh chính của sản phẩm)"
                  value={variantForm.variant_image}
                  onChange={(e) => setVariantForm({ ...variantForm, variant_image: e.target.value })}
                  className="flex-1 px-3 py-2 rounded border border-surface-variant bg-surface text-body-sm"
                />
                <label className="px-3 py-2 rounded border border-primary text-primary text-xs font-medium cursor-pointer hover:bg-primary hover:text-on-primary whitespace-nowrap">
                  {uploadingImg ? 'Đang tải...' : 'Chọn ảnh'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files && e.target.files[0];
                      e.target.value = '';
                      handleUploadImage(file, (url) =>
                        setVariantForm((prev) => ({ ...prev, variant_image: url }))
                      );
                    }}
                  />
                </label>
              </div>
              <p className="text-xs text-outline">
                Tùy chọn, để trống sẽ dùng ảnh chính của sản phẩm. Ảnh gắn cho 1 màu sẽ tự động áp dụng cho tất cả size cùng màu.
              </p>
              <div className="flex justify-end gap-2">
                {editingVariantId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVariantId(null);
                      setVariantForm({ ...EMPTY_VARIANT });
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

      {/* === MODAL 3: THÊM / SỬA DANH MỤC === */}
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
                {/* Chỉ cho chọn các danh mục cấp 1 (!c.parent_id) và loại trừ chính nó (c._id !== editingCatId) để tránh vòng lặp cha-con */}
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
