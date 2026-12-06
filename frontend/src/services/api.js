// Hàm gọi API dùng chung cho toàn bộ Frontend NMEN
// Tự động gửi kèm Cookie (HttpOnly) và X-CSRF-Token cho các phương thức thay đổi dữ liệu.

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

export async function ensureCsrfToken() {
  let token = getCookie('nmen_csrf');
  if (token) return token;

  const res = await fetch('/api/auth/csrf', {
    method: 'GET',
    credentials: 'include',
  });
  const json = await res.json();
  return (json && json.data && json.data.csrfToken) || getCookie('nmen_csrf');
}

export async function fetchApi(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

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

export function formatPrice(value) {
  const num = Number(value || 0);
  return num.toLocaleString('vi-VN') + '₫';
}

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

export const ORDER_STATUS_INFO = {
  pending: { label: 'Chờ xác nhận', className: 'bg-secondary-container text-on-secondary-container' },
  confirmed: { label: 'Đã xác nhận', className: 'bg-blue-100 text-blue-800' },
  shipping: { label: 'Đang giao hàng', className: 'bg-indigo-100 text-indigo-800' },
  completed: { label: 'Hoàn thành', className: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Đã hủy', className: 'bg-error-container text-on-error-container' },
};

export const PAYMENT_STATUS_INFO = {
  unpaid: { label: 'Chưa thanh toán', className: 'bg-amber-100 text-amber-800' },
  paid: { label: 'Đã thanh toán', className: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Thất bại', className: 'bg-error-container text-on-error-container' },
  refunded: { label: 'Đã hoàn tiền', className: 'bg-surface-container-highest text-on-surface-variant' },
};

export const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80';

export const FREE_SHIPPING_THRESHOLD = 500000;
export const DEFAULT_SHIPPING_FEE = 35000;
