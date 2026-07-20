const express = require('express');
const router = express.Router();
const db = require('../db');

const ABSORPTION_THRESHOLD = 10;

router.get('/recommendations', (req, res) => {
  try {
    const sources = db.prepare(`
      SELECT
        ip.quantity as source_qty,
        ip.avg_daily_sales as source_ads,
        b.id as batch_id,
        b.batch_number,
        b.expiry_date,
        b.product_id,
        p.name as product_name,
        p.trade_price,
        s.id as source_stockist_id,
        s.name as source_name,
        s.region as source_region,
        CAST(ROUND(julianday(b.expiry_date) - julianday('now')) AS INTEGER) as dte
      FROM inventory_positions ip
      JOIN batches b ON ip.batch_id = b.id
      JOIN products p ON b.product_id = p.id
      JOIN stockists s ON ip.stockist_id = s.id
      WHERE julianday(b.expiry_date) - julianday('now') <= 90
        AND julianday(b.expiry_date) - julianday('now') > 0
        AND ip.quantity > 0
      ORDER BY dte ASC
    `).all();

    const recommendations = [];

    for (const src of sources) {
      const surplus = src.source_qty - (src.source_ads * src.dte);
      if (surplus < 10) continue;

      const destCandidates = db.prepare(`
        SELECT
          ip2.stockist_id as dest_id,
          SUM(ip2.quantity) as dest_qty,
          AVG(ip2.avg_daily_sales) as dest_ads,
          s2.name as dest_name,
          s2.region as dest_region
        FROM inventory_positions ip2
        JOIN batches b2 ON ip2.batch_id = b2.id
        JOIN stockists s2 ON ip2.stockist_id = s2.id
        WHERE b2.product_id = ?
          AND ip2.stockist_id != ?
          AND ip2.quantity > 0
        GROUP BY ip2.stockist_id
      `).all(src.product_id, src.source_stockist_id);

      const destinations = [];
      for (const dest of destCandidates) {
        const absorption = (dest.dest_ads * src.dte) - dest.dest_qty;
        if (absorption <= ABSORPTION_THRESHOLD) continue;
        const recommended_qty = Math.min(Math.round(surplus), Math.round(absorption));
        destinations.push({
          stockist_id: dest.dest_id,
          name: dest.dest_name,
          region: dest.dest_region,
          absorption_capacity: Math.round(absorption),
          recommended_qty,
          same_region: dest.dest_region === src.source_region
        });
      }

      if (!destinations.length) continue;

      destinations.sort((a, b) => {
        if (a.same_region !== b.same_region) return b.same_region ? 1 : -1;
        return b.absorption_capacity - a.absorption_capacity;
      });

      recommendations.push({
        batch_id: src.batch_id,
        batch_number: src.batch_number,
        product_name: src.product_name,
        expiry_date: src.expiry_date,
        days_to_expiry: src.dte,
        source: {
          stockist_id: src.source_stockist_id,
          name: src.source_name,
          region: src.source_region,
          qty_at_risk: src.source_qty,
          value_at_risk: Math.round(src.source_qty * src.trade_price)
        },
        destinations: destinations.slice(0, 3)
      });
    }

    res.json({ recommendations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/action', (req, res) => {
  try {
    const { batch_id, from_stockist_id, to_stockist_id, recommended_qty, status } = req.body;
    if (!['actioned', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const existing = db.prepare(
      'SELECT id FROM transfer_requests WHERE batch_id=? AND from_stockist_id=? AND to_stockist_id=?'
    ).get(batch_id, from_stockist_id, to_stockist_id);

    if (existing) {
      db.prepare("UPDATE transfer_requests SET status=?, actioned_at=datetime('now') WHERE id=?").run(status, existing.id);
    } else {
      db.prepare(
        "INSERT INTO transfer_requests (batch_id, from_stockist_id, to_stockist_id, recommended_qty, status, actioned_at) VALUES (?,?,?,?,?,datetime('now'))"
      ).run(batch_id, from_stockist_id, to_stockist_id, recommended_qty || 0, status);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/history', (req, res) => {
  try {
    const { status } = req.query;
    const validStatus = ['actioned', 'dismissed', 'pending'];
    const where = (status && validStatus.includes(status)) ? `AND tr.status = '${status}'` : '';
    const rows = db.prepare(`
      SELECT tr.*, b.batch_number, p.name as product_name,
             sf.name as from_name, sf.region as from_region,
             st.name as to_name, st.region as to_region
      FROM transfer_requests tr
      JOIN batches b ON tr.batch_id = b.id
      JOIN products p ON b.product_id = p.id
      JOIN stockists sf ON tr.from_stockist_id = sf.id
      JOIN stockists st ON tr.to_stockist_id = st.id
      WHERE 1=1 ${where}
      ORDER BY tr.created_at DESC
    `).all();
    res.json({ history: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
