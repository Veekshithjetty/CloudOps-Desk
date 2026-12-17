const Activity = require('../models/Activity');

function record(incidentId, userId, type, details = {}) {
  return Activity.create({ incident: incidentId, user: userId, type, details });
}

function listForIncident(incidentId) {
  return Activity.find({ incident: incidentId }).sort({ createdAt: 1, _id: 1 }).populate('user', 'name email role');
}

module.exports = { record, listForIncident };
