/**
 * Deterministic, explainable prioritisation.
 *
 *   priorityScore = severityRank * 100 + environmentBonus
 *
 * severityRank: Low=1, Medium=2, High=3, Critical=4
 * environmentBonus: Production=+50, Staging=+0, Development=+0
 *
 * The bonus (50) is smaller than the gap between severity tiers (100), so
 * severity always dominates; Production only breaks ties inside a tier
 * (e.g. a High incident in Production outranks a High incident in Staging,
 * but never a Critical one).
 */
const SEVERITY_RANK = { Low: 1, Medium: 2, High: 3, Critical: 4 };
const PRODUCTION_BONUS = 50;

function severityRank(severity) {
  return SEVERITY_RANK[severity] || 0;
}

function priorityScore(severity, environment) {
  return severityRank(severity) * 100 + (environment === 'Production' ? PRODUCTION_BONUS : 0);
}

module.exports = { SEVERITY_RANK, PRODUCTION_BONUS, severityRank, priorityScore };
