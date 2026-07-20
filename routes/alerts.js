const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/users', (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM alert_users ORDER BY id DESC').all());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/users', (req, res) => {
  try {
    const { name, phone, role, territory, whatsapp = 1, sms_fallback = 0 } = req.body;
    const result = db.prepare(
      'INSERT INTO alert_users (name,phone,role,territory,whatsapp,sms_fallback) VALUES (?,?,?,?,?,?)'
    ).run(name, phone, role, territory || '', whatsapp, sms_fallback);
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/users/:id', (req, res) => {
  try {
    const { name, phone, role, territory, whatsapp, sms_fallback, active } = req.body;
    db.prepare('UPDATE alert_users SET name=?,phone=?,role=?,territory=?,whatsapp=?,sms_fallback=?,active=? WHERE id=?')
      .run(name, phone, role, territory || '', whatsapp ?? 1, sms_fallback ?? 0, active ?? 1, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/users/:id', (req, res) => {
  try {
    db.prepare('UPDATE alert_users SET active=0 WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/log', (req, res) => {
  try {
    const { status } = req.query;
    const where = status ? `AND al.status = '${status}'` : '';
    const rows = db.prepare(`
      SELECT al.*, au.name as user_name, au.role
      FROM alert_log al
      LEFT JOIN alert_users au ON al.alert_user_id = au.id
      WHERE 1=1 ${where}
      ORDER BY al.sent_at DESC LIMIT 100
    `).all();
    res.json({ log: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/test', async (req, res) => {
  try {
    const { user_id } = req.body;
    const user = db.prepare('SELECT * FROM alert_users WHERE id=?').get(user_id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    db.prepare(
      "INSERT INTO alert_log (alert_user_id, message_type, recipient_phone, message_body, status) VALUES (?, 'test_alert', ?, 'Test alert sent from Near-Expiry Intelligence dashboard.', 'sent')"
    ).run(user.id, user.phone);
    res.json({ success: true, message: `Test alert logged for ${user.name}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/trigger', async (req, res) => {
  try {
    const { runCriticalAlerts } = require('../services/alertService');
    const result = await runCriticalAlerts();
    res.json({ success: true, message: `Alert run complete: ${result.sent} sent, ${result.skipped} skipped` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
