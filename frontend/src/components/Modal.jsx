/**
 * Tên file: components/Modal.jsx
 * Phân hệ: Component dùng chung / Hộp thoại Modal (Popup)
 * Màn hình tương ứng trong báo cáo ĐATN: Dùng trong các màn hình Admin CMS (thêm/sửa Sản phẩm, Danh mục, Voucher, Bài viết, Chi tiết đơn) & Hồ sơ Khách hàng (Chi tiết đơn, Đánh giá)
 * Vai trò chính:
 *   - Render lớp phủ nền mờ (backdrop) và hộp thoại căn giữa màn hình khi `open === true`.
 *   - Hỗ trợ đóng modal khi bấm ra vùng backdrop hoặc bấm nút X, đồng thời chặn sự kiện nổi bọt (`stopPropagation`) bên trong hộp thoại.
 */
'use client';

export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  // Không render DOM khi modal đang đóng
  if (!open) return null;

  return (
    /* === PHẦN LỚP PHỦ BACKDROP & KHUNG HỘP THOẠI MODAL === */
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className={`bg-surface-container-lowest border border-surface-variant rounded-xl shadow-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* === PHẦN TIÊU ĐỀ & NÚT ĐÓNG MODAL === */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-variant bg-surface-container-low">
          <h3 className="text-title-lg font-title-lg text-primary">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-outline hover:text-primary transition-colors p-1 rounded"
            aria-label="Đóng hộp thoại"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        {/* === PHẦN NỘI DUNG CUỘN BÊN TRONG MODAL === */}
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
