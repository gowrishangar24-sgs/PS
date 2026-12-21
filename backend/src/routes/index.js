const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/vehicles', require('./vehicleRoutes'));
router.use('/bids', require('./bidRoutes'));
router.use('/admin', require('./adminRoutes'));
router.use('/public', require('./publicRoutes'));

module.exports = router;
