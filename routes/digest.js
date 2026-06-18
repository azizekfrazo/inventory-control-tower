const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/subscribers', (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM digest_subscribers ORDER BY id DESC').all());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/subscribers', (req, res) => {
  try {
    const { name, email, role, region } = req.body;
    const result = db.prepare('INSERT INTO digest_subscribers (name,email,role,region) VALUES (?,?,?,?)')
      .run(name, email, role, region || '');
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'Email already exists' });
    res.status(500).json({ error: err.message });
  }
});

router.put('/subscribers/:id', (req, res) => {
  try {
    const { name, email, role, region, active } = req.body;
    db.prepare('UPDATE digest_subscribers SET name=?,email=?,role=?,region=?,active=? WHERE id=?')
      .run(name, email, role, region || '', active ?? 1, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/subscribers/:id', (req, res) => {
  try {
    db.prepare('UPDATE digest_subscribers SET active=0 WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/log', (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM digest_log ORDER BY sent_at DESC').all());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/preview', async (req, res) => {
  try {
    const { subscriber_id } = req.body;
    const sub = db.prepare('SELECT * FROM digest_subscribers WHERE id=?').get(subscriber_id);
    if (!sub) return res.status(404).json({ error: 'Subscriber not found' });
    const { buildDigestData, buildHtmlEmail } = require('../services/digestService');
    const data = await buildDigestData(sub.region || null);
    const narrative = '• Critical batches need immediate redistribution or write-off action.\n• Review financial exposure before end of period.\n• High-risk stockists should be prioritized for field visits.\n• Replenishment orders should factor near-expiry stock first.';
    const html = buildHtmlEmail(data, narrative, sub.name, 'Preview');
    res.json({ html });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/send-now', async (req, res) => {
  try {
    const { sendWeeklyDigest } = require('../services/digestService');
    await sendWeeklyDigest();
    res.json({ success: true, message: 'Digest send triggered' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
