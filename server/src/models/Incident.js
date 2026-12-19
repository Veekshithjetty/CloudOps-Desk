const mongoose = require('mongoose');
const { ENVIRONMENTS, SEVERITIES, STATUSES } = require('../utils/constants');
const { severityRank, priorityScore } = require('../utils/priority');

const incidentSchema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, unique: true, immutable: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 140 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    service: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'Open', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    resolutionNotes: { type: String, trim: true, maxlength: 3000, default: '' },
    resolvedAt: { type: Date, default: null },
    // Derived, indexed sort keys. See utils/priority.js
    severityRank: { type: Number, index: false },
    priorityScore: { type: Number, index: false },
  },
  { timestamps: true, optimisticConcurrency: true }
);

incidentSchema.pre('validate', function setDerived() {
  this.severityRank = severityRank(this.severity);
  this.priorityScore = priorityScore(this.severity, this.environment);

  if (this.status === 'Resolved') {
    if (!this.resolutionNotes || this.resolutionNotes.trim().length < 10) {
      this.invalidate('resolutionNotes', 'Resolved incidents require at least 10 characters of resolution notes');
    }
    if (!(this.resolvedAt instanceof Date) || Number.isNaN(this.resolvedAt.getTime())) {
      this.invalidate('resolvedAt', 'Resolved incidents require a valid resolution timestamp');
    }
  } else {
    if (this.resolutionNotes) {
      this.invalidate('resolutionNotes', 'Only resolved incidents may have resolution notes');
    }
    if (this.resolvedAt != null) {
      this.invalidate('resolvedAt', 'Only resolved incidents may have a resolution timestamp');
    }
  }
});

incidentSchema.index({ status: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ severity: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ environment: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ assignedTo: 1, status: 1 });
incidentSchema.index({ priorityScore: -1, createdAt: 1, _id: 1 });
incidentSchema.index({ severityRank: -1, createdAt: -1, _id: -1 });
incidentSchema.index({ severityRank: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ createdAt: -1, _id: -1 });
incidentSchema.index({ updatedAt: -1, _id: -1 });
incidentSchema.index({ status: 1, resolvedAt: -1, _id: -1 });
incidentSchema.index({ resolvedAt: -1 }, { sparse: true });

incidentSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Incident', incidentSchema);
