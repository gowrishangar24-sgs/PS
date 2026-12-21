const router = require('express').Router();
const v = require('../controllers/vehicleController');
const b = require('../controllers/bidController');
const { verifyToken, optionalAuth, requireRole, ADMIN_ROLES } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { bidLimiter } = require('../middleware/rateLimiters');

const admin = [verifyToken, requireRole(...ADMIN_ROLES)];

router.get('/', optionalAuth, v.list);
router.get('/featured', optionalAuth, v.featured);
router.get('/admin/:id', ...admin, v.adminGet);
router.post('/', ...admin, upload.array('images', 20), v.create);

router.get('/:id/activity', v.activity);
router.get('/:id', optionalAuth, v.getOne);
router.put('/:id', ...admin, upload.array('images', 20), v.update);
router.delete('/:id', ...admin, v.remove);
router.post('/:id/close', ...admin, v.close);
router.post('/:id/relist', ...admin, v.relist);
router.post('/:id/watchlist', verifyToken, v.toggleWatchlist);

// Bidding
router.post('/:id/bids', verifyToken, bidLimiter, b.placeBid);
router.get('/:id/my-bids', verifyToken, b.myBidsForVehicle);

module.exports = router;
