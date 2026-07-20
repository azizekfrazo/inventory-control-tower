function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2)**2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
}

function getNearestDC(stockistLat, stockistLon, dcs) {
  if (!dcs.length) return null;
  return dcs
    .map(dc => ({ ...dc, distanceKm: haversineKm(stockistLat, stockistLon, dc.latitude, dc.longitude) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];
}

function estimateFreight(distanceKm, isColdChain = false) {
  const ratePerKm = isColdChain ? 10 : 6;
  const baseCost  = 600;
  const cost  = Math.round((baseCost + distanceKm * ratePerKm) / 100) * 100;
  const days  = distanceKm < 100 ? 1 : distanceKm < 600 ? 2 : distanceKm < 1500 ? 3 : 4;
  return { cost, days };
}

module.exports = { haversineKm, getNearestDC, estimateFreight };
