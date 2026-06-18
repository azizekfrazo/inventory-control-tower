let cron;
try { cron = require('node-cron'); } catch (_) { console.warn('[AlertCron] node-cron not installed — skipping'); }

if (cron) {
  cron.schedule('30 2 * * *', async () => {
    console.log('[AlertCron] Running critical batch alerts…');
    try {
      const { runCriticalAlerts } = require('../services/alertService');
      const result = await runCriticalAlerts();
      console.log('[AlertCron] Done:', result);
    } catch (err) {
      console.error('[AlertCron] Error:', err.message);
    }
  });
  console.log('✓ Alert cron scheduled (daily 2:30 AM UTC)');
}
