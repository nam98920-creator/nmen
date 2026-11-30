/**
 * Kiểm tra quyền Quản trị viên (RBAC) sau bước xác thực JWT.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền thực hiện chức năng quản trị này',
    });
  }
  next();
}

module.exports = { requireAdmin };
