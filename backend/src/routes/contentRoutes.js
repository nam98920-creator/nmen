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
const { protectAdmin, optionalAuth, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Storefront
router.get('/banners', getBanners);
router.get('/posts', getPosts);
router.get('/posts/:slug', getPostBySlug);
router.post('/contacts', optionalAuth, verifyCsrf, createContact);

// Admin CMS
router.get('/admin/banners', protectAdmin, requireAdmin, adminGetBanners);
router.post('/admin/banners', protectAdmin, requireAdmin, verifyCsrf, adminCreateBanner);
router.put('/admin/banners/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateBanner);
router.delete('/admin/banners/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteBanner);

router.get('/admin/posts', protectAdmin, requireAdmin, adminGetPosts);
router.post('/admin/posts', protectAdmin, requireAdmin, verifyCsrf, adminCreatePost);
router.put('/admin/posts/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdatePost);
router.delete('/admin/posts/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeletePost);

router.get('/admin/contacts', protectAdmin, requireAdmin, adminGetContacts);
router.patch('/admin/contacts/:id', protectAdmin, requireAdmin, verifyCsrf, adminReplyContact);

module.exports = router;
