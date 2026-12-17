const router = require('express').Router();
const ctrl = require('../controllers/applicationController');
const rules = require('../validators/applicationValidators');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

router.use(requireAuth);

router.get('/', rules.list, validate, asyncHandler(ctrl.list));
router.post('/', rules.create, validate, asyncHandler(ctrl.create));
router.get('/stats', asyncHandler(ctrl.stats)); // must come before /:id
router.get('/:id', rules.id, validate, asyncHandler(ctrl.getOne));
router.patch('/:id', rules.update, validate, asyncHandler(ctrl.update));
router.delete('/:id', rules.id, validate, asyncHandler(ctrl.remove));

module.exports = router;
