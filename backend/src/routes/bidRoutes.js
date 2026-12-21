const router = require('express').Router();
const b = require('../controllers/bidController');
const { verifyToken, requireRole, ADMIN_ROLES } = require('../middleware/auth');

router.get('/my-history', verifyToken, b.myHistory);
router.get('/admin/bids', verifyToken, requireRole(...ADMIN_ROLES), b.adminBids);

module.exports = router;
