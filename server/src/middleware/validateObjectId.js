const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

module.exports =
  (param = 'id') =>
  (req, _res, next) => {
    if (!mongoose.isValidObjectId(req.params[param]) || String(req.params[param]).length !== 24) {
      return next(new AppError(400, 'Invalid identifier', 'INVALID_ID'));
    }
    return next();
  };
