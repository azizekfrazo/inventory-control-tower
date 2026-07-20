const express = require('express');
const router = express.Router();
const db = require('../db');

function fmtDate(d) { return d.toISOString().split('T')[0]; }

function getPeriodDates(period, from, to) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), q = Math.floor(m / 3);
  switch (period) {
    case 'current_quarter': {
      const qs = new Date(y, q * 3, 1), qe = new Date(y, q * 3 + 3, 0);
      return { from: fmtDate(qs), to: fmtDate(qe), label: `Q${q + 1} FY${y}` };
    }
    case 'last_quarter': {
      const lq = q === 0 ? 3 : q - 1, ly = q === 0 ? y - 1 : y;
      const qs = new Date(ly, lq * 3, 1), qe = new Date(ly, lq * 3 + 3, 0);
      return { from: fmtDate(qs), to: fmtDate(qe), label: `Q${lq + 1} FY${ly}` };
    }
    case 'ytd':
      return { from: `${y}-01-01`, to: fmtDate(now), label: `YTD ${y}` };
    case 'custom':
      return { from: from || fmtDate(now), to: to || fmtDate(now), label: `${from} to ${to}` };
    default: {
      const qs = new Date(y, q * 3, 1), qe = new Date(y, q * 3 + 3, 0);
      return { from: fmtDate(qs), to: fmtDate(qe), label: `Q${q + 1} FY${y}` };
    }
  }
}

router.get('/writeoff', (req, res) => {
  try {
    const { period = 'current_quarter', from, to } = req.query;
    const dates = getPeriodDates(period, from, to);
    const prevDates = getPeriodDates('last_quarter', from, to);

    const actual = db.prepare(`
      SELECT COALESCE(SUM(write_off_value),0) as total_value, COALESCE(SUM(quantity),0) as total_units
      FROM write_off_records WHERE write_off_date BETWEEN ? AND ?
    `).get(dates.from, dates.to);

    const prevActual = db.prepare(`
      SELECT COALESCE(SUM(write_off_value),0) as total_value
      FROM write_off_records WHERE write_off_date BETWEEN ? AND ?
    `).get(prevDates.from, prevDates.to);

    const vsPrev = prevActual.total_value > 0
      ? Math.round(((actual.total_value - prevActual.total_value) / prevActual.total_value) * 1000) / 10
      : null;

    const projected30 = db.prepare(`
      SELECT COALESCE(SUM(MAX(0, ip.quantity - (ip.avg_daily_sales * (julianday(b.expiry_date) - julianday('now')))) * p.trade_price), 0) as val
      FROM inventory_positions ip
      JOIN batches b ON ip.batch_id = b.id
      JOIN products p ON b.product_id = p.id
      WHERE julianday(b.expiry_date) - julianday('now') BETWEEN 0 AND 30 AND ip.quantity > 0
    `).get();

    const byTherapy = db.prepare(`
      SELECT therapy_area, SUM(write_off_value) as value, SUM(quantity) as units
      FROM write_off_records WHERE write_off_date BETWEEN ? AND ?
      GROUP BY therapy_area ORDER BY value DESC
    `).all(dates.from, dates.to);

    const byRegion = db.prepare(`
      SELECT region, SUM(write_off_value) as value, SUM(quantity) as units
      FROM write_off_records WHERE write_off_date BETWEEN ? AND ?
      GROUP BY region ORDER BY value DESC
    `).all(dates.from, dates.to);

    const byProduct = db.prepare(`
      SELECT w.product_id, p.name as product_name, p.therapy_area,
             SUM(w.write_off_value) as value, SUM(w.quantity) as units
      FROM write_off_records w JOIN products p ON w.product_id = p.id
      WHERE w.write_off_date BETWEEN ? AND ?
      GROUP BY w.product_id ORDER BY value DESC
    `).all(dates.from, dates.to);

    const fullLog = db.prepare(`
      SELECT w.id, w.write_off_date, w.quantity, w.write_off_value, w.notes,
             p.name as product_name, s.name as stockist_name, b.batch_number, w.region, w.therapy_area
      FROM write_off_records w
      JOIN products p ON w.product_id = p.id
      JOIN stockists s ON w.stockist_id = s.id
      JOIN batches b ON w.batch_id = b.id
      WHERE w.write_off_date BETWEEN ? AND ?
      ORDER BY w.write_off_date DESC
    `).all(dates.from, dates.to);

    const monthlyTrend = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ms = fmtDate(d);
      const me = fmtDate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      const label = d.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
      if (i > 0) {
        const row = db.prepare(`SELECT COALESCE(SUM(write_off_value),0) as val FROM write_off_records WHERE write_off_date BETWEEN ? AND ?`).get(ms, me);
        monthlyTrend.push({ month: label, actual: Math.round(row.val), projected: null });
      } else {
        const ym = d.toISOString().slice(0, 7);
        const row = db.prepare(`
          SELECT COALESCE(SUM(MAX(0, ip.quantity - ip.avg_daily_sales * (julianday(b.expiry_date) - julianday('now'))) * p.trade_price), 0) as val
          FROM inventory_positions ip
          JOIN batches b ON ip.batch_id = b.id
          JOIN products p ON b.product_id = p.id
          WHERE strftime('%Y-%m', b.expiry_date) = ? AND ip.quantity > 0
        `).get(ym);
        monthlyTrend.push({ month: label, actual: null, projected: Math.round(row.val) });
      }
    }

    const total = actual.total_value;
    res.json({
      summary: {
        total_write_off_value: Math.round(total),
        total_units_written_off: actual.total_units,
        period_label: dates.label,
        vs_previous_period: vsPrev,
        projected_next_30d: Math.round(projected30.val)
      },
      by_therapy_area: byTherapy.map(r => ({ ...r, pct: total > 0 ? ((r.value / total) * 100).toFixed(1) : '0.0' })),
      by_region: byRegion.map(r => ({ ...r, pct: total > 0 ? ((r.value / total) * 100).toFixed(1) : '0.0' })),
      by_product: byProduct.map(r => ({ ...r, pct: total > 0 ? ((r.value / total) * 100).toFixed(1) : '0.0' })),
      monthly_trend: monthlyTrend,
      full_log: fullLog
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/writeoff', (req, res) => {
  try {
    const { batch_id, stockist_id, quantity, notes } = req.body;
    const info = db.prepare(`
      SELECT p.trade_price, p.therapy_area, p.id as product_id, s.region
      FROM batches b JOIN products p ON b.product_id = p.id
      JOIN inventory_positions ip ON ip.batch_id = b.id
      JOIN stockists s ON ip.stockist_id = s.id
      WHERE b.id = ? AND ip.stockist_id = ?
    `).get(batch_id, stockist_id);
    if (!info) return res.status(404).json({ error: 'Batch/stockist combination not found' });
    const write_off_value = quantity * info.trade_price;
    db.prepare(`
      INSERT INTO write_off_records (batch_id, stockist_id, product_id, quantity, trade_price, write_off_value, write_off_date, region, therapy_area, notes)
      VALUES (?,?,?,?,?,?,date('now'),?,?,?)
    `).run(batch_id, stockist_id, info.product_id, quantity, info.trade_price, write_off_value, info.region, info.therapy_area, notes || '');
    res.json({ success: true, write_off_value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/writeoff/export', (req, res) => {
  try {
    const { period = 'current_quarter', from, to } = req.query;
    const dates = getPeriodDates(period, from, to);
    const rows = db.prepare(`
      SELECT w.write_off_date, b.batch_number, p.name as product_name, s.name as stockist_name,
             w.region, w.therapy_area, w.quantity, w.trade_price, w.write_off_value, w.notes
      FROM write_off_records w
      JOIN products p ON w.product_id = p.id
      JOIN stockists s ON w.stockist_id = s.id
      JOIN batches b ON w.batch_id = b.id
      WHERE w.write_off_date BETWEEN ? AND ? ORDER BY w.write_off_date DESC
    `).all(dates.from, dates.to);
    const hdr = ['Date', 'Batch', 'Product', 'Stockist', 'Region', 'Therapy Area', 'Qty', 'Unit Price', 'Write-Off Value', 'Notes'];
    const csv = [hdr.join(','), ...rows.map(r => [
      r.write_off_date, r.batch_number, `"${r.product_name}"`, `"${r.stockist_name}"`,
      r.region, r.therapy_area, r.quantity, r.trade_price, r.write_off_value, `"${r.notes || ''}"`
    ].join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="writeoff-${period}.csv"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/near-expiry-batches', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT DISTINCT b.id, b.batch_number, p.name as product_name, b.expiry_date,
             CAST(ROUND(julianday(b.expiry_date) - julianday('now')) AS INTEGER) as dte
      FROM batches b JOIN products p ON b.product_id = p.id
      JOIN inventory_positions ip ON ip.batch_id = b.id
      WHERE julianday(b.expiry_date) - julianday('now') <= 270 AND ip.quantity > 0
      ORDER BY b.expiry_date ASC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/batch-stockists/:batch_id', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT ip.stockist_id, s.name, ip.quantity
      FROM inventory_positions ip JOIN stockists s ON ip.stockist_id = s.id
      WHERE ip.batch_id = ? AND ip.quantity > 0
    `).all(req.params.batch_id);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
