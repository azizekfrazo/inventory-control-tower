const db = require('../db');
const { CLIENT_CONFIG } = require('../config');

async function buildDigestData(region) {
  const rf = region ? `AND s.region = '${region.replace(/'/g, "''")}'` : '';

  const criticalBatches = db.prepare(`
    SELECT b.batch_number, p.name as product_name, p.therapy_area,
           COUNT(DISTINCT i.stockist_id) as stockist_count,
           SUM(i.quantity) as total_qty,
           SUM(i.quantity * p.trade_price) as risk_value_inr,
           CAST(ROUND(julianday(b.expiry_date) - julianday('now')) AS INTEGER) as dte
    FROM inventory_positions i
    JOIN batches b ON i.batch_id = b.id
    JOIN products p ON b.product_id = p.id
    JOIN stockists s ON i.stockist_id = s.id
    WHERE julianday(b.expiry_date) - julianday('now') <= 90 AND i.quantity > 0 ${rf}
    GROUP BY b.id ORDER BY risk_value_inr DESC LIMIT 5
  `).all();

  const weeklyStats = db.prepare(`
    SELECT
      COUNT(DISTINCT CASE WHEN julianday(b.expiry_date)-julianday('now')<=90 THEN b.id END) as critical_count,
      COUNT(DISTINCT CASE WHEN julianday(b.expiry_date)-julianday('now')<=270 THEN b.id END) as warning_count,
      SUM(CASE WHEN julianday(b.expiry_date)-julianday('now')<=270 THEN i.quantity*p.trade_price ELSE 0 END) as total_at_risk_inr
    FROM inventory_positions i
    JOIN batches b ON i.batch_id = b.id
    JOIN products p ON b.product_id = p.id
    JOIN stockists s ON i.stockist_id = s.id
    WHERE i.quantity > 0 ${rf}
  `).get();

  const highRiskStockists = db.prepare(`
    SELECT s.name, s.region, s.city,
           COUNT(DISTINCT b.id) as critical_batch_count,
           SUM(i.quantity * p.trade_price) as exposure_inr
    FROM inventory_positions i
    JOIN batches b ON i.batch_id = b.id
    JOIN products p ON b.product_id = p.id
    JOIN stockists s ON i.stockist_id = s.id
    WHERE julianday(b.expiry_date)-julianday('now')<=90 AND i.quantity>0 ${rf}
    GROUP BY s.id ORDER BY exposure_inr DESC LIMIT 3
  `).all();

  return { criticalBatches, weeklyStats, highRiskStockists };
}

async function generateNarrative(data) {
  if (!process.env.OPENAI_API_KEY) {
    const exp = ((data.weeklyStats.total_at_risk_inr || 0) / 100000).toFixed(1);
    return `• ${data.weeklyStats.critical_count} critical batches (≤30d) require immediate action — redistribution or write-off decisions needed this week.\n• Total at-risk financial exposure stands at ₹${exp}L across ≤60d inventory tiers.\n• ${data.highRiskStockists[0] ? `${data.highRiskStockists[0].name} (${data.highRiskStockists[0].city}) carries highest individual exposure` : 'Review stockist-level exposure reports'}.\n• Replenishment orders should be validated against current batch shelf-life before confirming POs.`;
  }
  const { OpenAI } = require('openai');
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const prompt = `You are a supply chain analyst for an Indian pharma company. Write exactly 4 bullet points (each starting with "•") summarizing this week's inventory risk. Max 2 sentences each. Be specific, actionable, and professional.\n\nData:\n- Critical batches (≤30d): ${data.weeklyStats.critical_count}\n- Warning batches (≤60d): ${data.weeklyStats.warning_count}\n- Total financial exposure: ₹${((data.weeklyStats.total_at_risk_inr || 0) / 100000).toFixed(1)}L\n- Top batch: ${data.criticalBatches[0]?.product_name} (${data.criticalBatches[0]?.dte}d left)\n- Top stockist exposure: ${data.highRiskStockists[0]?.name}, ${data.highRiskStockists[0]?.city}`;
  const r = await openai.chat.completions.create({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }], max_tokens: 400 });
  return r.choices[0].message.content;
}

function buildHtmlEmail(data, narrative, recipientName, period) {
  const bullets = narrative.split('\n').filter(l => l.trim().match(/^[•\-]/));
  const bulletHtml = bullets.map(b => `<li style="margin-bottom:10px;color:#c9d1d9;">${b.replace(/^[•\-]\s*/, '')}</li>`).join('');
  const batchRows = data.criticalBatches.map(b => `
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #30363d;color:#e6edf3;">${b.product_name}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #30363d;color:#8b949e;">${b.batch_number}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #30363d;color:#f85149;">${b.dte}d</td>
      <td style="padding:8px 12px;border-bottom:1px solid #30363d;color:#e6edf3;">${(b.total_qty || 0).toLocaleString()}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #30363d;color:#ffa657;">₹${((b.risk_value_inr || 0) / 100000).toFixed(1)}L</td>
    </tr>`).join('') || '<tr><td colspan="5" style="padding:12px;color:#8b949e;text-align:center;">No critical batches this period</td></tr>';

  return `<!DOCTYPE html><html><body style="background:#0d1117;margin:0;padding:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<div style="max-width:600px;margin:0 auto;background:#161b22;border:1px solid #30363d;border-radius:12px;overflow:hidden;">
<div style="background:linear-gradient(135deg,#0d1b2e,#1a2744);padding:28px 32px;border-bottom:1px solid #30363d;">
<div style="font-size:12px;color:#58a6ff;font-weight:600;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;">Weekly Intelligence Digest</div>
<h1 style="color:#e6edf3;font-size:20px;margin:0 0 6px;">Inventory Risk Summary</h1>
<div style="color:#8b949e;font-size:13px;">${period} · Hi ${recipientName} · ${CLIENT_CONFIG.name}</div>
</div>
<div style="display:flex;padding:20px 32px;gap:16px;border-bottom:1px solid #30363d;">
<div style="flex:1;background:#0d1117;border:1px solid #30363d;border-radius:8px;padding:14px;text-align:center;">
<div style="font-size:24px;font-weight:700;color:#f85149;">${data.weeklyStats.critical_count || 0}</div>
<div style="font-size:11px;color:#8b949e;margin-top:4px;">CRITICAL BATCHES</div>
</div>
<div style="flex:1;background:#0d1117;border:1px solid #30363d;border-radius:8px;padding:14px;text-align:center;">
<div style="font-size:24px;font-weight:700;color:#d29922;">${data.weeklyStats.warning_count || 0}</div>
<div style="font-size:11px;color:#8b949e;margin-top:4px;">WARNING BATCHES</div>
</div>
<div style="flex:1;background:#0d1117;border:1px solid #30363d;border-radius:8px;padding:14px;text-align:center;">
<div style="font-size:24px;font-weight:700;color:#ffa657;">₹${((data.weeklyStats.total_at_risk_inr || 0) / 100000).toFixed(1)}L</div>
<div style="font-size:11px;color:#8b949e;margin-top:4px;">TOTAL AT RISK</div>
</div>
</div>
<div style="padding:24px 32px;border-bottom:1px solid #30363d;">
<div style="font-size:11px;color:#8b949e;font-weight:600;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:14px;">🤖 AI Analysis</div>
<ul style="margin:0;padding-left:18px;">${bulletHtml || '<li style="color:#8b949e;">Analysis unavailable</li>'}</ul>
</div>
<div style="padding:24px 32px;border-bottom:1px solid #30363d;">
<div style="font-size:11px;color:#8b949e;font-weight:600;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:14px;">🔴 Top Critical Batches</div>
<table style="width:100%;border-collapse:collapse;font-size:13px;">
<thead><tr style="background:#0d1117;">
<th style="padding:8px 12px;text-align:left;color:#8b949e;font-weight:500;font-size:11px;">PRODUCT</th>
<th style="padding:8px 12px;text-align:left;color:#8b949e;font-weight:500;font-size:11px;">BATCH</th>
<th style="padding:8px 12px;text-align:left;color:#8b949e;font-weight:500;font-size:11px;">DTE</th>
<th style="padding:8px 12px;text-align:left;color:#8b949e;font-weight:500;font-size:11px;">QTY</th>
<th style="padding:8px 12px;text-align:left;color:#8b949e;font-weight:500;font-size:11px;">VALUE</th>
</tr></thead><tbody>${batchRows}</tbody></table>
</div>
<div style="padding:20px 32px;text-align:center;">
<a href="${process.env.APP_URL || 'http://localhost:3000'}" style="display:inline-block;background:#58a6ff;color:#0d1117;font-weight:600;font-size:13px;padding:10px 24px;border-radius:6px;text-decoration:none;">Open Near-Expiry Intelligence →</a>
<div style="margin-top:16px;font-size:11px;color:#8b949e;">Ekfrazo · Near-Expiry Intelligence</div>
</div>
</div>
</body></html>`;
}

async function sendWeeklyDigest() {
  const subscribers = db.prepare('SELECT * FROM digest_subscribers WHERE active=1').all();
  if (!subscribers.length) { console.log('[Digest] No active subscribers'); return; }

  if (!process.env.DIGEST_EMAIL_FROM || !process.env.DIGEST_EMAIL_PASSWORD) {
    console.log('[Digest] Email credentials not configured — simulating send');
    db.prepare("INSERT INTO digest_log (recipient_count, subject, status, error_msg) VALUES (?,?,?,?)")
      .run(subscribers.length, 'Weekly Inventory Risk Digest (simulated)', 'sent', 'Email credentials not configured — simulated run');
    return;
  }

  const nodemailer = require('nodemailer');
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.DIGEST_EMAIL_FROM, pass: process.env.DIGEST_EMAIL_PASSWORD }
  });

  const period = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  for (const sub of subscribers) {
    try {
      const data = await buildDigestData(sub.region || null);
      const narrative = await generateNarrative(data);
      const html = buildHtmlEmail(data, narrative, sub.name, period);
      await transporter.sendMail({
        from: `"Near-Expiry Intelligence" <${process.env.DIGEST_EMAIL_FROM}>`,
        to: sub.email,
        subject: `📊 Weekly Inventory Risk Digest – ${period}`,
        html
      });
      console.log(`[Digest] Sent to ${sub.email}`);
    } catch (err) {
      console.error(`[Digest] Failed for ${sub.email}:`, err.message);
    }
  }
  db.prepare("INSERT INTO digest_log (recipient_count, subject, status) VALUES (?,?,?)")
    .run(subscribers.length, `Weekly Inventory Risk Digest – ${period}`, 'sent');
}

module.exports = { sendWeeklyDigest, buildDigestData, generateNarrative, buildHtmlEmail };
