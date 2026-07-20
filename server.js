require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const Database = require('better-sqlite3');

// Run migrations for new modules
const { runMigrations } = require('./migrations');
runMigrations();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DB_PATH = path.join(__dirname, 'database.db');

function getDB() {
  return new Database(DB_PATH, { readonly: true });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const { getBatchTier } = require('./utils/tiers');

function daysToExpiry(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDate);
  return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
}

function getTier(days) {
  return getBatchTier(days).cssClass.replace('tier-', '');
}

// ── Dashboard Summary ─────────────────────────────────────────────────────────

app.get('/api/dashboard/summary', (req, res) => {
  const db = getDB();
  try {
    const batches = db.prepare(`
      SELECT b.id, b.expiry_date, p.cold_chain, p.trade_price,
             COALESCE(SUM(ip.quantity), 0) as total_qty
      FROM batches b
      JOIN products p ON b.product_id = p.id
      LEFT JOIN inventory_positions ip ON ip.batch_id = b.id
      GROUP BY b.id
    `).all();

    let criticalBatches = 0, warningBatches = 0, watchBatches = 0, healthyBatches = 0;
    let totalStockAtRisk = 0, riskValueCritical = 0, totalRiskValue = 0;
    const coldChainAtRisk = new Set();

    for (const batch of batches) {
      const days = daysToExpiry(batch.expiry_date);
      const tier = getTier(days);
      const val = batch.total_qty * batch.trade_price;

      // Buckets widened to real-world pharma rejection windows:
      // critical = expired/most-critical/critical (<=90d, no channel accepts),
      // warning  = high-risk/warning (91-270d, proactive action zone),
      // watch    = 271-365d, healthy = safe (>365d)
      if (tier === 'expired' || tier === 'most-critical' || tier === 'critical') {
        criticalBatches++;
        totalStockAtRisk += batch.total_qty;
        riskValueCritical += val;
        totalRiskValue += val;
        if (batch.cold_chain) coldChainAtRisk.add(batch.id);
      } else if (tier === 'high-risk' || tier === 'warning') {
        warningBatches++;
        totalStockAtRisk += batch.total_qty;
        totalRiskValue += val;
      } else if (tier === 'watch') {
        watchBatches++;
        totalRiskValue += val;
      } else {
        healthyBatches++;
      }
    }

    const highRiskStockists = db.prepare(
      "SELECT COUNT(*) as cnt FROM stockists WHERE risk_score > 65"
    ).get().cnt;

    res.json({
      totalBatches: batches.length,
      criticalBatches,
      warningBatches,
      watchBatches,
      healthyBatches,
      totalStockAtRisk,
      riskValueCritical: Math.round(riskValueCritical * 100) / 100,
      totalRiskValue: Math.round(totalRiskValue * 100) / 100,
      coldChainAtRisk: coldChainAtRisk.size,
      highRiskStockists
    });
  } finally {
    db.close();
  }
});

// ── Batches List ──────────────────────────────────────────────────────────────

app.get('/api/batches', (req, res) => {
  const db = getDB();
  try {
    const { tier, region, therapy_area, stockistId, coldchain } = req.query;

    const conditions = ['1=1'];
    const params = [];

    if (tier) {
      const tierMap = {
        // Coarse buckets used by dashboard KPI drill-downs
        critical: "b.expiry_date <= date('now', '+90 days')",
        warning:  "b.expiry_date > date('now', '+90 days') AND b.expiry_date <= date('now', '+270 days')",
        // Exact tier buckets for granular Batch Explorer filtering
        expired:       "b.expiry_date < date('now')",
        'most-critical': "b.expiry_date >= date('now') AND b.expiry_date <= date('now', '+45 days')",
        'high-risk':   "b.expiry_date > date('now', '+90 days') AND b.expiry_date <= date('now', '+180 days')",
        watch:         "b.expiry_date > date('now', '+270 days') AND b.expiry_date <= date('now', '+365 days')",
        safe:          "b.expiry_date > date('now', '+365 days')",
        healthy:       "b.expiry_date > date('now', '+365 days')"
      };
      if (tierMap[tier]) conditions.push(tierMap[tier]);
    }

    if (therapy_area) {
      conditions.push('p.therapy_area = ?');
      params.push(therapy_area);
    }

    if (region) {
      conditions.push(`b.id IN (
        SELECT DISTINCT ip2.batch_id
        FROM inventory_positions ip2
        JOIN stockists s2 ON ip2.stockist_id = s2.id
        WHERE s2.region = ?
      )`);
      params.push(region);
    }

    if (stockistId) {
      conditions.push(`b.id IN (
        SELECT DISTINCT ip2.batch_id
        FROM inventory_positions ip2
        WHERE ip2.stockist_id = ?
      )`);
      params.push(stockistId);
    }

    if (coldchain === 'true') {
      conditions.push('p.cold_chain = 1');
    }

    const rows = db.prepare(`
      SELECT
        b.id, b.batch_number, b.expiry_date, b.mfg_date,
        p.name as product_name, p.therapy_area, p.category, p.cold_chain,
        COALESCE(SUM(ip.quantity), 0) as total_quantity_at_risk,
        COALESCE(SUM(CAST(ip.quantity AS REAL) * p.trade_price), 0) as risk_value,
        COUNT(DISTINCT ip.stockist_id) as stockist_count
      FROM batches b
      JOIN products p ON b.product_id = p.id
      LEFT JOIN inventory_positions ip ON ip.batch_id = b.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY b.id
      ORDER BY b.expiry_date ASC
    `).all(...params);

    const result = rows.map(b => {
      const days = daysToExpiry(b.expiry_date);
      return { ...b, days_to_expiry: days, tier: getTier(days) };
    });

    res.json(result);
  } finally {
    db.close();
  }
});

// ── Batch Detail ──────────────────────────────────────────────────────────────

app.get('/api/batches/:id', (req, res) => {
  const db = getDB();
  try {
    const batchRow = db.prepare(`
      SELECT b.*, p.name as product_name, p.therapy_area, p.category,
             p.cold_chain, p.trade_price,
             COALESCE(SUM(ip.quantity), 0) as total_quantity_at_risk,
             COALESCE(SUM(CAST(ip.quantity AS REAL) * p.trade_price), 0) as risk_value,
             COUNT(DISTINCT ip.stockist_id) as stockist_count
      FROM batches b
      JOIN products p ON b.product_id = p.id
      LEFT JOIN inventory_positions ip ON ip.batch_id = b.id
      WHERE b.id = ?
      GROUP BY b.id
    `).get(req.params.id);

    if (!batchRow) return res.status(404).json({ error: 'Batch not found' });

    const days = daysToExpiry(batchRow.expiry_date);
    const batch = { ...batchRow, days_to_expiry: days, tier: getTier(days) };

    const positions = db.prepare(`
      SELECT
        ip.quantity, ip.avg_daily_sales,
        s.id as stockist_id, s.name as stockist_name,
        s.city, s.state, s.region, s.risk_score
      FROM inventory_positions ip
      JOIN stockists s ON ip.stockist_id = s.id
      WHERE ip.batch_id = ?
      ORDER BY ip.quantity DESC
    `).all(req.params.id);

    const stockists = positions.map(p => {
      const doh = p.avg_daily_sales > 0 ? p.quantity / p.avg_daily_sales : Infinity;
      const projected = Math.max(0, p.quantity - p.avg_daily_sales * days);
      return {
        ...p,
        days_on_hand: Math.round(doh),
        can_sell_before_expiry: doh <= days,
        projected_unsold: Math.round(projected)
      };
    });

    res.json({ batch, stockists });
  } finally {
    db.close();
  }
});

// ── Stockists List ────────────────────────────────────────────────────────────

app.get('/api/stockists', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare(`
      SELECT
        s.*,
        COUNT(DISTINCT CASE
          WHEN b.expiry_date <= date('now', '+270 days') THEN b.id
        END) as batches_at_risk,
        COALESCE(SUM(CASE
          WHEN b.expiry_date <= date('now', '+270 days') THEN ip.quantity ELSE 0
        END), 0) as total_qty_at_risk,
        COALESCE(SUM(CASE
          WHEN b.expiry_date <= date('now', '+270 days')
          THEN CAST(ip.quantity AS REAL) * p.trade_price ELSE 0
        END), 0) as risk_value,
        MAX(CASE
          WHEN p.cold_chain = 1 AND b.expiry_date <= date('now', '+270 days') THEN 1 ELSE 0
        END) as has_cold_chain_risk
      FROM stockists s
      LEFT JOIN inventory_positions ip ON ip.stockist_id = s.id
      LEFT JOIN batches b ON ip.batch_id = b.id
      LEFT JOIN products p ON b.product_id = p.id
      GROUP BY s.id
      ORDER BY s.risk_score DESC
    `).all();

    res.json(rows);
  } finally {
    db.close();
  }
});

// ── Stockists Geo (map data with min days to expiry) ──────────────────────────

app.get('/api/stockists/geo', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare(`
      SELECT
        s.id,
        s.name,
        s.city,
        s.state,
        s.region,
        s.lat,
        s.lng,
        s.risk_score,
        COUNT(DISTINCT CASE
          WHEN b.expiry_date <= date('now', '+90 days') THEN b.id
        END) AS batches_at_risk,
        MIN(CASE
          WHEN ip.batch_id IS NOT NULL THEN CAST(julianday(b.expiry_date) - julianday('now') AS INTEGER)
        END) AS min_days_to_expiry,
        COALESCE(SUM(CASE
          WHEN b.expiry_date <= date('now', '+90 days')
          THEN CAST(ip.quantity AS REAL) * p.trade_price ELSE 0
        END), 0) AS risk_value
      FROM stockists s
      LEFT JOIN inventory_positions ip ON ip.stockist_id = s.id
      LEFT JOIN batches b ON ip.batch_id = b.id
      LEFT JOIN products p ON b.product_id = p.id
      GROUP BY s.id
      ORDER BY s.risk_score DESC
    `).all();

    res.json({ stockists: rows });
  } finally {
    db.close();
  }
});

// ── Stockist Detail ───────────────────────────────────────────────────────────

app.get('/api/stockists/:id', (req, res) => {
  const db = getDB();
  try {
    const stockist = db.prepare('SELECT * FROM stockists WHERE id = ?').get(req.params.id);
    if (!stockist) return res.status(404).json({ error: 'Stockist not found' });

    const positions = db.prepare(`
      SELECT
        ip.quantity, ip.avg_daily_sales,
        b.id as batch_id, b.batch_number, b.expiry_date,
        p.name as product_name, p.therapy_area, p.cold_chain, p.trade_price
      FROM inventory_positions ip
      JOIN batches b ON ip.batch_id = b.id
      JOIN products p ON b.product_id = p.id
      WHERE ip.stockist_id = ?
      ORDER BY b.expiry_date ASC
    `).all(req.params.id);

    const inventory = positions.map(p => {
      const days = daysToExpiry(p.expiry_date);
      return { ...p, days_to_expiry: days, tier: getTier(days) };
    });

    res.json({ stockist, inventory });
  } finally {
    db.close();
  }
});

// ── Regions Summary ───────────────────────────────────────────────────────────

app.get('/api/regions/summary', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare(`
      SELECT
        s.region,
        COUNT(DISTINCT CASE WHEN b.expiry_date <= date('now', '+90 days') THEN b.id END) as critical_batches,
        COUNT(DISTINCT CASE
          WHEN b.expiry_date > date('now', '+90 days') AND b.expiry_date <= date('now', '+270 days')
          THEN b.id END) as warning_batches,
        COALESCE(SUM(CASE
          WHEN b.expiry_date <= date('now', '+270 days') THEN ip.quantity ELSE 0
        END), 0) as total_qty_at_risk,
        COALESCE(SUM(CASE
          WHEN b.expiry_date <= date('now', '+270 days')
          THEN CAST(ip.quantity AS REAL) * p.trade_price ELSE 0
        END), 0) as risk_value
      FROM stockists s
      LEFT JOIN inventory_positions ip ON ip.stockist_id = s.id
      LEFT JOIN batches b ON ip.batch_id = b.id
      LEFT JOIN products p ON b.product_id = p.id
      GROUP BY s.region
      ORDER BY risk_value DESC
    `).all();

    res.json(rows);
  } finally {
    db.close();
  }
});

// ── Chart: Expiry Timeline ────────────────────────────────────────────────────

app.get('/api/charts/expiry-timeline', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare(`
      SELECT
        CAST((julianday(b.expiry_date) - julianday('now')) / 7 AS INTEGER) as week_index,
        CASE
          WHEN b.expiry_date <= date('now', '+90 days') THEN 'critical'
          WHEN b.expiry_date <= date('now', '+270 days') THEN 'warning'
          ELSE 'watch'
        END as tier,
        COALESCE(SUM(ip.quantity), 0) as total_qty
      FROM batches b
      JOIN inventory_positions ip ON ip.batch_id = b.id
      WHERE b.expiry_date BETWEEN date('now') AND date('now', '+364 days')
      GROUP BY week_index, tier
      ORDER BY week_index
    `).all();

    const WEEKS = 52;
    const labels = Array.from({ length: WEEKS }, (_, i) => `Wk ${i + 1}`);
    const critical = new Array(WEEKS).fill(0);
    const warning  = new Array(WEEKS).fill(0);
    const watch    = new Array(WEEKS).fill(0);

    for (const row of rows) {
      const idx = Math.max(0, Math.min(WEEKS - 1, row.week_index));
      if (row.tier === 'critical') critical[idx] += row.total_qty;
      else if (row.tier === 'warning') warning[idx] += row.total_qty;
      else watch[idx] += row.total_qty;
    }

    res.json({ labels, datasets: { critical, warning, watch } });
  } finally {
    db.close();
  }
});

// ── Chart: Therapy Risk ───────────────────────────────────────────────────────

app.get('/api/charts/therapy-risk', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare(`
      SELECT
        p.therapy_area,
        COALESCE(SUM(CAST(ip.quantity AS REAL) * p.trade_price), 0) as risk_value
      FROM batches b
      JOIN products p ON b.product_id = p.id
      JOIN inventory_positions ip ON ip.batch_id = b.id
      WHERE b.expiry_date <= date('now', '+270 days')
      GROUP BY p.therapy_area
      ORDER BY risk_value DESC
      LIMIT 6
    `).all();

    res.json(rows);
  } finally {
    db.close();
  }
});

// ── Chart: Region Heatmap ─────────────────────────────────────────────────────

app.get('/api/charts/region-heatmap', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare(`
      SELECT
        s.region,
        CASE
          WHEN b.expiry_date <= date('now', '+90 days') THEN 'critical'
          WHEN b.expiry_date <= date('now', '+270 days') THEN 'warning'
          WHEN b.expiry_date <= date('now', '+365 days') THEN 'watch'
          ELSE 'healthy'
        END as tier,
        COUNT(DISTINCT b.id) as batch_count
      FROM batches b
      JOIN inventory_positions ip ON ip.batch_id = b.id
      JOIN stockists s ON ip.stockist_id = s.id
      GROUP BY s.region, tier
      ORDER BY s.region
    `).all();

    res.json(rows);
  } finally {
    db.close();
  }
});

// ── AI Query ──────────────────────────────────────────────────────────────────

app.post('/api/ai/query', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.json({
      reply: 'AI assistant requires an OpenAI API key. Add `OPENAI_API_KEY=your-key` to your `.env` file and restart the server.'
    });
  }

  try {
    const { message, history = [] } = req.body;
    const OpenAI = require('openai');
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const db = getDB();
    let context = '';
    try {
      const atRisk = db.prepare(`
        SELECT
          b.batch_number, p.name as product_name, p.therapy_area, p.cold_chain,
          b.expiry_date,
          CAST((julianday(b.expiry_date) - julianday('now')) AS INTEGER) as days_left,
          s.name as stockist_name, s.region, s.state,
          ip.quantity
        FROM batches b
        JOIN products p ON b.product_id = p.id
        JOIN inventory_positions ip ON ip.batch_id = b.id
        JOIN stockists s ON ip.stockist_id = s.id
        WHERE b.expiry_date <= date('now', '+270 days')
        ORDER BY b.expiry_date ASC
      `).all();

      const stockistRisks = db.prepare(`
        SELECT name, region, state, risk_score, return_rate
        FROM stockists ORDER BY risk_score DESC LIMIT 10
      `).all();

      context = 'AT-RISK INVENTORY:\n';
      for (const r of atRisk) {
        const tier = getBatchTier(r.days_left).tier;
        context += `- ${r.batch_number} (${r.product_name}, ${r.therapy_area})${r.cold_chain ? ' ❄' : ''}: ` +
                   `${r.days_left}d left [${tier}], ${r.quantity} units @ ${r.stockist_name} (${r.region}, ${r.state})\n`;
      }

      context += '\nSTOCKIST RISK PROFILES:\n';
      for (const s of stockistRisks) {
        context += `- ${s.name} (${s.state}): Risk ${s.risk_score}/100, Return Rate ${s.return_rate}%\n`;
      }
    } finally {
      db.close();
    }

    const systemPrompt = `You are an intelligent assistant for a pharma inventory management system.
You help supply chain managers understand expiry risks and take corrective actions.
Answer questions concisely. When recommending actions, be specific (which batch, which stockist, what to do).
Always mention financial impact when relevant.
Keep responses under 200 words unless a detailed table is requested.
Format lists with bullet points using "-" and bold key info with **text**.

Here is the current inventory data:
${context}`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: message }
      ],
      max_tokens: 600
    });

    res.json({ reply: completion.choices[0].message.content });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Therapy Areas (for filter dropdown) ──────────────────────────────────────

app.get('/api/therapy-areas', (req, res) => {
  const db = getDB();
  try {
    const rows = db.prepare('SELECT DISTINCT therapy_area FROM products ORDER BY therapy_area').all();
    res.json(rows.map(r => r.therapy_area));
  } finally {
    db.close();
  }
});

// ── New Module Routes ─────────────────────────────────────────────────────────
const redistributionRoutes = require('./routes/redistribution');
const reportsRoutes        = require('./routes/reports');
const replenishmentRoutes  = require('./routes/replenishment');
const alertsRoutes         = require('./routes/alerts');
const digestRoutes         = require('./routes/digest');
const tasksRoutes          = require('./routes/tasks');

app.use('/api/redistribution', redistributionRoutes);
app.use('/api/reports',        reportsRoutes);
app.use('/api/replenishment',  replenishmentRoutes);
app.use('/api/alerts',         alertsRoutes);
app.use('/api/digest',         digestRoutes);
app.use('/api/tasks',          tasksRoutes);

// ── Task Assignee Recipients ─────────────────────────────────────────────────
app.get('/api/alert-recipients', (req, res) => {
  try {
    const db = require('./db');
    const rows = db.prepare('SELECT id, name, role, email, phone FROM alert_users WHERE active = 1 ORDER BY name').all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Demo Data Seeder (new module tables) ─────────────────────────────────────
app.post('/api/demo/seed', (req, res) => {
  try {
    const db = require('./db');

    // Clear existing demo data
    db.exec('DELETE FROM write_off_records; DELETE FROM alert_users; DELETE FROM digest_subscribers; DELETE FROM alert_log; DELETE FROM transfer_requests;');

    // Add extra inventory positions to generate redistribution recommendations
    try {
      db.prepare("INSERT OR IGNORE INTO inventory_positions (batch_id, stockist_id, quantity, avg_daily_sales) VALUES ('B001','S006',15,9.5)").run();
      db.prepare("INSERT OR IGNORE INTO inventory_positions (batch_id, stockist_id, quantity, avg_daily_sales) VALUES ('B003','S013',20,8.0)").run();
      db.prepare("INSERT OR IGNORE INTO inventory_positions (batch_id, stockist_id, quantity, avg_daily_sales) VALUES ('B001','S015',10,7.0)").run();
    } catch(_) {}

    // Seed write-off records (past months)
    const woInsert = db.prepare(`
      INSERT INTO write_off_records (batch_id, stockist_id, product_id, quantity, trade_price, write_off_value, write_off_date, region, therapy_area, notes)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `);
    const writeOffs = [
      ['B001', 'S004', 'P001', 180, 42.50, 7650.00,  '2026-03-15', 'South',     'Diabetology',        'Batch not moving — chronic segment slowdown'],
      ['B003', 'S007', 'P003', 120, 68.00, 8160.00,  '2026-04-10', 'East',      'Cardiology',         'Late detection — MR territory reassignment'],
      ['B005', 'S004', 'P007', 5,   4200.00,21000.00,'2026-06-16', 'South',     'Oncology',           'Cold chain batch expired — immediate write-off'],
      ['B002', 'S002', 'P002', 45,  285.00, 12825.00,'2026-05-20', 'North',     'Diabetology',        'Cold chain logistics failure'],
      ['B004', 'S006', 'P008', 10,  1850.00,18500.00,'2026-02-28', 'South',     'Oncology',           'Low institutional demand this quarter'],
    ];
    for (const wo of writeOffs) woInsert.run(...wo);

    // Seed alert users
    const auInsert = db.prepare('INSERT INTO alert_users (name,phone,role,territory,whatsapp,sms_fallback) VALUES (?,?,?,?,?,?)');
    auInsert.run('Rahul Sharma', '919876543210', 'mr',      'S001,S002,S003', 1, 0);
    auInsert.run('Priya Nair',   '919765432109', 'asm',     'S004,S005,S006', 1, 1);
    auInsert.run('Vikram Patel', '919654321098', 'manager', '',               1, 0);

    // Seed digest subscribers
    const dsInsert = db.prepare('INSERT INTO digest_subscribers (name,email,role,region) VALUES (?,?,?,?)');
    dsInsert.run('Anand Kumar',  'anand@ekfrazo.in',  'national',     '');
    dsInsert.run('Sneha Reddy',  'sneha@ekfrazo.in',  'rsm',          'South');
    dsInsert.run('Ravi Mehta',   'ravi@ekfrazo.in',   'brand_manager','');

    res.json({ success: true, message: 'Demo data seeded for all new modules' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Check if database has seed data
app.get('/api/status', (req, res) => {
  try {
    const db = require('./db');
    const productCount = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
    const hasNewData = db.prepare('SELECT COUNT(*) as c FROM write_off_records').get().c;
    res.json({ seeded: productCount > 0, hasModuleData: hasNewData > 0, productCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Cron Jobs ─────────────────────────────────────────────────────────────────
require('./cron/alertCron');
require('./cron/digestCron');

// ── Serve React build in production ──────────────────────────────────────────
const clientDist = path.join(__dirname, 'client', 'dist');
if (require('fs').existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  // Dev fallback: serve old vanilla SPA
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`\n  Near-Expiry Intelligence running at http://localhost:${PORT}\n`);
});
