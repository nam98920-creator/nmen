'use client';

/**
 * Tên file: frontend/src/app/admin/users/page.jsx
 * Phân hệ: Phân hệ Quản trị Admin
 * Route URL: /admin/users
 * Màn hình tương ứng trong 14 màn hình ĐATN: Màn hình 14/14 — Admin: Quản lý Khách hàng, Đánh giá & Nội dung Website
 * API Back-end sử dụng:
 *   - GET /api/admin/users & PATCH /api/admin/users/:id/status: Xem danh sách người dùng và khóa/mở khóa tài khoản khách hàng
 *   - GET /api/admin/reviews, PATCH /api/admin/reviews/:id/status & DELETE /api/admin/reviews/:id: Kiểm duyệt (ẩn/hiện) hoặc xóa đánh giá sản phẩm
 *   - GET / POST / DELETE /api/admin/banners(/:id): Quản lý banner quảng cáo trên Trang chủ & Lookbook
 *   - GET / POST / DELETE /api/admin/posts(/:id): Quản lý bài viết tin tức thời trang
 *   - GET /api/admin/contacts & PATCH /api/admin/contacts/:id: Xem liên hệ khách hàng và gửi phản hồi (admin_reply)
 * Chức năng chính:
 *   - Quản lý tập trung 5 nhóm dữ liệu qua 5 tab: Người dùng, Đánh giá, Banners, Bài viết, Liên hệ
 *   - Cung cấp 3 Modal tác vụ: Thêm Banner mới, Soạn Bài viết mới và Phản hồi Liên hệ khách hàng
 */

import { useEffect, useState, useCallback } from 'react';
import { fetchApi, formatDate, FALLBACK_IMG } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import Modal from '@/components/Modal';

export default function AdminUsersAndContentPage() {
  const { showToast } = useToast();
  // --- NHÓM STATE 1: ĐIỀU HƯỚNG 5 TAB QUẢN TRỊ ---
  // Trang này gom 5 phân hệ quản trị vào 1 màn hình duy nhất, chuyển đổi bằng state `tab`:
  //   'users' (Người dùng) | 'reviews' (Đánh giá) | 'banners' (Banner) | 'posts' (Bài viết) | 'contacts' (Liên hệ)
  const [tab, setTab] = useState('users');

  // --- NHÓM STATE 2: DỮ LIỆU CỦA 5 PHÂN HỆ CON & TRẠNG THÁI TẢI ---
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [banners, setBanners] = useState([]);
  const [posts, setPosts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  // --- NHÓM STATE 3: MODAL THÊM BANNER MỚI ---
  // position: 'home_main' (banner lớn Trang chủ) hoặc 'lookbook' (ảnh bộ sưu tập)
  const [bannerModal, setBannerModal] = useState(false);
  const [bannerForm, setBannerForm] = useState({
    title: '',
    image_url: '',
    link_url: '/products',
    position: 'home_main',
    sort_order: '0',
    status: 'active',
  });

  // --- NHÓM STATE 4: MODAL SOẠN BÀI VIẾT TIN TỨC MỚI ---
  const [postModal, setPostModal] = useState(false);
  const [postForm, setPostForm] = useState({
    title: '',
    thumbnail: '',
    summary: '',
    content: '',
    status: 'published',
  });

  // --- NHÓM STATE 5: MODAL PHẢN HỒI LIÊN HỆ KHÁCH HÀNG ---
  // replyTarget: lưu object liên hệ đang chọn trả lời (khác null thì Modal tự mở)
  // replyText: nội dung câu trả lời Admin đang gõ
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');

  // Tải ĐỒNG THỜI toàn bộ 5 danh sách (Người dùng, Đánh giá, Banner, Bài viết, Liên hệ) bằng Promise.all.
  // Nhờ gọi song song 1 lần ngay khi vào trang, khi Admin bấm chuyển qua lại giữa 5 tab sẽ mượt ngay lập tức không phải chờ tải lại.
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes, bRes, pRes, cRes] = await Promise.all([
        fetchApi('/api/admin/users?limit=50'),
        fetchApi('/api/admin/reviews?limit=50'),
        fetchApi('/api/admin/banners'),
        fetchApi('/api/admin/posts?limit=50'),
        fetchApi('/api/admin/contacts?limit=50'),
      ]);
      setUsers(uRes.data || []);
      setReviews(rRes.data || []);
      setBanners(bRes.data || []);
      setPosts(pRes.data || []);
      setContacts(cRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  // Chạy loadAll() 1 lần duy nhất khi mở trang để nạp sẵn dữ liệu cho cả 5 tab
  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // =========================================================================
  // TAB 1 — HÀM QUẢN LÝ NGƯỜI DÙNG (Khóa / Mở khóa tài khoản)
  // =========================================================================

  // Đảo trạng thái tài khoản khách hàng giữa 'active' (Hoạt động) và 'locked' (Đã khóa).
  // Khi bị khóa ('locked'), Back-end sẽ chặn không cho tài khoản đó đăng nhập nữa.
  async function toggleUserStatus(u) {
    const nextStatus = u.status === 'active' ? 'locked' : 'active';
    try {
      await fetchApi(`/api/admin/users/${u._id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      showToast(nextStatus === 'locked' ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // TAB 2 — HÀM KIỂM DUYỆT ĐÁNH GIÁ SẢN PHẨM (Ẩn / Hiện / Xóa)
  // =========================================================================

  // Đảo trạng thái hiển thị đánh giá giữa 'visible' (Hiện trên trang sản phẩm) và 'hidden' (Ẩn khỏi Storefront)
  async function toggleReviewStatus(r) {
    const nextStatus = r.status === 'visible' ? 'hidden' : 'visible';
    try {
      await fetchApi(`/api/admin/reviews/${r._id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      showToast('Đã cập nhật hiển thị đánh giá');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa vĩnh viễn đánh giá spam/vi phạm khỏi cơ sở dữ liệu
  async function deleteReview(id) {
    try {
      await fetchApi(`/api/admin/reviews/${id}`, { method: 'DELETE' });
      showToast('Đã xóa đánh giá');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // TAB 3 — HÀM CRUD BANNER QUẢNG CÁO (Thêm mới / Xóa)
  // =========================================================================

  // Tạo Banner mới cho vị trí Hero Trang chủ (home_main) hoặc Lookbook, sau đó đóng Modal và reset form
  async function handleCreateBanner(e) {
    e.preventDefault();
    try {
      await fetchApi('/api/admin/banners', {
        method: 'POST',
        body: { ...bannerForm, sort_order: Number(bannerForm.sort_order) || 0 },
      });
      showToast('Thêm Banner thành công!');
      setBannerModal(false);
      setBannerForm({
        title: '',
        image_url: '',
        link_url: '/products',
        position: 'home_main',
        sort_order: '0',
        status: 'active',
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa Banner theo ID rồi tải lại danh sách
  async function deleteBanner(id) {
    try {
      await fetchApi(`/api/admin/banners/${id}`, { method: 'DELETE' });
      showToast('Đã xóa Banner');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // TAB 4 — HÀM CRUD BÀI VIẾT TIN TỨC (Đăng bài mới / Xóa bài)
  // =========================================================================

  // Đăng bài viết tin tức / cẩm nang phối đồ mới lên mục Tin tức (/news), đóng Modal và reset form
  async function handleCreatePost(e) {
    e.preventDefault();
    try {
      await fetchApi('/api/admin/posts', { method: 'POST', body: postForm });
      showToast('Đăng bài viết thành công!');
      setPostModal(false);
      setPostForm({ title: '', thumbnail: '', summary: '', content: '', status: 'published' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Xóa bài viết theo ID rồi tải lại danh sách
  async function deletePost(id) {
    try {
      await fetchApi(`/api/admin/posts/${id}`, { method: 'DELETE' });
      showToast('Đã xóa bài viết');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // TAB 5 — HÀM PHẢN HỒI LIÊN HỆ KHÁCH HÀNG
  // =========================================================================

  // Gửi câu trả lời của Admin (admin_reply) cho liên hệ đang chọn và tự chuyển trạng thái sang 'replied'
  async function handleReplyContact(e) {
    e.preventDefault();
    if (!replyTarget) return;
    try {
      await fetchApi(`/api/admin/contacts/${replyTarget._id}`, {
        method: 'PATCH',
        body: { admin_reply: replyText.trim(), status: 'replied' },
      });
      showToast('Đã lưu phản hồi liên hệ!');
      setReplyTarget(null);
      setReplyText('');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* === HEADER QUẢN LÝ KHÁCH HÀNG, ĐÁNH GIÁ & NỘI DUNG WEBSITE === */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-variant pb-4">
        <div>
          <span className="text-label-md uppercase tracking-widest text-secondary">
            Users &amp; Content CMS
          </span>
          <h1 className="text-headline-md font-headline-md text-primary">
            Khách Hàng, Đánh Giá &amp; Nội Dung Website
          </h1>
        </div>
        <div className="flex gap-2">
          {tab === 'banners' && (
            <button
              type="button"
              onClick={() => setBannerModal(true)}
              className="px-4 py-2 bg-primary text-on-primary rounded-lg text-label-md uppercase"
            >
              + Thêm Banner
            </button>
          )}
          {tab === 'posts' && (
            <button
              type="button"
              onClick={() => setPostModal(true)}
              className="px-4 py-2 bg-primary text-on-primary rounded-lg text-label-md uppercase"
            >
              + Viết Bài Mới
            </button>
          )}
        </div>
      </div>

      {/* === KHU VỰC 1: THANH CHUYỂN 5 TAB QUẢN LÝ === */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'users', label: `Người dùng (${users.length})` },
          { key: 'reviews', label: `Đánh giá (${reviews.length})` },
          { key: 'banners', label: `Banners (${banners.length})` },
          { key: 'posts', label: `Bài viết (${posts.length})` },
          { key: 'contacts', label: `Liên hệ (${contacts.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-body-sm font-medium ${
              tab === t.key
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-outline">Đang tải dữ liệu...</div>
      ) : (
        <>
          {/* === TAB 1: DANH SÁCH NGƯỜI DÙNG & KHÓA/MỞ KHÓA TÀI KHOẢN === */}
          {tab === 'users' && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
                  <tr>
                    <th className="p-4">Họ tên</th>
                    <th className="p-4">Email / SĐT</th>
                    <th className="p-4 text-center">Vai trò</th>
                    <th className="p-4 text-center">Trạng thái</th>
                    <th className="p-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="p-4 font-semibold text-primary">{u.full_name}</td>
                      <td className="p-4">
                        <p>{u.email}</p>
                        <p className="text-xs text-outline">{u.phone}</p>
                      </td>
                      <td className="p-4 text-center">
                        <span className="px-2 py-0.5 rounded bg-surface-container text-xs uppercase">
                          {u.role}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${
                            u.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-error-container text-on-error-container'
                          }`}
                        >
                          {u.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {/* Ẩn nút khóa đối với tài khoản admin để tránh quản trị viên tự khóa chính mình */}
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u)}
                            className={`px-3 py-1 rounded text-xs border ${
                              u.status === 'active'
                                ? 'border-error text-error hover:bg-error hover:text-on-error'
                                : 'border-emerald-700 text-emerald-700 hover:bg-emerald-700 hover:text-white'
                            }`}
                          >
                            {u.status === 'active' ? 'Khóa TK' : 'Mở khóa'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* === TAB 2: KIỂM DUYỆT ĐÁNH GIÁ SẢN PHẨM === */}
          {tab === 'reviews' && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
                  <tr>
                    <th className="p-4">Khách hàng</th>
                    <th className="p-4">Sản phẩm</th>
                    <th className="p-4">Sao &amp; Nội dung</th>
                    <th className="p-4 text-center">Hiển thị</th>
                    <th className="p-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant">
                  {reviews.map((r) => (
                    <tr key={r._id}>
                      <td className="p-4 font-medium">
                        {(r.user_id && r.user_id.full_name) || 'Khách hàng'}
                      </td>
                      <td className="p-4">{(r.product_id && r.product_id.name) || '—'}</td>
                      <td className="p-4">
                        <p className="text-secondary font-semibold">{r.rating} ★</p>
                        <p className="text-on-surface-variant">{r.comment}</p>
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${
                            r.status === 'visible'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-surface-container-highest text-outline'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleReviewStatus(r)}
                          className="px-2.5 py-1 rounded border border-surface-variant text-xs"
                        >
                          {r.status === 'visible' ? 'Ẩn' : 'Hiện'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteReview(r._id)}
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

          {/* === TAB 3: QUẢN LÝ BANNER QUẢNG CÁO === */}
          {tab === 'banners' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {banners.map((b) => (
                <div
                  key={b._id}
                  className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-hidden"
                >
                  <img
                    src={b.image_url || FALLBACK_IMG}
                    alt={b.title}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-4 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs uppercase px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container">
                        {b.position}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteBanner(b._id)}
                        className="text-xs text-error hover:underline"
                      >
                        Xóa
                      </button>
                    </div>
                    <p className="font-semibold text-primary">{b.title}</p>
                    <p className="text-xs text-outline truncate">{b.link_url}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* === TAB 4: QUẢN LÝ BÀI VIẾT TIN TỨC === */}
          {tab === 'posts' && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="bg-surface-container-low border-b border-surface-variant text-outline">
                  <tr>
                    <th className="p-4">Tiêu đề bài viết</th>
                    <th className="p-4">Ngày đăng</th>
                    <th className="p-4 text-center">Lượt xem</th>
                    <th className="p-4 text-center">Trạng thái</th>
                    <th className="p-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant">
                  {posts.map((p) => (
                    <tr key={p._id}>
                      <td className="p-4 font-semibold text-primary">{p.title}</td>
                      <td className="p-4 text-outline">{formatDate(p.created_at)}</td>
                      <td className="p-4 text-center">{p.view_count || 0}</td>
                      <td className="p-4 text-center">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs">
                          {p.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => deletePost(p._id)}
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

          {/* === TAB 5: QUẢN LÝ & PHẢN HỒI LIÊN HỆ KHÁCH HÀNG === */}
          {tab === 'contacts' && (
            <div className="space-y-4">
              {contacts.map((c) => (
                <div
                  key={c._id}
                  className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-primary">{c.subject}</span>
                      <span className="text-body-sm text-outline ml-2">
                        — {c.full_name} ({c.email} · {c.phone})
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        c.status === 'replied'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">{c.message}</p>
                  {c.admin_reply && (
                    <p className="text-body-sm bg-surface-container-low p-3 rounded border-l-4 border-secondary">
                      <strong>Phản hồi Admin:</strong> {c.admin_reply}
                    </p>
                  )}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTarget(c);
                        setReplyText(c.admin_reply || '');
                      }}
                      className="px-3 py-1 rounded bg-primary text-on-primary text-xs"
                    >
                      Phản hồi
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* === MODAL 1: THÊM BANNER MỚI === */}
      <Modal open={bannerModal} onClose={() => setBannerModal(false)} title="Thêm Banner Mới">
        <form onSubmit={handleCreateBanner} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Tiêu đề Banner *"
            value={bannerForm.title}
            onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <input
            type="text"
            required
            placeholder="URL hình ảnh *"
            value={bannerForm.image_url}
            onChange={(e) => setBannerForm({ ...bannerForm, image_url: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Đường dẫn liên kết"
              value={bannerForm.link_url}
              onChange={(e) => setBannerForm({ ...bannerForm, link_url: e.target.value })}
              className="px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            />
            <select
              value={bannerForm.position}
              onChange={(e) => setBannerForm({ ...bannerForm, position: e.target.value })}
              className="px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
            >
              <option value="home_main">Hero Trang chủ</option>
              <option value="lookbook">Lookbook</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBannerModal(false)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm"
            >
              Lưu Banner
            </button>
          </div>
        </form>
      </Modal>

      {/* === MODAL 2: SOẠN & ĐĂNG BÀI VIẾT MỚI === */}
      <Modal open={postModal} onClose={() => setPostModal(false)} title="Soạn Bài Viết Mới">
        <form onSubmit={handleCreatePost} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Tiêu đề bài viết *"
            value={postForm.title}
            onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <input
            type="text"
            required
            placeholder="URL ảnh bìa *"
            value={postForm.thumbnail}
            onChange={(e) => setPostForm({ ...postForm, thumbnail: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <input
            type="text"
            required
            placeholder="Tóm tắt ngắn *"
            value={postForm.summary}
            onChange={(e) => setPostForm({ ...postForm, summary: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <textarea
            rows={5}
            required
            placeholder="Nội dung chi tiết bài viết *"
            value={postForm.content}
            onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPostModal(false)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm"
            >
              Đăng bài
            </button>
          </div>
        </form>
      </Modal>

      {/* === MODAL 3: PHẢN HỒI LIÊN HỆ KHÁCH HÀNG === */}
      <Modal
        open={Boolean(replyTarget)}
        onClose={() => setReplyTarget(null)}
        title={`Phản hồi: ${replyTarget ? replyTarget.subject : ''}`}
      >
        <form onSubmit={handleReplyContact} className="space-y-4">
          <textarea
            rows={4}
            required
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Nhập nội dung phản hồi cho khách hàng..."
            className="w-full px-3 py-2 rounded-lg border border-surface-variant bg-surface text-body-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="px-4 py-2 rounded-lg border border-surface-variant text-body-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-body-sm"
            >
              Gửi phản hồi
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
