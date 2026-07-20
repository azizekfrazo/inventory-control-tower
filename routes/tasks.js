const express = require('express');
const router = express.Router();
const db = require('../db');
const { sendTaskEmail, TASK_TYPE_LABELS } = require('../utils/mailer');
const { sendWhatsAppAlert } = require('../services/alertService');

function daysToExpiry(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((new Date(expiryDate) - today) / 86400000);
}

router.post('/create', async (req, res) => {
  try {
    const { batchId, taskType, assigneeId, dueDate, notes, sendEmail, sendWhatsApp, stockistId } = req.body;

    if (!batchId || !taskType) {
      return res.status(400).json({ success: false, error: 'batchId and taskType are required' });
    }

    db.prepare(`
      INSERT INTO tasks (batch_id, stockist_id, task_type, assignee_id, due_date, notes, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', datetime('now'))
    `).run(batchId, stockistId || null, taskType, assigneeId || null, dueDate || null, notes || null);

    const batchRow = db.prepare(`
      SELECT b.id, b.batch_number, b.expiry_date, p.name as product_name,
             COALESCE(SUM(CAST(ip.quantity AS REAL) * p.trade_price), 0) as risk_value
      FROM batches b
      JOIN products p ON b.product_id = p.id
      LEFT JOIN inventory_positions ip ON ip.batch_id = b.id
      WHERE b.id = ?
      GROUP BY b.id
    `).get(batchId);

    const assignee = assigneeId
      ? db.prepare('SELECT * FROM alert_users WHERE id = ?').get(assigneeId)
      : null;

    if (batchRow && assignee) {
      const batch = {
        product_name: batchRow.product_name,
        batch_no: batchRow.batch_number,
        days_remaining: daysToExpiry(batchRow.expiry_date),
        risk_value: Math.round(batchRow.risk_value)
      };

      if (sendEmail && assignee.email) {
        try { await sendTaskEmail(assignee, batch, taskType, dueDate, notes); }
        catch (e) { console.error('[Task Email] Failed:', e.message); }
      }
      if (sendWhatsApp && assignee.phone) {
        const typeLabel = TASK_TYPE_LABELS[taskType] || taskType;
        const message = `New task assigned: ${typeLabel} for ${batch.product_name} (Batch ${batch.batch_no}), ` +
                         `${Math.abs(batch.days_remaining)}d to expiry. Due ${dueDate || 'ASAP'}.`;
        try { await sendWhatsAppAlert(assignee.phone, message); }
        catch (e) { console.error('[Task WhatsApp] Failed:', e.message); }
      }
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
