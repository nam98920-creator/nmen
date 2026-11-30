const mongoose = require('mongoose');

/**
 * Kết nối tới MongoDB bằng Mongoose ODM.
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nmen_db';
  await mongoose.connect(mongoUri);
  console.log(`Đã kết nối MongoDB: ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
}

module.exports = connectDB;
