let cron;
try { cron = require('node-cron'); } catch (_) { console.warn('[DigestCron] node-cron not installed — skipping'); }

if (cron) {
  cron.schedule('30 1 * * 1', async () => {
    console.log('[DigestCron] Sending weekly digest…');
    try {
      const { sendWeeklyDigest } = require('../services/digestService');
      await sendWeeklyDigest();
      console.log('[DigestCron] Done.');
    } catch (err) {
      console.error('[DigestCron] Error:', err.message);
    }
  });
  console.log('✓ Digest cron scheduled (Mondays 1:30 AM UTC)');
}
