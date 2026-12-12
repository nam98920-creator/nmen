/**
 * Tên file: frontend/next.config.mjs
 * Chức năng: File cấu hình chính của Next.js (Frontend chạy ở cổng 3000).
 * Điểm quan trọng nhất trong file này:
 *   1. `rewrites()`: Thiết lập cầu nối Proxy chuyển mọi request `/api/*` sang Express Backend (cổng 5000).
 *   2. `headers()`: Gắn các HTTP Security Headers cơ bản cho toàn bộ trang web để tăng bảo mật.
 */

/** @type {import('next').NextConfig} */
// Địa chỉ server Express Backend. Nếu không khai báo biến môi trường BACKEND_URL thì mặc định là http://127.0.0.1:5000
const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:5000';

// TODO(security): Trong môi trường production thực tế nên cấu hình CSP dùng nonce động
// thay vì 'unsafe-inline' và chuyển ảnh/font về self-host hoặc bổ sung SRI đầy đủ.
const nextConfig = {
  images: {
    // Tắt bộ tối ưu ảnh server-side của Next.js để load trực tiếp link ảnh ngoài (Google/Unsplash) không bị lỗi cấu hình domain
    unoptimized: true,
  },

  // === CƠ CHẾ REWRITES (PROXY API TỪ CỔNG 3000 SANG CỔNG 5000) ===
  // Tại sao Frontend chỉ cần gọi `fetch('/api/products')` mà KHÔNG cần ghi `http://127.0.0.1:5000/api/products`?
  // -> Vì Next.js server đứng giữa làm "người chuyển tiếp" (reverse proxy):
  //    Trình duyệt gửi tới `http://127.0.0.1:3000/api/products` ---> Next.js âm thầm chuyển tiếp tới `http://127.0.0.1:5000/api/products`.
  // Tại sao cách này lại RẤT QUAN TRỌNG cho HttpOnly Cookie (`nmen_token`, `nmen_admin_token`)?
  // -> Vì dưới góc nhìn của trình duyệt, cả giao diện web lẫn API đều nằm trên CÙNG MỘT ORIGIN (`http://127.0.0.1:3000`).
  //    Nhờ cùng origin (same-origin), trình duyệt tự động lưu và đính kèm HttpOnly Cookie ở mọi request mà KHÔNG bị lỗi CORS
  //    và KHÔNG bị trình duyệt chặn cookie bên thứ 3 (SameSite=Lax vẫn hoạt động trơn tru trên localhost).
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },

  // === CẤU HÌNH SECURITY HEADERS CHO TOÀN BỘ ROUTE `/(.*)` ===
  // Các header bảo mật cơ bản được gắn tự động vào mọi phản hồi HTTP trả về trình duyệt:
  //   - X-Frame-Options: DENY -> Cấm trang web khác nhúng NMEN vào thẻ <iframe> (chống tấn công Clickjacking).
  //   - X-Content-Type-Options: nosniff -> Ép trình duyệt đọc đúng kiểu dữ liệu Content-Type, không tự đoán MIME (chống XSS qua file upload).
  //   - Referrer-Policy: strict-origin-when-cross-origin -> Khi bấm link ra ngoài chỉ gửi tên miền gốc, không làm lộ URL chi tiết bên trong.
  //   - Permissions-Policy: camera=(), microphone=(), geolocation=() -> Khóa quyền truy cập Camera, Micro, Vị trí vì web bán hàng không dùng tới.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
