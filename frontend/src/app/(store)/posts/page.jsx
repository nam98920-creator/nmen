'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi, formatDate, FALLBACK_IMG } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

export default function PostsAndContactPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form Liên hệ
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.full_name || '');
      setEmail((prev) => prev || user.email || '');
      setPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    fetchApi('/api/posts?limit=12')
      .then((res) => setPosts(res.data || []))
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  async function handleContactSubmit(e) {
    e.preventDefault();
    setSending(true);
    try {
      await fetchApi('/api/contacts', {
        method: 'POST',
        body: {
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          subject: subject.trim(),
          message: message.trim(),
        },
      });
      showToast('Gửi liên hệ thành công! NMEN sẽ phản hồi bạn sớm nhất.');
      setSubject('');
      setMessage('');
    } catch (err) {
      showToast(err.message || 'Không thể gửi liên hệ', 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
      {/* Phần 1: Tin tức & Cẩm nang phối đồ */}
      <section className="space-y-8">
        <div className="border-b border-surface-variant pb-5">
          <span className="text-label-md uppercase tracking-widest text-secondary">
            Editorial Journal
          </span>
          <h1 className="text-headline-lg font-headline-lg text-primary mt-1">
            Tin Tức &amp; Cẩm Nang Phối Đồ
          </h1>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 bg-surface-container rounded-lg animate-pulse" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <p className="text-body-md text-outline">Chưa có bài viết nào được xuất bản.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {posts.map((post) => (
              <Link
                key={post._id}
                href={`/posts/${post.slug}`}
                className="group bg-surface-container-lowest border border-surface-variant rounded-xl overflow-hidden flex flex-col hover:border-secondary transition-colors"
              >
                <div className="aspect-[16/10] overflow-hidden bg-surface-container">
                  <img
                    src={post.thumbnail || FALLBACK_IMG}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5 flex flex-col flex-grow justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-body-sm text-outline">
                      <span>{formatDate(post.created_at)}</span>
                      <span>{post.view_count || 0} lượt xem</span>
                    </div>
                    <h2 className="text-title-md text-primary group-hover:text-secondary line-clamp-2">
                      {post.title}
                    </h2>
                    <p className="text-body-sm text-on-surface-variant line-clamp-3">
                      {post.summary}
                    </p>
                  </div>
                  <span className="text-label-md uppercase text-secondary font-semibold">
                    Đọc chi tiết →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Phần 2: Liên hệ & Hỗ trợ khách hàng */}
      <section
        id="contact"
        className="pt-10 border-t border-surface-variant grid grid-cols-1 lg:grid-cols-12 gap-10"
      >
        <div className="lg:col-span-5 space-y-5">
          <span className="text-label-md uppercase tracking-widest text-secondary">
            Customer Care
          </span>
          <h2 className="text-headline-md font-headline-md text-primary">
            Liên Hệ Tư Vấn &amp; Hỗ Trợ
          </h2>
          <p className="text-body-md text-on-surface-variant leading-relaxed">
            Quý khách cần tư vấn chọn size, chính sách đổi trả hoặc đặt đồng phục doanh nghiệp? Hãy
            để lại lời nhắn, đội ngũ NMEN sẽ liên hệ trong vòng 2 giờ làm việc.
          </p>
          <div className="space-y-3 text-body-sm bg-surface-container-low p-5 rounded-xl border border-surface-variant">
            <p className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[18px]">call</span>
              <span>Hotline VIP: 1900 6868</span>
            </p>
            <p className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[18px]">mail</span>
              <span>Email: cskh@nmen.vn</span>
            </p>
            <p className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[18px]">location_on</span>
              <span>Showroom Hà Nội: 12 Tràng Tiền, Q. Hoàn Kiếm</span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleContactSubmit}
            className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 sm:p-8 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface text-body-sm"
                />
              </div>
              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">
                  Số điện thoại *
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface text-body-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface text-body-sm"
                />
              </div>
              <div>
                <label className="block text-body-sm font-medium text-primary mb-1">
                  Chủ đề cần hỗ trợ *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="VD: Tư vấn chọn size Blazer"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface text-body-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-body-sm font-medium text-primary mb-1">
                Nội dung tin nhắn *
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Nhập chi tiết yêu cầu của bạn..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-surface-variant bg-surface text-body-sm"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="px-7 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase tracking-widest hover:bg-tertiary-container disabled:opacity-50"
            >
              {sending ? 'Đang gửi...' : 'Gửi Liên Hệ'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
