const router = require('express').Router();
const a = require('../controllers/adminController');
const b = require('../controllers/bidController');
const { verifyToken, requireRole, ADMIN_ROLES } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.use(verifyToken, requireRole(...ADMIN_ROLES));

// Readable by both admins
router.get('/stats', a.stats);
router.get('/users', a.users);
router.get('/email-logs', a.emailLogs);
router.get('/bids', b.adminBids);
router.get('/quotas', b.adminQuotas);

// Operations panel (Admin 2)
router.put('/site-config', requireRole('admin2'), a.updateSiteConfig);
router.put('/site-config/banners', requireRole('admin2'), upload.array('images', 5), a.updateHeroBanners);
router.get('/inquiries', requireRole('admin2'), a.inquiries);
router.patch('/inquiries/:id', requireRole('admin2'), a.updateInquiry);

module.exports = router;
