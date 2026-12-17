const mongoose = require('mongoose');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const dashboard = require('../services/dashboardService');

exports.engineers = asyncHandler(async (_req, res) => {
  // Admins can also be assigned work, so every registered user is a candidate.
  const users = await User.find().sort({ name: 1 }).select('name email role');
  res.json({ success: true, data: users });
});

exports.stats = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await dashboard.getStats(req.user) });
});

exports.health = (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    data: {
      status: dbUp ? 'ok' : 'degraded',
      database: dbUp ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
    },
  });
};
