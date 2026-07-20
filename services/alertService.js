const db = require('../db');

async function sendWhatsAppAlert(phone, message) {
  if (!process.env.MSG91_AUTH_KEY) {
    console.log(`[Alert:Simulated] → ${phone}: ${message.slice(0, 80)}…`);
    return { simulated: true };
  }
  const axios = require('axios');
  const response = await axios.post(
    'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/',
    {
      integrated_number: process.env.MSG91_INTEGRATED_NUMBER,
      content_type: 'template',
      payload: {
        to: phone,
        type: 'template',
        template: {
          name: process.env.MSG91_WHATSAPP_TEMPLATE_ID,
          language: { code: 'en' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: message }] }]
        }
      }
    },
    { headers: { authkey: process.env.MSG91_AUTH_KEY, 'Content-Type': 'application/json' } }
  );
  return response.data;
}

async function runCriticalAlerts(filterUserId = null) {
  const criticalBatches = db.prepare(`
    SELECT
      b.batch_number, b.expiry_date,
      p.name as product_name,
      s.id as stockist_id, s.name as stockist_name,
      ip.quantity,
      CAST(ROUND(julianday(b.expiry_date) - julianday('now')) AS INTEGER) as dte
    FROM inventory_positions ip
    JOIN batches b ON ip.batch_id = b.id
    JOIN products p ON b.product_id = p.id
    JOIN stockists s ON ip.stockist_id = s.id
    WHERE julianday(b.expiry_date) - julianday('now') <= 45 AND ip.quantity > 0
  `).all();

  if (!criticalBatches.length) return { sent: 0, skipped: 0 };

  const userSql = filterUserId
    ? `SELECT * FROM alert_users WHERE active=1 AND id=${filterUserId}`
    : 'SELECT * FROM alert_users WHERE active=1';
  const users = db.prepare(userSql).all();

  let sent = 0, skipped = 0;
  for (const user of users) {
    let relevant = criticalBatches;
    if (user.territory) {
      const ids = user.territory.split(',').map(s => s.trim());
      relevant = criticalBatches.filter(b => ids.includes(String(b.stockist_id)));
    }
    if (!relevant.length) { skipped++; continue; }

    if (!filterUserId) {
      const recent = db.prepare(
        "SELECT id FROM alert_log WHERE alert_user_id=? AND message_type='critical_batch' AND sent_at > datetime('now','-24 hours') AND status!='failed'"
      ).get(user.id);
      if (recent) { skipped++; continue; }
    }

    const lines = relevant.slice(0, 3).map(b =>
      `• ${b.product_name} (${b.batch_number}) – ${b.quantity} units @ ${b.stockist_name}, ${b.dte}d left`
    ).join('\n');
    const more = relevant.length > 3 ? `\n+${relevant.length - 3} more batches` : '';
    const message = `⚠️ CRITICAL EXPIRY ALERT\n\nHi ${user.name},\n\n${lines}${more}\n\nLog in to take action now.`;

    try {
      const result = await sendWhatsAppAlert(user.phone, message);
      db.prepare(
        "INSERT INTO alert_log (alert_user_id, message_type, recipient_phone, batch_ids, message_body, status, provider_message_id) VALUES (?,?,?,?,?,?,?)"
      ).run(user.id, 'critical_batch', user.phone,
        JSON.stringify(relevant.map(b => b.batch_number)),
        message, 'sent', result?.simulated ? 'sim' : (result?.data?.id || ''));
      sent++;
    } catch (err) {
      console.error(`[Alert] Failed for ${user.name}:`, err.message);
      db.prepare(
        "INSERT INTO alert_log (alert_user_id, message_type, recipient_phone, message_body, status) VALUES (?,?,?,?,?)"
      ).run(user.id, 'critical_batch', user.phone, message, 'failed');
    }
  }
  return { sent, skipped };
}

module.exports = { runCriticalAlerts, sendWhatsAppAlert };
