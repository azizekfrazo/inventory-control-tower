function getBatchTier(daysRemaining) {
  if (daysRemaining <   0) return { tier: 'EXPIRED',       cssClass: 'tier-expired',       color: '#1a1a1a', priority: 0 };
  if (daysRemaining <=  45) return { tier: 'MOST CRITICAL', cssClass: 'tier-most-critical', color: '#7B0000', priority: 1 };
  if (daysRemaining <=  90) return { tier: 'CRITICAL',      cssClass: 'tier-critical',      color: '#D32F2F', priority: 2 };
  if (daysRemaining <= 180) return { tier: 'HIGH RISK',     cssClass: 'tier-high-risk',     color: '#E53935', priority: 3 };
  if (daysRemaining <= 270) return { tier: 'WARNING',       cssClass: 'tier-warning',       color: '#FF9800', priority: 4 };
  if (daysRemaining <= 365) return { tier: 'WATCH',         cssClass: 'tier-watch',         color: '#FFC107', priority: 5 };
  return                    { tier: 'SAFE',           cssClass: 'tier-safe',          color: '#4CAF50', priority: 6 };
}

module.exports = { getBatchTier };
