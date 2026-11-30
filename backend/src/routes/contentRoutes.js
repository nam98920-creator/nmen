const express = require('express');
const {
  getBanners,
  adminGetBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
  getPosts,
  getPostBySlug,
  adminGetPosts,
  adminCreatePost,
  adminUpdatePost,
  adminDeletePost,
  createContact,
  adminGetContacts,
  adminReplyContact,
} = require('../controllers/contentController');
const { protect, optionalAuth, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Storefront
router.get('/banners', getBanners);
router.get('/posts', getPosts);
router.get('/posts/:slug', getPostBySlug);
router.post('/contacts', optionalAuth, verifyCsrf, createContact);

// Admin CMS
router.get('/admin/banners', protect, requireAdmin, adminGetBanners);
router.post('/admin/banners', protect, requireAdmin, verifyCsrf, adminCreateBanner);
router.put('/admin/banners/:id', protect, requireAdmin, verifyCsrf, adminUpdateBanner);
router.delete('/admin/banners/:id', protect, requireAdmin, verifyCsrf, adminDeleteBanner);

router.get('/admin/posts', protect, requireAdmin, adminGetPosts);
router.post('/admin/posts', protect, requireAdmin, verifyCsrf, adminCreatePost);
router.put('/admin/posts/:id', protect, requireAdmin, verifyCsrf, adminUpdatePost);
router.delete('/admin/posts/:id', protect, requireAdmin, verifyCsrf, adminDeletePost);

router.get('/admin/contacts', protect, requireAdmin, adminGetContacts);
router.patch('/admin/contacts/:id', protect, requireAdmin, verifyCsrf, adminReplyContact);

module.exports = router;
