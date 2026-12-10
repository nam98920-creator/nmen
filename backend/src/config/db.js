/**
 * @file db.js
 * @module Config (Cấu hình Kết nối Cơ sở dữ liệu MongoDB)
 *
 * Vai trò:
 * - Thiết lập kết nối tới MongoDB thông qua Mongoose ODM khi khởi động Back-end (`backend/server.js`).
 * - Ưu tiên chuỗi kết nối từ biến môi trường `MONGO_URI`; nếu không khai báo sẽ dùng `mongodb://127.0.0.1:27017/nmen_db`.
 */
const mongoose = require('mongoose');

/**
 * Kết nối tới MongoDB bằng Mongoose ODM.
 * In ra host, port và tên database khi kết nối thành công; nếu lỗi sẽ throw để `startServer()` dừng tiến trình an toàn.
 */
async function connectDB() {
  // Đọc URI kết nối từ biến môi trường hoặc fallback về DB cục bộ `nmen_db`
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nmen_db';
  await mongoose.connect(mongoUri);
  console.log(`Đã kết nối MongoDB: ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
}

module.exports = connectDB;
