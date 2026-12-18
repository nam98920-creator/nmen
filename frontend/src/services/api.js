/**
 * Tên file: services/api.js
 * Phân hệ: Service / Tiện ích gọi API & Định dạng dữ liệu dùng chung (Frontend)
 * Màn hình tương ứng trong báo cáo ĐATN: Dùng xuyên suốt toàn bộ các màn hình Khách hàng & Quản trị
 * Vai trò chính:
 *   - Đóng gói hàm `fetchApi` giao tiếp với Backend Express thông qua proxy `/api/*`.
 *   - Tự động đính kèm cookie phiên (HttpOnly) và mã chống giả mạo CSRF (`X-CSRF-Token`).
 *   - Cung cấp các hàm định dạng tiền tệ, ngày giờ và các hằng số trạng thái đơn hàng / thanh toán.
 * API liên quan: GET /api/auth/csrf và toàn bộ các endpoint `/api/*`.
 */

// Hàm gọi API dùng chung cho toàn bộ Frontend NMEN
// Tự động gửi kèm Cookie (HttpOnly) và X-CSRF-Token cho các phương thức thay đổi dữ liệu.

/**
 * Đọc giá trị của một cookie theo tên từ `document.cookie` (chỉ chạy phía trình duyệt).
 * Dùng để lấy cookie `nmen_csrf` (non-HttpOnly) phục vụ cơ chế Double-Submit CSRF Cookie.
 */
function getCookie(name) {
  if (typeof document === 'undefined') return '';
  const pairs = document.cookie.split('; ');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx);
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1));
    }
  }
  return '';
}

// Giữ chung 1 promise xin CSRF token đang chạy để tránh race-condition (VD: React 18 StrictMode)
let csrfTokenPromise = null;

/**
 * Đảm bảo trình duyệt đã có CSRF token trước khi gửi request thay đổi dữ liệu.
 * Nếu cookie `nmen_csrf` chưa tồn tại, gọi GET `/api/auth/csrf` để Backend cấp phát mới.
 */
export async function ensureCsrfToken() {
  const existing = getCookie('nmen_csrf');
  if (existing) return existing;

  if (!csrfTokenPromise) {
    csrfTokenPromise = fetch('/api/auth/csrf', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
      .then((res) => res.json())
      .then((json) => (json && json.data && json.data.csrfToken) || getCookie('nmen_csrf'))
      .finally(() => {
        csrfTokenPromise = null;
      });
  }

  return csrfTokenPromise;
}

/**
 * Hàm wrapper quanh `fetch` dùng chung cho toàn bộ Frontend:
 * - Tự gán `Content-Type: application/json` nếu body không phải `FormData`.
 * - Tự động gọi `ensureCsrfToken()` và gắn header `X-CSRF-Token` với POST/PUT/PATCH/DELETE.
 * - Luôn truyền `credentials: 'include'` để gửi kèm HttpOnly Cookie và `cache: 'no-store'`.
 * - Nếu HTTP status không OK (`!res.ok`), ném Error có gắn `status` và `data` từ server.
 */
export async function fetchApi(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  // Bảo vệ CSRF cho các phương thức làm thay đổi trạng thái dữ liệu
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  const fetchOptions = {
    method,
    headers,
    credentials: 'include',
    cache: 'no-store',
  };

  if (options.body !== undefined) {
    fetchOptions.body = isFormData ? options.body : JSON.stringify(options.body);
  }

  const res = await fetch(path, fetchOptions);
  let data = null;
  try {
    data = await res.json();
  } catch (err) {
    data = null;
  }

  if (!res.ok) {
    const message = (data && data.message) || 'Đã xảy ra lỗi khi kết nối máy chủ';
    const error = new Error(message);
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

/** Định dạng số tiền theo chuẩn Việt Nam (ví dụ: 500.000₫) */
export function formatPrice(value) {
  const num = Number(value || 0);
  return num.toLocaleString('vi-VN') + '₫';
}

/** Định dạng chuỗi ngày thành dd/mm/yyyy (trả về '—' nếu dữ liệu rỗng hoặc không hợp lệ) */
export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Định dạng chuỗi ngày giờ thành dd/mm/yyyy HH:mm theo múi giờ/chuẩn Việt Nam */
export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Ánh xạ mã trạng thái đơn hàng sang nhãn tiếng Việt và class CSS huy hiệu (badge) */
export const ORDER_STATUS_INFO = {
  pending: { label: 'Chờ xác nhận', className: 'bg-secondary-container text-on-secondary-container' },
  confirmed: { label: 'Đã xác nhận', className: 'bg-blue-100 text-blue-800' },
  shipping: { label: 'Đang giao hàng', className: 'bg-indigo-100 text-indigo-800' },
  completed: { label: 'Hoàn thành', className: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Đã hủy', className: 'bg-error-container text-on-error-container' },
  returned: { label: 'Trả hàng / Hoàn tiền', className: 'bg-purple-100 text-purple-800' },
};

/** Ánh xạ mã trạng thái thanh toán sang nhãn tiếng Việt và class CSS huy hiệu */
export const PAYMENT_STATUS_INFO = {
  unpaid: { label: 'Chưa thanh toán', className: 'bg-amber-100 text-amber-800' },
  paid: { label: 'Đã thanh toán', className: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Thất bại', className: 'bg-error-container text-on-error-container' },
  refunded: { label: 'Đã hoàn tiền', className: 'bg-surface-container-highest text-on-surface-variant' },
};

/** Ảnh dự phòng khi sản phẩm / bài viết / danh mục không có ảnh đại diện */
export const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80';

/** Ngưỡng giá trị đơn hàng được miễn phí vận chuyển (500.000₫) và phí ship mặc định (35.000₫) */
export const FREE_SHIPPING_THRESHOLD = 500000;
export const DEFAULT_SHIPPING_FEE = 35000;
