const router = require('express').Router();
const c = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiters');

router.post('/register', authLimiter, c.register);
router.post('/verify-otp', authLimiter, c.verifyOtp);
router.post('/resend-otp', authLimiter, c.resendOtp);
router.post('/login', authLimiter, c.login);
router.post('/request-login-otp', authLimiter, c.requestLoginOtp);
router.post('/verify-login-otp', authLimiter, c.verifyLoginOtp);
router.post('/forgot-password', authLimiter, c.forgotPassword);
router.post('/reset-password', authLimiter, c.resetPassword);
router.get('/me', verifyToken, c.me);

module.exports = router;
