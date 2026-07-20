const { CLIENT_CONFIG } = require('../config');

const TASK_TYPE_LABELS = {
  redistribution:  'Initiate Redistribution',
  return:          'Arrange Return to C&F',
  scheme:          'Launch Clearance Scheme',
  stockist_visit:  'Schedule Stockist Visit',
  escalation:      'Escalate to NSM',
};

async function sendTaskEmail(assignee, batch, taskType, dueDate, notes) {
  const typeLabel = TASK_TYPE_LABELS[taskType] || taskType;

  const urgencyColor = batch.days_remaining < 45 ? '#7B0000' :
                       batch.days_remaining < 90 ? '#D32F2F' : '#FF9800';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden">
      <div style="background:#1e3a5f;color:white;padding:20px 24px">
        <h2 style="margin:0;font-size:18px">⚠️ Action Task Created</h2>
        <p style="margin:4px 0 0;font-size:13px;opacity:0.8">Near-Expiry Intelligence · ${CLIENT_CONFIG.name}</p>
      </div>
      <div style="background:#fff8e1;padding:14px 24px;border-left:4px solid ${urgencyColor}">
        <strong style="font-size:15px">${batch.product_name}</strong> &nbsp;·&nbsp; Batch ${batch.batch_no}<br/>
        <span style="color:${urgencyColor};font-weight:bold;font-size:16px">${Math.abs(batch.days_remaining)} days to expiry</span>
        &nbsp;&nbsp;Risk Value: <strong>₹${batch.risk_value}</strong>
      </div>
      <div style="padding:20px 24px">
        <p><strong>Task:</strong> ${typeLabel}</p>
        <p><strong>Due by:</strong> ${dueDate}</p>
        <p><strong>Assigned to:</strong> ${assignee.name} (${assignee.role})</p>
        ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
      </div>
      <div style="background:#f5f5f5;padding:16px 24px;text-align:center">
        <a href="${process.env.APP_URL || 'http://localhost:3000'}/batches?batchId=${batch.batch_no}"
           style="background:#1e3a5f;color:white;padding:10px 24px;border-radius:6px;text-decoration:none;font-weight:600">
          View Batch in Dashboard →
        </a>
      </div>
    </div>
  `;

  if (!process.env.DIGEST_EMAIL_FROM || !process.env.DIGEST_EMAIL_PASSWORD) {
    console.log(`[Task Email:Simulated] → ${assignee.email}: ${typeLabel} for ${batch.product_name} (${batch.batch_no})`);
    return { simulated: true };
  }

  const nodemailer = require('nodemailer');
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.DIGEST_EMAIL_FROM, pass: process.env.DIGEST_EMAIL_PASSWORD }
  });

  return transporter.sendMail({
    from: `"Near-Expiry Intelligence" <${process.env.DIGEST_EMAIL_FROM}>`,
    to: assignee.email,
    subject: `⚠️ Task Assigned: ${batch.product_name} — ${Math.abs(batch.days_remaining)}d to expiry`,
    html
  });
}

module.exports = { sendTaskEmail, TASK_TYPE_LABELS };
