const router = require('express').Router();
const p = require('../controllers/publicController');
const { publicLimiter } = require('../middleware/rateLimiters');

router.get('/site-config', p.siteConfig);
router.post('/inquiries', publicLimiter, p.createInquiry);

module.exports = router;
