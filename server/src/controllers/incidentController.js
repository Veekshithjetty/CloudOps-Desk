const asyncHandler = require('../utils/asyncHandler');
const incidents = require('../services/incidentService');
const activities = require('../services/activityService');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await incidents.list(req.validatedQuery, req.user);
  res.json({ success: true, data: items, meta });
});
exports.create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await incidents.create(req.body, req.user) });
});
exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await incidents.findOrFail(req.params.id) });
});
exports.update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await incidents.update(req.params.id, req.body, req.user) });
});
exports.changeStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await incidents.changeStatus(req.params.id, req.body, req.user) });
});
exports.assign = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await incidents.assign(req.params.id, req.body.assignedTo, req.user) });
});
exports.remove = asyncHandler(async (req, res) => {
  await incidents.remove(req.params.id, req.user);
  res.json({ success: true, data: { message: 'Incident deleted' } });
});
exports.activity = asyncHandler(async (req, res) => {
  await incidents.findOrFail(req.params.id); // 404 if the incident does not exist
  res.json({ success: true, data: await activities.listForIncident(req.params.id) });
});
