const router = require('express').Router();
const ctrl = require('../controllers/authController');
const rules = require('../validators/authValidators');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

router.post('/register', rules.register, validate, asyncHandler(ctrl.register));
router.post('/login', rules.login, validate, asyncHandler(ctrl.login));
router.get('/me', requireAuth, ctrl.me);

module.exports = router;
