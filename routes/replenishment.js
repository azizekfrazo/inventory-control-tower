const express = require('express');
const router = express.Router();
const db = require('../db');
const { getNearestDC, estimateFreight } = require('../utils/geo');

function daysToExpiry(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((new Date(expiryDate) - today) / 86400000);
}

router.get('/recommendations', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT
        ip.stockist_id,
        s.name as stockist_name,
        s.region,
        b.product_id,
        p.name as product_name,
        p.category,
        p.trade_price,
        p.cold_chain,
        SUM(ip.quantity) as total_qty,
        AVG(ip.avg_daily_sales) as avg_ads,
        MIN(b.expiry_date) as nearest_expiry,
        COALESCE(rc.target_doh, 30) as target_doh,
        COALESCE(rc.safety_stock_days, 5) as safety_days
      FROM inventory_positions ip
      JOIN batches b ON ip.batch_id = b.id
      JOIN products p ON b.product_id = p.id
      JOIN stockists s ON ip.stockist_id = s.id
      LEFT JOIN replenishment_config rc ON rc.category = p.category
      GROUP BY ip.stockist_id, b.product_id
      ORDER BY ip.stockist_id, b.product_id
    `).all();

    const byStockist = new Map();
    for (const row of rows) {
      const current_doh = row.avg_ads > 0 ? row.total_qty / row.avg_ads : 999;
      const recommended_qty = Math.max(0, Math.round((row.target_doh * row.avg_ads) - row.total_qty + row.safety_days));
      if (recommended_qty === 0) continue;
      const days = daysToExpiry(row.nearest_expiry);
      const shelf_life_warning = days >= 0 && days < (row.target_doh + 30);
      const order = {
        product_id: row.product_id,
        product_name: row.product_name,
        category: row.category,
        current_qty: Math.round(row.total_qty),
        avg_daily_sales: Math.round(row.avg_ads * 10) / 10,
        current_doh: Math.round(current_doh * 10) / 10,
        target_doh: row.target_doh,
        recommended_qty,
        estimated_value_inr: Math.round(recommended_qty * row.trade_price),
        shelf_life_warning,
        cold_chain: !!row.cold_chain
      };
      if (!byStockist.has(row.stockist_id)) {
        byStockist.set(row.stockist_id, {
          stockist_id: row.stockist_id,
          stockist_name: row.stockist_name,
          region: row.region,
          orders: []
        });
      }
      byStockist.get(row.stockist_id).orders.push(order);
    }

    const dcs = db.prepare('SELECT * FROM distribution_centers').all();
    const stockistGeo = new Map(
      db.prepare('SELECT id, lat, lng FROM stockists WHERE lat IS NOT NULL AND lng IS NOT NULL').all()
        .map(s => [s.id, s])
    );

    const recommendations = [...byStockist.values()].map(s => {
      const geo = stockistGeo.get(s.stockist_id);
      const isColdChain = s.orders.some(o => o.cold_chain);
      const nearestDC = geo ? getNearestDC(geo.lat, geo.lng, dcs) : null;
      const freight = nearestDC ? estimateFreight(nearestDC.distanceKm, isColdChain) : null;
      return {
        ...s,
        total_order_value: s.orders.reduce((sum, o) => sum + o.estimated_value_inr, 0),
        nearestDC,
        freight
      };
    }).sort((a, b) => b.total_order_value - a.total_order_value);

    res.json({ recommendations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/config', (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM replenishment_config ORDER BY category').all());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/config/:category', (req, res) => {
  try {
    const { target_doh, safety_stock_days } = req.body;
    db.prepare('UPDATE replenishment_config SET target_doh=?, safety_stock_days=? WHERE category=?')
      .run(target_doh, safety_stock_days, req.params.category);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
