const { body, param, query } = require('express-validator');
const { STATUSES } = require('../models/Application');

const id = [param('id').isMongoId().withMessage('Invalid application id')];

// Shared field rules; `required` toggles create (all required) vs. update (partial).
function fields(required) {
  const field = (name) => (required ? body(name) : body(name).optional());
  return [
    field('company').isString().withMessage('Company is required').bail().trim().notEmpty().withMessage('Company is required')
      .isLength({ max: 100 }).withMessage('Company must be at most 100 characters'),
    field('role').isString().withMessage('Role is required').bail().trim().notEmpty().withMessage('Role is required')
      .isLength({ max: 100 }).withMessage('Role must be at most 100 characters'),
    body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
    body('location').optional().isString().trim().isLength({ max: 100 }),
    body('jobUrl').optional({ values: 'falsy' }).trim()
      .isURL({ require_protocol: true, protocols: ['http', 'https'] }).withMessage('Job URL must be a valid http(s) URL'),
    body('appliedDate').optional({ values: 'falsy' }).isISO8601().withMessage('Applied date must be a valid date'),
    body('followUpDate').optional({ values: 'falsy' }).isISO8601().withMessage('Follow-up date must be a valid date'),
    body('notes').optional().isString().isLength({ max: 2000 }).withMessage('Notes must be at most 2000 characters'),
  ];
}

const list = [
  query('status').optional().isIn(STATUSES).withMessage('Unknown status filter'),
  query('search').optional().isString().isLength({ max: 100 }),
  query('sort').optional().isIn(['updated', 'applied', 'company']).withMessage('Unknown sort'),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
];

module.exports = { id, create: fields(true), update: [...id, ...fields(false)], list };
