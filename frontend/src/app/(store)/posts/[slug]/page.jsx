/**
 * Tên file: app/(store)/posts/[slug]/page.jsx
 * Phân hệ: Trang Khách hàng / Chi tiết bài viết cẩm nang
 * Route URL: /posts/[slug]
 * Màn hình tương ứng trong báo cáo ĐATN: Màn hình Chi tiết Bài viết (Editorial Post Detail)
 * Vai trò chính:
 *   - Đọc tham số `slug` từ URL và gọi API lấy chi tiết bài viết (đồng thời tăng lượt xem ở Backend).
 *   - Hiển thị tiêu đề, ngày đăng, lượt xem, tác giả, ảnh bìa, tóm tắt (`summary`) và nội dung tách theo đoạn văn (`\n`).
 * API sử dụng: GET /api/posts/:slug.
 */
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchApi, formatDate, FALLBACK_IMG } from '@/services/api';

export default function PostDetailPage() {
  // Lấy slug bài viết từ dynamic route parameter
  const { slug } = useParams();
  // Dữ liệu chi tiết bài viết (null nếu chưa tải hoặc không tìm thấy)
  const [post, setPost] = useState(null);
  // Trạng thái đang tải bài viết
  const [loading, setLoading] = useState(true);

  // Gọi API lấy chi tiết bài viết mỗi khi `slug` thay đổi
  useEffect(() => {
    if (!slug) return;
    fetchApi(`/api/posts/${slug}`)
      .then((res) => setPost(res.data || null))
      .catch(() => setPost(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <div className="py-16 text-center text-outline">Đang tải bài viết...</div>;
  }

  // Giao diện thông báo nếu bài viết không tồn tại hoặc đã bị ẩn
  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-headline-md font-headline-md text-primary">Không tìm thấy bài viết</h1>
        <Link
          href="/posts"
          className="inline-block px-6 py-3 bg-primary text-on-primary rounded-lg text-label-md uppercase"
        >
          Quay lại trang tin tức
        </Link>
      </div>
    );
  }

  // Tách nội dung bài viết theo ký tự xuống dòng thành các đoạn văn để render an toàn (không dùng dangerouslySetInnerHTML)
  const paragraphs = String(post.content || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* === PHẦN TIÊU ĐỀ & THÔNG TIN BÀI VIẾT === */}
      <div className="space-y-4">
        <Link href="/posts" className="text-body-sm text-secondary hover:underline">
          ← Quay lại Tin tức &amp; Cẩm nang phối đồ
        </Link>
        <h1 className="text-headline-md sm:text-headline-lg font-headline-md text-primary">
          {post.title}
        </h1>
        <div className="flex flex-wrap items-center gap-4 text-body-sm text-outline border-b border-surface-variant pb-4">
          <span>Ngày đăng: {formatDate(post.created_at)}</span>
          <span>·</span>
          <span>{post.view_count || 0} lượt xem</span>
          {post.author_id && post.author_id.full_name && (
            <>
              <span>·</span>
              <span>Tác giả: {post.author_id.full_name}</span>
            </>
          )}
        </div>
      </div>

      {/* === PHẦN ẢNH BÌA & TÓM TẮT BÀI VIẾT === */}
      {post.thumbnail && (
        <div className="aspect-[16/9] rounded-xl overflow-hidden border border-surface-variant bg-surface-container">
          <img
            src={post.thumbnail || FALLBACK_IMG}
            alt={post.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {post.summary && (
        <p className="text-body-lg font-medium text-primary bg-surface-container-low p-5 rounded-xl border-l-4 border-secondary">
          {post.summary}
        </p>
      )}

      {/* === PHẦN NỘI DUNG CHI TIẾT BÀI VIẾT === */}
      <div className="space-y-4 text-body-lg text-on-surface-variant leading-relaxed">
        {paragraphs.map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>
    </article>
  );
}
