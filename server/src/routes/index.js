const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const validateObjectId = require('../middleware/validateObjectId');
const authV = require('../validators/auth');
const incV = require('../validators/incident');
const auth = require('../controllers/authController');
const inc = require('../controllers/incidentController');
const misc = require('../controllers/miscController');

module.exports = function buildRouter({ authRateLimitMax }) {
  const router = express.Router();
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: { message: 'Too many attempts, please try again later', code: 'RATE_LIMITED' } },
  });

  router.get('/health', misc.health);

  router.post('/auth/register', authLimiter, validate(authV.register), auth.register);
  router.post('/auth/login', authLimiter, validate(authV.login), auth.login);
  router.get('/auth/me', authenticate, auth.me);
  router.patch('/auth/me', authenticate, validate(authV.updateProfile), auth.updateProfile);
  router.patch('/auth/password', authenticate, authLimiter, validate(authV.changePassword), auth.changePassword);

  router.get('/users/engineers', authenticate, misc.engineers);
  router.get('/dashboard/stats', authenticate, misc.stats);

  const id = validateObjectId('id');
  router.get('/incidents', authenticate, validate(incV.listQuery, 'query'), inc.list);
  router.post('/incidents', authenticate, validate(incV.create), inc.create);
  router.get('/incidents/:id', authenticate, id, inc.get);
  router.patch('/incidents/:id', authenticate, id, validate(incV.update), inc.update);
  router.delete('/incidents/:id', authenticate, id, inc.remove);
  router.patch('/incidents/:id/status', authenticate, id, validate(incV.changeStatus), inc.changeStatus);
  router.patch('/incidents/:id/assign', authenticate, id, validate(incV.assign), inc.assign);
  router.get('/incidents/:id/activity', authenticate, id, inc.activity);

  return router;
};
