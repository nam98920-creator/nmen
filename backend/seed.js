/**
 * Tên file: backend/seed.js
 * Chức năng: File khởi tạo dữ liệu mẫu (Seed Data) cho toàn bộ 14 Collections của MongoDB dự án NMEN.
 * Cách chạy: Mở terminal tại thư mục `backend` và gõ `node seed.js` (hoặc `npm run seed`).
 * LƯU Ý QUAN TRỌNG: Khi chạy file này, toàn bộ dữ liệu cũ trong 14 bảng sẽ bị XÓA SẠCH và nạp lại từ đầu!
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');

// Nạp đầy đủ 14 Mongoose Model tương ứng với 14 bảng (Collections) trong MongoDB
const User = require('./src/models/User');
const Category = require('./src/models/Category');
const Product = require('./src/models/Product');
const ProductVariant = require('./src/models/ProductVariant');
const Order = require('./src/models/Order');
const OrderDetail = require('./src/models/OrderDetail');
const Payment = require('./src/models/Payment');
const Voucher = require('./src/models/Voucher');
const Review = require('./src/models/Review');
const Wishlist = require('./src/models/Wishlist');
const Banner = require('./src/models/Banner');
const Post = require('./src/models/Post');
const Contact = require('./src/models/Contact');
const Notification = require('./src/models/Notification');

// === PHẦN 1: DANH SÁCH ẢNH MẪU (IMAGES) & XÓA SẠCH 14 COLLECTIONS ===
// Gom tất cả link ảnh mẫu vào 1 object `IMAGES` để dùng lại cho Sản phẩm, Danh mục, Banner và Bài viết.
// Nếu muốn đổi ảnh demo, chỉ cần sửa đường link tại đây là tự cập nhật khắp nơi.
const IMAGES = {
  heroMain:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAc90SLI9I5pnupvVp1qtNnyJ5NtAORsoqp2VNNI7DpalFlbqxcJp8gGAwyZL_rCPJcL2Tw8u9X3l2YnV8eNDhCASBspjZBBJxfRRGIzucwYNf5NRgyzCsLBYALXxo1Oii6KAwYhQ-OcstvHQo-FRes3SdijpDLfjIonPyuZOOmQijunmUSRaCHdftn7eFsQCJhZFDJKZVl31jqkDvtA1CPicNeAjmERPlQ4ybK7DXendbmz8kboI-_bVRbsEUBruq1qL6oNune2hS-',
  shirtPoplin:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBM_SdBUyu6Oc9gTZDYvdlquPkG9jk5zW_qY2p9LD6k8lriYoFv27MKuJiHU3Ibs2_pjmLhNjflCF7fU6elK7_rhZzdmfathLLTQtDHitlcQ4sMEUObl_SWgWRfdTl1qhbOS_osRT2rhzSvS5Vud-iQK9IDb7iD3isG8KXWTo1KTrm_nALOp02qqRmwpN1wLz-toQBpNY8h4llqNr7enkA45n-S-C0v6BsRnjFd-zRDjOy7FrUH7I6WJfJZatJeoc-TK3NkhO0sKDK1',
  poloBrown:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuADtlruYXoSAVFO6Guu04NPvKtb8AJXUHYlUb2weoz_K42PxCB0fMXWBBxjkv_fTLYrWjawgM98G9tAtxeJjo5xQPjs2Un38qlTUAQXRLxXcXaCXJevXUl888OAzQ6uoa5m2-2zeqleWK7Z-pKFN1KK8jUZxCY7f9jgeXYZaipXqGuANTWMhrFFYdfCCuTcH3freUDwjTS1X8Y12jadvFR_fni744p-Myq1BhWyVeWw-DOiLDkwIuQ5u0WlKuGhyjtmropkbyUT_Mjy',
  trousersDark:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuD818CkejnHVFFlN5xqHYxWDlpVqo0fPqbuSqeMstoj7FwUmigSpHGx3wYd2VLYgjKevjygjAUnEs_x0JG5uwjjsVWeu41FB-z0lY5kSSK5I3cbvoHiVOI6XxYmjXJH1Cxr2uomOoqTRRhBcPQpRCKo5SMQVlS2Jp6a0Nh6_2k_aY1txjN7VCoFGeFx9QW8HuaKvZTiEmhIPFjr5AFhOrjyIUYgXLluhHXnkjKUJ7VMhkbIcHoWa8kwyjK2PkIl74w3XdJQCiKbJDJX',
  blazerNavy:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuA2O6MPbCDzeBD0fYaGB8Xx3EG5zfjlMJ-o8Nw_NGS5Tv-EYOy1N_udiQ7tYBNLcM9PpJ-35Rk3pdy-81YiaCdA2SmfNzT8fh4mtpm5sLoiJRAS4EUWNejTIsIjTteHS6AeMXNl3ezJ0xGKtMc0QKw9yivjjTH49NbzlzObbuH-Eg1p5oIPpd4WdLkE5PiYvpJ08rfkdWy06B8IRsvwvg3c_W7H3itI_l_i0jATzmtb9gN3pNRwP-Hm-GMAR3qSuwuYhhQQ1xcWmRI5',
  shirtOxford:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBIOZmA4l42M1YYf4xT0B-ZnD3MSg9Km-406eOSn04sTgTklefR7sGhXKWeidqfzglewPRSg_Ixfr3ejzqyBWwfgs1EGeH-ZUUm4GxgIK6WmW_VpgXwx0B9YB7jTOm7oy6h7VGPJCNgJijcCDNbqGBQX7RldXxh8LXMvt_AvcvcAw48TPt_oB-Jsg9jZFSAM6eUMr8MBuT6rdac0OTES7OVruZKJzzuX7XBUsN1MvGabw2FnWYRH8Iv19I0tggps9yx45_ed1jIY99M',
  poloMocha:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDOga422rBNMvnSOYj30HXJFh47F4S5_QAkyoLWLx0V8IhvaqqweGp-G6J55tZBqCUcg5uqXYVNcg789JH8VNQLYnU9uqdqdO_uGboPdHQoAH0Lx0aMn-G9cnueSN5beE6Lz2bXf6Nxtbpl35PmQ_I_GrP_tlYM5Etk8X9dLy77iKq0djoYadwlHD1xogmXUuvzxieG3zqzJr_wWHeLM9XpOb1tMHMDL-cZ_omsnHBOZZpW6to4UZ5Zf8W4mBaqx4IOXi-yJuuIpVSH',
  trousersGrey:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAnelLHjWneXC2eINYO8t-TJP0_IVCpMEUidnAgv0Dxoe-wrnUS0anMPCeEqdVaxfd6VP9HFXAuRCI1u07Zxa6TlhCZrV9sgttiY-CQ5_pRPG7C2v9ltjwIzwHPl6eNDfB4Ne42DtS6J_MKFsn73h5libn9ylutBWurY-RnhKBek0yTgSEbBo86aswRFbhBQPCfJYB52f2WgdjDCXE7RbYKj-3KRbS3FjNQfaMuOiH1GQcTk2BAjBYNfDmUCRSuLGRgTAJep1Ka4a7M',
  blazerPlaid:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuD2kKVJNzLgBEQ3sU5tiKFKDCLmZKthcmKR-6Iv6DMaoS3ulAPjpMTjul1P5BcxVE_64OQV7nvSPtVKj7FzMaFnjussKv09PONVNnl-4vXTvyQjIsG5o_lr4d5oNvDyz8oZnerIiS-JNvF7P78NqOayIVOj-DePytmyKDefO22Xe5cftmEFQqKpXFirL0AgvCHDYcOqulkNzrfwhknrH0kUPUxTYawbJO46pSUvzl6v_9-NaRS5sAS_kCpBRBeCFmrBJmnMqW3PXkZU',
  lookbookMono:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuB4iEOeaWvZJCReNrhrkNeUOnFZqOxMJ1dbaq1xE0qFasCM4YIGmnRZVik-rHvdcAzcvYE8H6Uv1hrMfWa4Uk9p3Qqtf8mkx3GEG3iIUOQ8CARI6Hrr080c9zkUVV4r0lK9O211pdugyhNoZdhifbk7_VevlrKVZmHqv4GSkV-MFyxD2fmxEzpdMhMDEoAz85WkM76cKr_UM-3UQEbqlHdE7gRWpRuzqEAvbvnpV6HsLsyBlNcOJW_d_NtFw7NCbHRC-y9HBL_EvAjL',
  atelierTailor:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDUHdPAM36nSKwtLFvGqO9U_AMDhPKctyUQbl0Z6yKf4uQDB2Gaqb9B4FLwHi_1PfgX0GqI8KJyPHhOqf1Wq0dn0s49Kk_ohWfJg8PXd-I1Y3Crlgd-YjxQrDDY4X0Cv60mr6eXGHcj7mjKU3fyIXdz9jXWxJKiKoqeDTAFPIANdebC9Ng3jGi0ZlSAEyqlZUUbXu74DA8isNJkCN1rnQzpKgAvakO9DZ19N6dQ0CL12AMl0YwsWX2lB2tUNtI4KNO8tg9eiONM7aHG',
  lookbookStreet:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCnMel2dOQZZVV3rNNha0e1EMnE4R-WY1NjLxwACaXOxt8ys-h06SCN0pH4Q0sfac1O3rb_eE3pMnUBR94Zd9LWo8aFEM6brt3kzfhMMZ7N70TfXsmCMtFwCnboh4yK-JohsmamkauJbbJGscPgMkXZ_zvdk4SqHn_bwk6NmLFJ_o-NLeMAFnIwkA-BoCjq1JGpkToLeWJrPItGoyJICvVeqwmXjVeRgEn-t_cVdhv5nw2tOjxEFf6L_SQfcUI0BprroR2Ibw31L2c-',
  poloBlack:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAlSf3j5yQWtmJOY69edeBgnlJwRv9xC4mdU464Jy5V0_-qlOfBEA3dqYFrC5UJHXRtjNfFxrzTEgqIbBV5nuIla7roxyS9J-ancejnXGevLtF61sVoRInQt1vr2jN87AJ2VjPdL9RkWcPtjIdZKfMkxJ0ycoSbhLoeXbD4hUXjVjN5QZrAVgjh4kEWZpxaSwN0ERbCjjkKiNhi_QqdZlwscWoqp9oOthkJkjPrziHAe3mBR9UFiyPEsIWeFppvREY4Od_vXy6Ze89u',
  bomberNavy:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBVJvWiSlsiDHaCl81x9QxiFhp1tajQ6I1VFb7pdPOEfctqwd5w4OIrg9hpVwldq6KvUEhulSUJO_68cjpQhG1GIsQBkGjfK7AjEK-F4NeyfKBtTG1UdqNLoRQtC-VnN9Z1JVYQ3yqTblsMWAeRF2LMowtFtubKYBWQwpqd9ME10mGimRe00eBrey8WsoWf6zYqBC3Uq0amE1gThz6ms3SzrV3qRhrinBxGNCAPxGEb7eXwcyVDSgGm6esmAd5SFbIeeK1Dd3bdrV8S',
  shirtStripe:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuC-9bij9nfCvW0XuR7souF4MtlhMHgLk545xQ_q9Pm4AH9ZeBNu_k9UwfuJX1hJxkn2WJLgbsHQ893yIy8lpMQaDRjm9IBrzJEJ5Q8En0QX1kVOul5oxlL3wAUS__YgucilCExt_B6qtF0meDLMHN0_cRYONRGZ7-kFXcCczBn_pmdVQ-MnMC6Bji39FaxDJ8VQPqTn4impFsijbZK1UQRbE6WH2M-MvKhso_UU3DSf-wRl8OqqXzaS9PaZDoPseXvCNRTehBpKKs73',
  chinoBeige:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAWUDDfCF0lhCCN7-8D51VTLUALkGcMdo2crlwES1GzNMaJgHwxh7xQf-0m2VEWYokls14n5dNpgT5smzPLKzgegHu8X_NhfWpdotgL-T1GEPHQDXNKVw0X4i_UzEc3RhVeJ63FDBnoh7lmJvO-LN43C52r3lwnjvLqSV89JWKeKxE7T0s2eYbnPrsaOdcFb7JFMOe2NAaBDWmMklnUAwxIUEe6AQLEivyRnYRSTMC5y47Hy0hAekEwDmg9W317-upgytax7yZrFSsG',
};

// Hàm chính thực hiện toàn bộ quy trình nạp dữ liệu mẫu tuần tự từ Phần 1 -> Phần 8
async function runSeed() {
  try {
    // Kết nối tới MongoDB theo biến môi trường MONGO_URI trong file backend/.env
    await connectDB();
    console.log('Đang xóa dữ liệu cũ trên 14 Collections...');

    // Dùng Promise.all để xóa song song toàn bộ dữ liệu cũ trên cả 14 bảng cùng lúc (nhanh hơn xóa từng bảng)
    // Mục đích: Đảm bảo mỗi lần chạy lại `node seed.js` không bị lỗi trùng lặp email, slug hay mã SKU
    await Promise.all([
      User.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      ProductVariant.deleteMany({}),
      Order.deleteMany({}),
      OrderDetail.deleteMany({}),
      Payment.deleteMany({}),
      Voucher.deleteMany({}),
      Review.deleteMany({}),
      Wishlist.deleteMany({}),
      Banner.deleteMany({}),
      Post.deleteMany({}),
      Contact.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    // === PHẦN 2: TÀI KHOẢN MẪU (USERS) ===
    // Mật khẩu dùng chung cho TẤT CẢ tài khoản mẫu bên dưới là: Nmen@2026
    // Băm mật khẩu 1 lần bằng bcrypt (salt rounds = 10) rồi gán cho tất cả user mẫu để chạy seed nhanh hơn.
    // Danh sách tài khoản quan trọng khi bảo vệ đồ án / demo cho giảng viên:
    //   1. Admin (Quản trị viên): admin@nmen.vn / Nmen@2026 (role: 'admin', đăng nhập tại /admin/login)
    //   2. Khách hàng mẫu 1:      khachhang@nmen.vn / Nmen@2026 (role: 'customer', đăng nhập tại /login)
    //   3. Tài khoản bị khóa:     son.le@email.com / Nmen@2026 (status: 'locked' -> dùng để test tính năng chặn đăng nhập khi bị khóa)
    const password_hash = await bcrypt.hash('Nmen@2026', 10);
    const [adminUser, khachHang1, khachHang2, khachHang3] = await User.insertMany([
      {
        full_name: 'Quản trị viên NMEN',
        email: 'admin@nmen.vn',
        phone: '19006868',
        password_hash,
        address: '12 Tràng Tiền, Quận Hoàn Kiếm, Hà Nội',
        role: 'admin',
        status: 'active',
        created_at: new Date('2026-01-05T08:00:00Z'),
      },
      {
        full_name: 'Nguyễn Minh Hoàng',
        email: 'khachhang@nmen.vn',
        phone: '0912345678',
        password_hash,
        address: 'Tầng 12, Tòa nhà Saigon Centre, 67 Lê Lợi, Q.1, TP.HCM',
        role: 'customer',
        status: 'active',
        created_at: new Date('2026-01-10T09:00:00Z'),
      },
      {
        full_name: 'Nguyễn Văn Nam',
        email: 'nam.nguyen@email.com',
        phone: '0358892185',
        password_hash,
        address: 'Số 28A Lê Trọng Tấn, Phường Quang Trung, Q. Hà Đông, Hà Nội',
        role: 'customer',
        status: 'active',
        created_at: new Date('2026-01-14T10:00:00Z'),
      },
      {
        full_name: 'Trần Minh Đức',
        email: 'duc.tran@email.com',
        phone: '0903112233',
        password_hash,
        address: '18 Phan Chu Trinh, Quận Hoàn Kiếm, Hà Nội',
        role: 'customer',
        status: 'active',
        created_at: new Date('2026-02-05T11:00:00Z'),
      },
      {
        full_name: 'Lê Hoàng Sơn',
        email: 'son.le@email.com',
        phone: '0987654321',
        password_hash,
        address: '45 Nguyễn Huệ, Quận 1, TP.HCM',
        role: 'customer',
        status: 'locked',
        created_at: new Date('2026-03-18T14:00:00Z'),
      },
    ]);

    // === PHẦN 3: DANH MỤC 2 CẤP (CATEGORIES: 5 DANH MỤC CHA + 3 DANH MỤC CON) ===
    // Bước 3.1: Tạo 5 danh mục cha (không có parent_id) để lấy `_id` làm cha cho danh mục con bên dưới
    const [catShirt, catPolo, catTrouser, catBlazer, catAccessory] = await Category.insertMany([
      {
        name: 'Áo Sơ Mi',
        slug: 'ao-so-mi',
        description: 'Chống nhăn cao cấp, phom dáng Slim & Regular Fit hoàn hảo.',
        image_url: IMAGES.shirtPoplin,
        sort_order: 1,
        status: 'active',
      },
      {
        name: 'Áo Polo',
        slug: 'ao-polo',
        description: 'Chất liệu cotton Pima & sợi tre thoáng khí, sang trọng.',
        image_url: IMAGES.poloBrown,
        sort_order: 2,
        status: 'active',
      },
      {
        name: 'Quần Âu',
        slug: 'quan-au',
        description: 'Cạp quần tăng đơ thông minh, giữ phom đứng thẳng tự nhiên.',
        image_url: IMAGES.trousersDark,
        sort_order: 3,
        status: 'active',
      },
      {
        name: 'Blazer & Áo Khoác',
        slug: 'blazer-ao-khoac',
        description: 'Kỹ thuật may đo bán thủ công chuẩn Ý, thanh thoát đẳng cấp.',
        image_url: IMAGES.blazerNavy,
        sort_order: 4,
        status: 'active',
      },
      {
        name: 'Phụ Kiện',
        slug: 'phu-kien',
        description: 'Cà vạt lụa tơ tằm, khăn túi áo và thắt lưng da thủ công.',
        image_url: IMAGES.lookbookMono,
        sort_order: 5,
        status: 'active',
      },
    ]);

    // Bước 3.2: Tạo 3 danh mục con, trỏ `parent_id` về `_id` của danh mục cha (Áo Sơ Mi và Quần Âu)
    const [catOxford, catPoplin, catPleated] = await Category.insertMany([
      {
        parent_id: catShirt._id,
        name: 'Sơ Mi Oxford',
        slug: 'so-mi-oxford',
        description: 'Vải dệt Oxford 100% cotton thoáng khí, bền phom.',
        image_url: IMAGES.shirtOxford,
        sort_order: 6,
        status: 'active',
      },
      {
        parent_id: catShirt._id,
        name: 'Sơ Mi Poplin Công Sở',
        slug: 'so-mi-poplin',
        description: 'Sợi cotton Ai Cập chống nhăn chuẩn công sở cao cấp.',
        image_url: IMAGES.shirtPoplin,
        sort_order: 7,
        status: 'active',
      },
      {
        parent_id: catTrouser._id,
        name: 'Quần Tây Xếp Ly',
        slug: 'quan-tay-xep-ly',
        description: 'Quần tây xếp ly chuẩn phong cách Sartorial Ý.',
        image_url: IMAGES.trousersGrey,
        sort_order: 8,
        status: 'active',
      },
    ]);

    // === PHẦN 4: 12 SẢN PHẨM & 40 BIẾN THỂ SKU (PRODUCTS & PRODUCT_VARIANTS) ===
    // Cấu trúc `productSeedDefs`: mỗi phần tử là 1 sản phẩm cha kèm mảng `variants` (các biến thể màu/size/SKU).
    // MẸO SỬA NHANH KHI THẦY/CÔ YÊU CẦU TEST TRỰC TIẾP:
    //   - Đổi giá sản phẩm: sửa `base_price` (giá gốc), `sale_price` (giá khuyến mãi, để `null` nếu không giảm) và `price` trong từng dòng `variants`.
    //   - Test cảnh báo tồn kho thấp (<= 5) trên Dashboard Admin: sửa `stock` xuống số <= 5 (ví dụ `SM-OXF-NVY-L` đang có stock: 3).
    //   - Test nút "Hết hàng" ngoài trang chi tiết sản phẩm: sửa `stock: 0` (ví dụ `SM-OXF-BLK-M` đang có stock: 0).
    //   - Thêm màu/size mới: copy 1 dòng trong mảng `variants`, đổi mã `sku` (phải là duy nhất), `size`, `color`, `color_hex`.
    const productSeedDefs = [
      {
        category_id: catOxford._id,
        name: 'Áo Sơ Mi Nam Oxford Dài Tay Form Slimfit',
        slug: 'ao-so-mi-nam-oxford-dai-tay-slimfit',
        base_price: 500000,
        sale_price: 420000,
        thumbnail: IMAGES.shirtOxford,
        gallery: [IMAGES.shirtOxford, IMAGES.shirtPoplin],
        material: '100% Cotton Oxford Ai Cập chống nhăn',
        description: 'Thiết kế cổ button-down chỉn chu, thấm hút mồ hôi vượt trội, phù hợp công sở và smart casual.',
        sold_count: 142,
        variants: [
          { sku: 'SM-OXF-WHT-M', size: 'M', color: 'Trắng', color_hex: '#FFFFFF', variant_image: IMAGES.shirtPoplin, price: 420000, stock: 12 },
          { sku: 'SM-OXF-WHT-L', size: 'L', color: 'Trắng', color_hex: '#FFFFFF', variant_image: IMAGES.shirtPoplin, price: 420000, stock: 18 },
          { sku: 'SM-OXF-WHT-XL', size: 'XL', color: 'Trắng', color_hex: '#FFFFFF', variant_image: IMAGES.shirtPoplin, price: 420000, stock: 10 },
          { sku: 'SM-OXF-NVY-L', size: 'L', color: 'Xanh Navy', color_hex: '#1E293B', variant_image: IMAGES.shirtOxford, price: 420000, stock: 3 },
          { sku: 'SM-OXF-BLK-M', size: 'M', color: 'Đen', color_hex: '#121316', variant_image: IMAGES.shirtStripe, price: 420000, stock: 0 },
        ],
      },
      {
        category_id: catPoplin._id,
        name: 'Áo Sơ Mi Trắng Premium Poplin Non-Iron',
        slug: 'ao-so-mi-trang-premium-poplin-non-iron',
        base_price: 950000,
        sale_price: 790000,
        thumbnail: IMAGES.shirtPoplin,
        gallery: [IMAGES.shirtPoplin, IMAGES.shirtOxford],
        material: 'Cotton Poplin 2-ply 120s không nhăn',
        description: 'Bề mặt vải mịn màng, cúc ngọc trai tự nhiên, đứng phom suốt 12 giờ làm việc.',
        sold_count: 98,
        variants: [
          { sku: 'SM-POP-WHT-S', size: 'S', color: 'Trắng', color_hex: '#FFFFFF', price: 790000, stock: 8 },
          { sku: 'SM-POP-WHT-M', size: 'M', color: 'Trắng', color_hex: '#FFFFFF', price: 790000, stock: 15 },
          { sku: 'SM-POP-WHT-L', size: 'L', color: 'Trắng', color_hex: '#FFFFFF', price: 790000, stock: 14 },
          { sku: 'SM-POP-WHT-XL', size: 'XL', color: 'Trắng', color_hex: '#FFFFFF', price: 790000, stock: 9 },
        ],
      },
      {
        category_id: catShirt._id,
        name: 'Áo Sơ Mi Kẻ Sọc Bengal Sartorial',
        slug: 'ao-so-mi-ke-soc-bengal-sartorial',
        base_price: 680000,
        sale_price: 590000,
        thumbnail: IMAGES.shirtStripe,
        gallery: [IMAGES.shirtStripe],
        material: 'Cotton Ý mật độ sợi cao',
        description: 'Họa tiết kẻ sọc cổ điển thanh lịch, dễ phối cùng quần âu xếp ly hoặc blazer.',
        sold_count: 36,
        variants: [
          { sku: 'SM-BGL-NVY-M', size: 'M', color: 'Xanh Navy', color_hex: '#1E293B', variant_image: IMAGES.shirtStripe, price: 590000, stock: 11 },
          { sku: 'SM-BGL-NVY-L', size: 'L', color: 'Xanh Navy', color_hex: '#1E293B', variant_image: IMAGES.shirtStripe, price: 590000, stock: 7 },
          { sku: 'SM-BGL-WHT-M', size: 'M', color: 'Trắng', color_hex: '#FFFFFF', variant_image: IMAGES.shirtPoplin, price: 590000, stock: 10 },
        ],
      },
      {
        category_id: catPolo._id,
        name: 'Áo Polo Nam Pique Cotton Cao Cấp',
        slug: 'ao-polo-nam-pique-cotton-cao-cap',
        base_price: 450000,
        sale_price: 380000,
        thumbnail: IMAGES.poloBlack,
        gallery: [IMAGES.poloBlack, IMAGES.poloBrown],
        material: 'Sợi dệt Pique Cotton Pima',
        description: 'Bo cổ dệt phẳng không bai dão, đường may tinh giản tôn bờ vai nam tính.',
        sold_count: 85,
        variants: [
          { sku: 'PL-PIQ-BLK-M', size: 'M', color: 'Đen', color_hex: '#121316', price: 380000, stock: 16 },
          { sku: 'PL-PIQ-BLK-L', size: 'L', color: 'Đen', color_hex: '#121316', price: 380000, stock: 15 },
          { sku: 'PL-PIQ-NVY-XL', size: 'XL', color: 'Xanh Navy', color_hex: '#1E293B', price: 380000, stock: 4 },
        ],
      },
      {
        category_id: catPolo._id,
        name: 'Áo Polo Dệt Kim Merinos & Sợi Tre',
        slug: 'ao-polo-det-kim-merinos-soi-tre',
        base_price: 680000,
        sale_price: 590000,
        thumbnail: IMAGES.poloBrown,
        gallery: [IMAGES.poloBrown, IMAGES.poloMocha],
        material: 'Cotton Pima & Sợi tre Bamboo thoáng khí',
        description: 'Cấu trúc dệt kim cổ điển mang phong vị quý ông Ý thập niên 60.',
        sold_count: 44,
        variants: [
          { sku: 'PL-KNT-BEI-M', size: 'M', color: 'Be', color_hex: '#D6C7B2', variant_image: IMAGES.poloBrown, price: 590000, stock: 9 },
          { sku: 'PL-KNT-BEI-L', size: 'L', color: 'Be', color_hex: '#D6C7B2', variant_image: IMAGES.poloBrown, price: 590000, stock: 12 },
          { sku: 'PL-KNT-BLK-M', size: 'M', color: 'Đen', color_hex: '#121316', variant_image: IMAGES.poloBlack, price: 590000, stock: 8 },
        ],
      },
      {
        category_id: catPolo._id,
        name: 'Áo Polo Dệt Kim Mocha Retro Collar',
        slug: 'ao-polo-det-kim-mocha-retro',
        base_price: 620000,
        sale_price: null,
        thumbnail: IMAGES.poloMocha,
        gallery: [IMAGES.poloMocha],
        material: 'Cotton dệt kim Jacquard 240GSM',
        description: 'Cổ áo mở nhẹ thanh lịch, phù hợp mặc trong blazer hoặc dạo phố cuối tuần.',
        sold_count: 27,
        variants: [
          { sku: 'PL-MOC-BEI-S', size: 'S', color: 'Be', color_hex: '#B89B7A', price: 620000, stock: 10 },
          { sku: 'PL-MOC-BEI-M', size: 'M', color: 'Be', color_hex: '#B89B7A', price: 620000, stock: 14 },
          { sku: 'PL-MOC-BEI-L', size: 'L', color: 'Be', color_hex: '#B89B7A', price: 620000, stock: 11 },
        ],
      },
      {
        category_id: catPleated._id,
        name: 'Quần Âu Nam Pleated Slimfit Đen Tuyền',
        slug: 'quan-au-nam-pleated-slimfit-den-tuyen',
        base_price: 580000,
        sale_price: 480000,
        thumbnail: IMAGES.trousersDark,
        gallery: [IMAGES.trousersDark, IMAGES.trousersGrey],
        material: 'Wool Blend 280GSM co giãn nhẹ',
        description: 'Cạp tăng đơ ẩn thông minh, xếp ly đôi chuẩn mực giúp tôn chiều cao và thoải mái di chuyển.',
        sold_count: 76,
        variants: [
          { sku: 'QA-SLM-BLK-29', size: '29', color: 'Đen', color_hex: '#121316', variant_image: IMAGES.trousersDark, price: 480000, stock: 9 },
          { sku: 'QA-SLM-BLK-30', size: '30', color: 'Đen', color_hex: '#121316', variant_image: IMAGES.trousersDark, price: 480000, stock: 14 },
          { sku: 'QA-SLM-BLK-31', size: '31', color: 'Đen', color_hex: '#121316', variant_image: IMAGES.trousersDark, price: 480000, stock: 12 },
          { sku: 'QA-SLM-GRY-32', size: '32', color: 'Xám', color_hex: '#4B5563', variant_image: IMAGES.trousersGrey, price: 480000, stock: 11 },
        ],
      },
      {
        category_id: catPleated._id,
        name: 'Quần Tây Len Xếp Ly Kép Gurkha Xám',
        slug: 'quan-tay-len-xep-ly-kep-gurkha',
        base_price: 890000,
        sale_price: 850000,
        thumbnail: IMAGES.trousersGrey,
        gallery: [IMAGES.trousersGrey, IMAGES.trousersDark],
        material: 'Len Merino Ý pha thoáng khí',
        description: 'Thiết kế cạp cao bản rộng khóa kim loại Gurkha đặc trưng của dòng Sartorial cổ điển.',
        sold_count: 31,
        variants: [
          { sku: 'QA-GRK-GRY-29', size: '29', color: 'Xám', color_hex: '#6B7280', price: 850000, stock: 6 },
          { sku: 'QA-GRK-GRY-30', size: '30', color: 'Xám', color_hex: '#6B7280', price: 850000, stock: 10 },
          { sku: 'QA-GRK-GRY-31', size: '31', color: 'Xám', color_hex: '#6B7280', price: 850000, stock: 8 },
        ],
      },
      {
        category_id: catTrouser._id,
        name: 'Quần Kaki Chinos Cotton Ai Cập Màu Be',
        slug: 'quan-kaki-chinos-cotton-ai-cap',
        base_price: 520000,
        sale_price: null,
        thumbnail: IMAGES.chinoBeige,
        gallery: [IMAGES.chinoBeige],
        material: '98% Cotton Ai Cập, 2% Elastane',
        description: 'Phom ống đứng gọn gàng, mềm mịn, dễ kết hợp cùng sơ mi Oxford hoặc áo Polo.',
        sold_count: 54,
        variants: [
          { sku: 'QK-CHN-BEI-29', size: '29', color: 'Be', color_hex: '#D6C7B2', price: 520000, stock: 12 },
          { sku: 'QK-CHN-BEI-30', size: '30', color: 'Be', color_hex: '#D6C7B2', price: 520000, stock: 15 },
          { sku: 'QK-CHN-BEI-31', size: '31', color: 'Be', color_hex: '#D6C7B2', price: 520000, stock: 13 },
          { sku: 'QK-CHN-BEI-32', size: '32', color: 'Be', color_hex: '#D6C7B2', price: 520000, stock: 9 },
        ],
      },
      {
        category_id: catBlazer._id,
        name: 'Blazer Deconstructed Navy Wool-Cashmere',
        slug: 'blazer-deconstructed-navy-wool-cashmere',
        base_price: 3200000,
        sale_price: 2850000,
        thumbnail: IMAGES.blazerNavy,
        gallery: [IMAGES.blazerNavy, IMAGES.blazerPlaid],
        material: 'Len dệt 280g Ý & Cashmere, lót lụa nửa lưng',
        description: 'Cấu trúc vai mềm không đệm mút nặng nề, tôn dáng tự nhiên theo từng chuyển động.',
        sold_count: 25,
        variants: [
          { sku: 'BLZ-NVY-M', size: 'M', color: 'Xanh Navy', color_hex: '#1E293B', price: 2850000, stock: 7 },
          { sku: 'BLZ-NVY-L', size: 'L', color: 'Xanh Navy', color_hex: '#1E293B', price: 2850000, stock: 6 },
          { sku: 'BLZ-NVY-XL', size: 'XL', color: 'Xanh Navy', color_hex: '#1E293B', price: 2850000, stock: 2 },
        ],
      },
      {
        category_id: catBlazer._id,
        name: 'Áo Khoác Blazer Glen Plaid & Bomber Suede',
        slug: 'ao-khoac-bomber-suede-navy',
        base_price: 1450000,
        sale_price: 1290000,
        thumbnail: IMAGES.bomberNavy,
        gallery: [IMAGES.bomberNavy, IMAGES.blazerPlaid],
        material: 'Da lộn Microfiber cao cấp lót lụa',
        description: 'Áo khoác nam phong cách tinh giản sang trọng, chống gió nhẹ cho tiết trời thu đông.',
        sold_count: 48,
        variants: [
          { sku: 'AK-BMB-NVY-M', size: 'M', color: 'Xanh Navy', color_hex: '#1E293B', variant_image: IMAGES.bomberNavy, price: 1290000, stock: 9 },
          { sku: 'AK-BMB-NVY-L', size: 'L', color: 'Xanh Navy', color_hex: '#1E293B', variant_image: IMAGES.bomberNavy, price: 1290000, stock: 5 },
          { sku: 'AK-BMB-GRY-L', size: 'L', color: 'Xám', color_hex: '#4B5563', variant_image: IMAGES.blazerPlaid, price: 1290000, stock: 8 },
        ],
      },
      {
        category_id: catAccessory._id,
        name: 'Cà Vạt Lụa Dệt Jacquard Vintage Gold Dot',
        slug: 'ca-vat-lua-det-jacquard-gold-dot',
        base_price: 390000,
        sale_price: 350000,
        thumbnail: IMAGES.lookbookMono,
        gallery: [IMAGES.lookbookMono],
        material: '100% Lụa tơ tằm Mulberry dệt thủ công 7-fold',
        description: 'Phụ kiện hoàn thiện bản phối công sở và dạ tiệc chuẩn mực của quý ông NMEN.',
        sold_count: 62,
        variants: [
          { sku: 'PK-CVT-BLK-STD', size: 'M', color: 'Đen', color_hex: '#121316', price: 350000, stock: 20 },
          { sku: 'PK-CVT-NVY-STD', size: 'L', color: 'Xanh Navy', color_hex: '#1E293B', price: 350000, stock: 14 },
        ],
      },
    ];

    // Lưu lại danh sách sản phẩm đã tạo và bảng tra cứu nhanh biến thể theo mã SKU (`variantsBySku[sku]`)
    // để Phần 6 (Tạo Đơn hàng) chỉ cần ghi mã SKU là tự lấy được product_id, variant_id và đơn giá
    const createdProducts = [];
    const variantsBySku = {};

    for (const def of productSeedDefs) {
      // Tách mảng `variants` ra riêng; phần còn lại (`productData`) dùng để lưu vào bảng Product
      const { variants, ...productData } = def;
      const prod = await Product.create(productData);
      createdProducts.push(prod);

      // Tạo từng biến thể SKU trong bảng ProductVariant và gắn `product_id: prod._id`
      for (const v of variants) {
        const createdV = await ProductVariant.create({
          product_id: prod._id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          color_hex: v.color_hex,
          variant_image: v.variant_image || prod.thumbnail,
          price: v.price,
          stock: v.stock,
          status: 'active',
        });
        variantsBySku[v.sku] = { variant: createdV, product: prod };
      }
    }

    // === PHẦN 5: 4 MÃ GIẢM GIÁ (VOUCHERS) ===
    // Gồm đủ các trường hợp để test ở trang Giỏ hàng & Thanh toán:
    //   - NMEN15:    Giảm theo phần trăm (15%, tối đa 70k, đơn từ 350k)
    //   - NMEN50K:   Giảm số tiền cố định (50k, đơn từ 500k)
    //   - LUXURY200: Giảm số tiền cố định lớn (200k, đơn từ 1.8tr)
    //   - EXPIRED10: Mã đã hết hạn (status: 'expired') -> dùng test báo lỗi mã hết hạn
    const [voucher15, voucher50k, voucher200k] = await Voucher.insertMany([
      {
        code: 'NMEN15',
        description: 'Giảm 15% tối đa 70.000đ cho đơn hàng từ 350.000đ',
        discount_type: 'percent',
        discount_value: 15,
        max_discount: 70000,
        min_order_value: 350000,
        usage_limit: 200,
        used_count: 45,
        start_date: new Date('2026-10-01T00:00:00Z'),
        end_date: new Date('2027-06-30T23:59:59Z'),
        status: 'active',
      },
      {
        code: 'NMEN50K',
        description: 'Giảm thẳng 50.000đ trực tiếp vào đơn hàng từ 500.000đ',
        discount_type: 'fixed',
        discount_value: 50000,
        max_discount: 0,
        min_order_value: 500000,
        usage_limit: 100,
        used_count: 18,
        start_date: new Date('2026-10-01T00:00:00Z'),
        end_date: new Date('2027-06-30T23:59:59Z'),
        status: 'active',
      },
      {
        code: 'LUXURY200',
        description: 'Tặng voucher 200.000đ cho hóa đơn Suit & Blazer từ 1.800.000đ',
        discount_type: 'fixed',
        discount_value: 200000,
        max_discount: 0,
        min_order_value: 1800000,
        usage_limit: 50,
        used_count: 7,
        start_date: new Date('2026-10-01T00:00:00Z'),
        end_date: new Date('2027-06-30T23:59:59Z'),
        status: 'active',
      },
      {
        code: 'EXPIRED10',
        description: 'Ưu đãi mùa Hè 2026 đã hết hạn',
        discount_type: 'percent',
        discount_value: 10,
        max_discount: 50000,
        min_order_value: 200000,
        usage_limit: 50,
        used_count: 12,
        start_date: new Date('2026-01-01T00:00:00Z'),
        end_date: new Date('2026-09-30T23:59:59Z'),
        status: 'expired',
      },
    ]);

    // === PHẦN 6: 10 ĐƠN HÀNG, CHI TIẾT ĐƠN (ORDER_DETAIL), THANH TOÁN (PAYMENT COD/BANK_QR) & THÔNG BÁO (NOTIFICATION) ===
    // Tạo 10 đơn hàng rải đều các tháng trong năm 2026 để biểu đồ cột Doanh thu 12 tháng trên Admin Dashboard có dữ liệu đẹp.
    // Gồm đầy đủ 5 trạng thái đơn hàng: completed (6 đơn), shipping (1), confirmed (1), pending (1), cancelled (1)
    // và 2 phương thức thanh toán: COD (thanh toán khi nhận hàng) & BANK_QR (chuyển khoản QR).
    const orderSeedDefs = [
      {
        order_code: 'ORD-20260215-01',
        user: khachHang1,
        voucher: null,
        status: 'completed',
        method: 'COD',
        payStatus: 'paid',
        created_at: new Date('2026-02-15T09:30:00Z'),
        items: [{ sku: 'SM-POP-WHT-M', qty: 2 }],
      },
      {
        order_code: 'ORD-20260410-01',
        user: khachHang2,
        voucher: voucher50k,
        status: 'completed',
        method: 'BANK_QR',
        payStatus: 'paid',
        created_at: new Date('2026-04-10T14:20:00Z'),
        items: [{ sku: 'BLZ-NVY-M', qty: 1 }],
      },
      {
        order_code: 'ORD-20260622-01',
        user: khachHang3,
        voucher: null,
        status: 'completed',
        method: 'COD',
        payStatus: 'paid',
        created_at: new Date('2026-06-22T11:15:00Z'),
        items: [
          { sku: 'PL-PIQ-BLK-L', qty: 2 },
          { sku: 'QK-CHN-BEI-30', qty: 1 },
        ],
      },
      {
        order_code: 'ORD-20260818-01',
        user: khachHang1,
        voucher: voucher200k,
        status: 'completed',
        method: 'BANK_QR',
        payStatus: 'paid',
        created_at: new Date('2026-08-18T16:45:00Z'),
        items: [
          { sku: 'BLZ-NVY-L', qty: 1 },
          { sku: 'SM-OXF-WHT-L', qty: 1 },
        ],
      },
      {
        order_code: 'ORD-20261012-01',
        user: khachHang2,
        voucher: voucher15,
        status: 'completed',
        method: 'COD',
        payStatus: 'paid',
        created_at: new Date('2026-10-12T10:10:00Z'),
        items: [
          { sku: 'QA-SLM-BLK-31', qty: 1 },
          { sku: 'SM-OXF-WHT-M', qty: 1 },
        ],
      },
      {
        order_code: 'ORD-20261105-01',
        user: khachHang1,
        voucher: voucher50k,
        status: 'completed',
        method: 'BANK_QR',
        payStatus: 'paid',
        created_at: new Date('2026-11-05T08:50:00Z'),
        items: [
          { sku: 'AK-BMB-NVY-M', qty: 1 },
          { sku: 'PK-CVT-BLK-STD', qty: 1 },
        ],
      },
      {
        order_code: 'ORD-20261116-04',
        user: khachHang3,
        voucher: null,
        status: 'shipping',
        method: 'COD',
        payStatus: 'unpaid',
        created_at: new Date('2026-11-16T11:05:00Z'),
        items: [{ sku: 'QA-GRK-GRY-30', qty: 1 }],
      },
      {
        order_code: 'ORD-20261117-09',
        user: khachHang2,
        voucher: null,
        status: 'confirmed',
        method: 'BANK_QR',
        payStatus: 'paid',
        created_at: new Date('2026-11-17T15:20:00Z'),
        items: [{ sku: 'PL-KNT-BEI-L', qty: 2 }],
      },
      {
        order_code: 'ORD-20261118-01',
        user: khachHang2,
        voucher: voucher50k,
        status: 'pending',
        method: 'COD',
        payStatus: 'unpaid',
        created_at: new Date('2026-11-18T09:42:00Z'),
        items: [
          { sku: 'SM-OXF-WHT-L', qty: 1 },
          { sku: 'QA-SLM-BLK-31', qty: 1 },
        ],
      },
      {
        order_code: 'ORD-20261119-02',
        user: khachHang1,
        voucher: null,
        status: 'cancelled',
        cancel_reason: 'Khách hàng muốn đổi sang màu Xanh Navy',
        method: 'COD',
        payStatus: 'failed',
        created_at: new Date('2026-11-19T13:10:00Z'),
        items: [{ sku: 'SM-BGL-WHT-M', qty: 1 }],
      },
    ];

    const createdOrders = [];

    // Duyệt qua từng định nghĩa đơn hàng để tự động tính tiền hàng, giảm giá voucher, phí ship rồi lưu vào 4 bảng liên quan
    for (const oDef of orderSeedDefs) {
      // Bước 6.1: Tính tạm tính (`sub_total`) dựa trên giá thật của từng SKU trong `variantsBySku`
      let sub_total = 0;
      const lineItems = [];

      for (const item of oDef.items) {
        const entry = variantsBySku[item.sku];
        const unit_price = entry.variant.price;
        const total_price = unit_price * item.qty;
        sub_total += total_price;
        lineItems.push({ entry, qty: item.qty, unit_price, total_price });
      }

      // Bước 6.2: Tính số tiền được giảm nếu đơn có áp dụng voucher (theo % có trần max_discount hoặc giảm cố định)
      let discount_amount = 0;
      if (oDef.voucher) {
        if (oDef.voucher.discount_type === 'percent') {
          discount_amount = Math.round((sub_total * oDef.voucher.discount_value) / 100);
          if (oDef.voucher.max_discount > 0) {
            discount_amount = Math.min(discount_amount, oDef.voucher.max_discount);
          }
        } else {
          discount_amount = Math.min(oDef.voucher.discount_value, sub_total);
        }
      }

      // Bước 6.3: Miễn phí vận chuyển cho đơn từ 500.000đ, ngược lại phí ship 35.000đ; tổng cuối không âm
      const shipping_fee = sub_total >= 500000 ? 0 : 35000;
      const final_amount = Math.max(0, sub_total + shipping_fee - discount_amount);

      // Bước 6.4: Lưu bản ghi đơn hàng chính vào bảng Order
      const order = await Order.create({
        order_code: oDef.order_code,
        user_id: oDef.user._id,
        voucher_id: oDef.voucher ? oDef.voucher._id : null,
        receiver_name: oDef.user.full_name,
        receiver_phone: oDef.user.phone,
        shipping_address: oDef.user.address,
        note: 'Giao giờ hành chính, gọi trước 15 phút',
        sub_total,
        shipping_fee,
        discount_amount,
        final_amount,
        order_status: oDef.status,
        cancel_reason: oDef.cancel_reason || '',
        created_at: oDef.created_at,
      });

      createdOrders.push(order);

      // Bước 6.5: Lưu từng dòng sản phẩm vào bảng OrderDetail (kèm snapshot tên & SKU để sau này đổi giá không làm sai hóa đơn cũ)
      for (const li of lineItems) {
        await OrderDetail.create({
          order_id: order._id,
          product_id: li.entry.product._id,
          variant_id: li.entry.variant._id,
          product_name: li.entry.product.name,
          sku_snapshot: `${li.entry.variant.sku} | ${li.entry.variant.color} | Size ${li.entry.variant.size}`,
          quantity: li.qty,
          unit_price: li.unit_price,
          total_price: li.total_price,
        });
      }

      // Bước 6.6: Lưu giao dịch thanh toán tương ứng vào bảng Payment (COD hoặc BANK_QR kèm nội dung chuyển khoản)
      await Payment.create({
        order_id: order._id,
        payment_method: oDef.method,
        amount: final_amount,
        transaction_code:
          oDef.method === 'BANK_QR' ? `NMEN ${oDef.order_code.replace(/-/g, '')}` : '',
        status: oDef.payStatus,
        paid_at: oDef.payStatus === 'paid' ? oDef.created_at : null,
        created_at: oDef.created_at,
      });

      // Bước 6.7: Tạo thông báo (Notification) gửi tới tài khoản khách hàng tương ứng với trạng thái đơn
      const statusLabels = {
        pending: 'Chờ xác nhận',
        confirmed: 'Đã xác nhận',
        shipping: 'Đang giao hàng',
        completed: 'Hoàn thành',
        cancelled: 'Đã hủy',
      };

      await Notification.create({
        user_id: oDef.user._id,
        order_id: order._id,
        title: `Đơn hàng #${oDef.order_code}`,
        message: `Đơn hàng #${oDef.order_code} hiện đang ở trạng thái: ${statusLabels[oDef.status] || oDef.status}.`,
        is_read: oDef.status === 'completed',
        created_at: oDef.created_at,
      });
    }

    // === PHẦN 8 (BƯỚC ĐỒNG BỘ SỐ LIỆU): TÍNH LẠI sold_count CỦA PRODUCT & used_count CỦA VOUCHER ===
    // Tại sao phải chạy bước này? Vì ở Phần 4 & Phần 5 ta mới gán tạm số liệu ban đầu.
    // Đoạn code này cộng dồn số lượng từ các đơn đã 'completed' để `sold_count` khớp 100% với đơn hàng thật trong DB,
    // và đếm lại số đơn không bị hủy có dùng mã giảm giá để cập nhật `used_count` của từng Voucher.
    const completedOrderIds = createdOrders
      .filter((o) => o.order_status === 'completed')
      .map((o) => o._id);
    const completedDetails = await OrderDetail.find({ order_id: { $in: completedOrderIds } }).lean();
    const soldCountMap = {};
    for (const d of completedDetails) {
      const pid = String(d.product_id);
      soldCountMap[pid] = (soldCountMap[pid] || 0) + (d.quantity || 0);
    }
    // Reset toàn bộ sold_count về 0 trước, sau đó cập nhật đúng tổng số lượng đã bán cho từng sản phẩm
    await Product.updateMany({}, { $set: { sold_count: 0 } });
    for (const [pid, qty] of Object.entries(soldCountMap)) {
      await Product.updateOne({ _id: pid }, { $set: { sold_count: qty } });
    }

    // Đếm lại số lần sử dụng thực tế của mỗi Voucher (chỉ tính các đơn chưa bị hủy)
    const voucherUsedMap = {};
    for (const o of createdOrders) {
      if (o.voucher_id && o.order_status !== 'cancelled') {
        const vid = String(o.voucher_id);
        voucherUsedMap[vid] = (voucherUsedMap[vid] || 0) + 1;
      }
    }
    await Voucher.updateMany({}, { $set: { used_count: 0 } });
    for (const [vid, count] of Object.entries(voucherUsedMap)) {
      await Voucher.updateOne({ _id: vid }, { $set: { used_count: count } });
    }

    // === PHẦN 7: ĐÁNH GIÁ (REVIEW), YÊU THÍCH (WISHLIST), BANNER, BÀI VIẾT (POST) & LIÊN HỆ (CONTACT) ===
    // 7.1. Reviews: Chỉ gắn với các đơn hàng đã hoàn thành (`createdOrders[0..4]` đều có status 'completed')
    // Có 1 review đặt `status: 'hidden'` để minh họa chức năng Admin ẩn/hiện đánh giá
    await Review.insertMany([
      {
        product_id: variantsBySku['SM-POP-WHT-M'].product._id,
        user_id: khachHang1._id,
        order_id: createdOrders[0]._id,
        rating: 5,
        comment: 'Vải Poplin Ai Cập cực kỳ mịn và ít nhăn, đường may cổ áo chuẩn Sartorial.',
        status: 'visible',
      },
      {
        product_id: variantsBySku['BLZ-NVY-M'].product._id,
        user_id: khachHang2._id,
        order_id: createdOrders[1]._id,
        rating: 5,
        comment: 'Áo blazer không đệm vai mặc rất nhẹ và thoáng, lên dáng rất sang trọng.',
        status: 'visible',
      },
      {
        product_id: variantsBySku['PL-PIQ-BLK-L'].product._id,
        user_id: khachHang3._id,
        order_id: createdOrders[2]._id,
        rating: 4,
        comment: 'Chất cotton Pique đanh mịn, giao hàng nhanh đúng hẹn.',
        status: 'visible',
      },
      {
        product_id: variantsBySku['SM-OXF-WHT-L'].product._id,
        user_id: khachHang1._id,
        order_id: createdOrders[3]._id,
        rating: 5,
        comment: 'Form slimfit vừa vặn, rất ưng ý và sẽ tiếp tục ủng hộ NMEN.',
        status: 'visible',
      },
      {
        product_id: variantsBySku['QA-SLM-BLK-31'].product._id,
        user_id: khachHang2._id,
        order_id: createdOrders[4]._id,
        rating: 5,
        comment: 'Quần xếp ly đứng dáng, cạp tăng đơ tiện lợi.',
        status: 'hidden',
      },
    ]);

    // 7.2. Wishlist: Danh sách sản phẩm yêu thích của 2 tài khoản khách hàng mẫu
    await Wishlist.insertMany([
      { user_id: khachHang1._id, product_id: createdProducts[0]._id },
      { user_id: khachHang1._id, product_id: createdProducts[9]._id },
      { user_id: khachHang2._id, product_id: createdProducts[1]._id },
      { user_id: khachHang2._id, product_id: createdProducts[6]._id },
    ]);

    // 7.3. Banners: 2 banner cho slide Trang chủ (position: 'home_main') và 2 ảnh cho trang Lookbook (position: 'lookbook')
    await Banner.insertMany([
      {
        title: 'BST Thu Đông 2026 – Đẳng Cấp Phái Mạnh',
        image_url: IMAGES.heroMain,
        link_url: '/products',
        position: 'home_main',
        sort_order: 1,
        status: 'active',
      },
      {
        title: 'Ưu Đãi May Đo Sartorial – Giảm 15% Đơn Đầu Tiên',
        image_url: IMAGES.atelierTailor,
        link_url: '/products?category=ao-so-mi',
        position: 'home_main',
        sort_order: 2,
        status: 'active',
      },
      {
        title: 'Look 01: Phong Thái Quý Tộc Milan',
        image_url: IMAGES.lookbookStreet,
        link_url: '/lookbook',
        position: 'lookbook',
        sort_order: 1,
        status: 'active',
      },
      {
        title: 'Look 02: Monochrome Executive Sartorial',
        image_url: IMAGES.lookbookMono,
        link_url: '/lookbook',
        position: 'lookbook',
        sort_order: 2,
        status: 'active',
      },
    ]);

    // 7.4. Posts: 4 bài viết Blog/Tạp chí thời trang do Admin đăng tải (hiển thị ở trang /blog)
    await Post.insertMany([
      {
        author_id: adminUser._id,
        title: 'Hướng dẫn cách chọn size áo sơ mi và quần âu nam chuẩn phom dáng người Việt',
        slug: 'huong-dan-chon-size-ao-so-mi-va-quan-au-nam',
        thumbnail: IMAGES.atelierTailor,
        summary:
          'Phân tích tỉ lệ vai, vòng ngực, chiều dài tay áo và gấu quần âu giúp tôn vinh dáng vóc thanh lịch, gọn gàng và chuẩn mực.',
        content:
          'Để chọn được chiếc áo sơ mi vừa vặn nhất, quý ông nên đo vòng cổ (chừa 1 ngón tay thoải mái), độ rộng vai vừa khớp xương vai và chiều dài tay chạm phần gốc ngón cái. Đối với quần âu xếp ly NMEN, hệ thống tăng đơ cạp giúp linh hoạt ±2cm vòng eo.',
        view_count: 1420,
        status: 'published',
      },
      {
        author_id: adminUser._id,
        title: '5 cách phối Áo Polo nam lịch lãm từ văn phòng công sở đến dạo phố cuối tuần',
        slug: '5-cach-phoi-ao-polo-nam-lich-lam',
        thumbnail: IMAGES.poloBrown,
        summary:
          'Nghệ thuật ứng biến linh hoạt cùng áo polo dệt kim pique: phối cùng quần tây xếp ly, áo blazer deconstructed hay quần chino.',
        content:
          'Áo Polo cổ điển là món đồ không thể thiếu trong tủ đồ Smart Casual. Khi kết hợp Polo dệt kim màu Be hoặc Đen cùng Quần Âu xếp ly và Blazer không đệm vai, tổng thể vừa lịch sự tại cuộc họp vừa thoải mái cho buổi hẹn tối.',
        view_count: 980,
        status: 'published',
      },
      {
        author_id: adminUser._id,
        title: 'Bí quyết giặt và bảo quản áo sơ mi Cotton Oxford luôn phẳng phiu như mới',
        slug: 'bi-quyet-giat-va-bao-quan-ao-so-mi-cotton-oxford',
        thumbnail: IMAGES.shirtOxford,
        summary:
          'Quy trình chăm sóc sợi cotton dệt oxford tự nhiên: nhiệt độ nước lý tưởng, cách là ủi giữ nếp cổ áo button-down và bí quyết treo áo.',
        content:
          'Giặt áo sơ mi ở chế độ nhẹ nhàng dưới 30°C, không dùng chất tẩy chứa clo, phơi trên móc gỗ bản rộng nơi thoáng mát tránh nắng gắt và ủi hơi nước ở nhiệt độ trung bình khi vải còn hơi ẩm.',
        view_count: 2150,
        status: 'published',
      },
      {
        author_id: adminUser._id,
        title: 'Nghệ thuật may đo Deconstructed – Sự tự do trong từng đường cắt Ý',
        slug: 'nghe-thuat-may-do-deconstructed-chuan-y',
        thumbnail: IMAGES.lookbookStreet,
        summary:
          'Khám phá lý do áo Blazer bỏ đệm vai truyền thống lại trở thành biểu tượng của quý ông hiện đại.',
        content:
          'Kỹ thuật may Deconstructed loại bỏ phần lót cứng và đệm vai dày, thay vào đó sử dụng lớp dựng canvas mỏng nhẹ ôm theo đường vai tự nhiên của người mặc, cực kỳ thích hợp với khí hậu nhiệt đới Việt Nam.',
        view_count: 640,
        status: 'published',
      },
    ]);

    // 7.5. Contacts: 3 tin nhắn liên hệ mẫu với đủ 3 trạng thái: 'new' (mới), 'replied' (đã trả lời), 'closed' (đã đóng)
    await Contact.insertMany([
      {
        user_id: khachHang2._id,
        full_name: 'Nguyễn Tuấn Anh',
        email: 'tuananh@gmail.com',
        phone: '0918223344',
        subject: 'Tư vấn chọn size Blazer dạ tiệc',
        message: 'Cao 1m78 nặng 72kg nên chọn size L hay XL cho mẫu Blazer Deconstructed Navy?',
        admin_reply: '',
        status: 'new',
      },
      {
        user_id: khachHang1._id,
        full_name: 'Hoàng Đức Nam',
        email: 'hoangnam@email.com',
        phone: '0933556677',
        subject: 'Hỗ trợ đổi size áo sơ mi Oxford',
        message: 'Mình muốn đổi áo sơ mi từ size M sang size L tại cửa hàng Tràng Tiền.',
        admin_reply: 'Đã liên hệ tư vấn đổi size trực tiếp tại Boutique Tràng Tiền lúc 10:15.',
        status: 'replied',
      },
      {
        user_id: null,
        full_name: 'Phạm Minh Tuấn',
        email: 'tuan.pham@outlook.com',
        phone: '0904556688',
        subject: 'Hợp tác đặt đồng phục công ty',
        message: 'Công ty muốn đặt 30 áo sơ mi Poplin trắng thêu logo tinh tế ở cổ tay.',
        admin_reply: 'Đã gửi báo giá và bảng size qua email khách hàng.',
        status: 'closed',
      },
    ]);

    // === PHẦN 8 (KẾT THÚC): IN THÔNG TIN ĐĂNG NHẬP & ĐÓNG KẾT NỐI MONGODB ===
    console.log('Khởi tạo dữ liệu mẫu thành công cho đầy đủ 14 Collections MongoDB!');
    console.log('Tài khoản Admin: admin@nmen.vn / Nmen@2026');
    console.log('Tài khoản Khách: khachhang@nmen.vn / Nmen@2026');
    // Ngắt kết nối MongoDB sạch sẽ và thoát tiến trình Node.js với mã 0 (thành công)
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Lỗi khi chạy seed:', error);
    process.exit(1);
  }
}

runSeed();
