import { API_BASE } from './app.js';
import { showToast } from './redistribution.js';

let _currentTaskBatch = {};

export async function openTaskModal(batchId, batchNo, productName, daysRemaining, riskValue, stockistId) {
  _currentTaskBatch = { batchId, batchNo, productName, daysRemaining, riskValue, stockistId };

  document.getElementById('taskBatchContext').innerHTML = `
    <strong>${productName}</strong> · Batch ${batchNo}<br/>
    <span style="color:#d32f2f;font-weight:bold">${Math.abs(daysRemaining)} days to expiry</span>
    &nbsp;·&nbsp; Risk Value: ₹${riskValue}
  `;

  const due = new Date();
  due.setDate(due.getDate() + 3);
  document.getElementById('taskDueDate').value = due.toISOString().split('T')[0];

  const select = document.getElementById('taskAssignee');
  select.innerHTML = '<option>Loading…</option>';
  try {
    const recipients = await fetch(`${API_BASE}/api/alert-recipients`).then(r => r.json());
    select.innerHTML = recipients.map(r =>
      `<option value="${r.id}">${r.name} (${r.role})</option>`
    ).join('') || '<option value="">No recipients configured</option>';
  } catch (e) {
    select.innerHTML = '<option value="">Failed to load recipients</option>';
  }

  document.getElementById('createTaskModal').style.display = 'flex';
}

export function closeTaskModal() {
  document.getElementById('createTaskModal').style.display = 'none';
}

async function submitTask() {
  const payload = {
    batchId:       _currentTaskBatch.batchId,
    stockistId:    _currentTaskBatch.stockistId || null,
    taskType:      document.getElementById('taskType').value,
    assigneeId:    document.getElementById('taskAssignee').value,
    dueDate:       document.getElementById('taskDueDate').value,
    notes:         document.getElementById('taskNotes').value,
    sendEmail:     document.getElementById('taskSendEmail').checked,
    sendWhatsApp:  document.getElementById('taskSendWhatsApp').checked,
  };

  const btn = document.getElementById('taskModalSubmitBtn');
  btn.textContent = 'Creating...';
  btn.disabled = true;

  try {
    const resp = await fetch(`${API_BASE}/api/tasks/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await resp.json();
    if (result.success) {
      closeTaskModal();
      showToast('Task created and notification sent ✓', 'success');
    } else {
      showToast('Failed to create task. Check server logs.', 'error');
    }
  } catch (e) {
    showToast('Error: ' + e.message, 'error');
  } finally {
    btn.textContent = 'Create Task & Notify';
    btn.disabled = false;
  }
}

export function initTaskModal() {
  document.getElementById('taskModalCloseBtn')?.addEventListener('click', closeTaskModal);
  document.getElementById('taskModalCancelBtn')?.addEventListener('click', closeTaskModal);
  document.getElementById('taskModalSubmitBtn')?.addEventListener('click', submitTask);
  document.getElementById('createTaskModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'createTaskModal') closeTaskModal();
  });
}

// Expose for inline onclick="openTaskModal(...)" handlers rendered as HTML strings
window.openTaskModal = openTaskModal;
