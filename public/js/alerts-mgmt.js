import { API_BASE } from './app.js';
import { showToast } from './redistribution.js';

export async function renderAlerts(container) {
  container.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';
  try {
    const [users, { log }] = await Promise.all([
      fetch(`${API_BASE}/api/alerts/users`).then(r => r.json()),
      fetch(`${API_BASE}/api/alerts/log`).then(r => r.json())
    ]);
    container.innerHTML = buildUI(users, log);
    bindEvents(container, users);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load alert management: ${err.message}</div>`;
  }
}

function buildUI(users, log) {
  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px">
      <div>
        <div style="font-size:15px;font-weight:500;color:var(--text-primary)">Alert Management</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:2px">Manage WhatsApp/SMS alert recipients and view send history</div>
      </div>
      <div style="display:flex;gap:10px">
        <button class="btn-action" id="btn-trigger" style="background:rgba(239,68,68,0.1);border-color:rgba(239,68,68,0.3);color:var(--critical)">⚡ Trigger Alert Run</button>
        <button class="btn-action" id="btn-add-user">+ Add Recipient</button>
      </div>
    </div>

    <div style="margin-bottom:24px">
      <div class="section-header" style="margin-bottom:12px">
        <span class="section-title">Alert Recipients</span>
        <span style="font-size:12px;color:var(--text-muted)">${users.filter(u => u.active).length} active</span>
      </div>
      <div class="table-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Territory</th><th>WhatsApp</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="users-tbody">
              ${users.map(u => userRow(u)).join('')}
            </tbody>
          </table>
        </div>
      </div>
      ${!users.length ? '<div class="empty-state">No alert recipients configured. Add one to get started.</div>' : ''}
    </div>

    <div style="margin-bottom:24px">
      <div class="section-header" style="margin-bottom:12px">
        <span class="section-title">Alert Log</span>
        <div style="display:flex;gap:8px">
          <button class="filter-toggle active" data-log-filter="">All</button>
          <button class="filter-toggle" data-log-filter="sent">Sent</button>
          <button class="filter-toggle" data-log-filter="failed">Failed</button>
        </div>
      </div>
      <div class="table-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Sent At</th><th>Recipient</th><th>Role</th><th>Type</th><th>Phone</th><th>Status</th><th>Preview</th></tr></thead>
            <tbody id="log-tbody">
              ${log.map(l => logRow(l)).join('')}
            </tbody>
          </table>
        </div>
      </div>
      ${!log.length ? '<div class="empty-state">No alerts sent yet. Trigger an alert run or add recipients to get started.</div>' : ''}
    </div>

    ${userModalHTML()}
  `;
}

function userRow(u) {
  return `
    <tr data-id="${u.id}">
      <td class="col-primary">${u.name}</td>
      <td class="font-mono" style="font-size:12px">${u.phone}</td>
      <td><span style="font-size:11px;padding:2px 7px;border-radius:4px;background:var(--accent-muted);color:var(--accent);text-transform:uppercase">${u.role}</span></td>
      <td style="color:var(--text-muted);font-size:12px;max-width:180px;overflow:hidden;text-overflow:ellipsis">${u.territory || '—'}</td>
      <td>${u.whatsapp ? '<span style="color:var(--healthy)">✓ On</span>' : '<span style="color:var(--text-muted)">Off</span>'}</td>
      <td>${u.active ? '<span style="color:var(--healthy)">Active</span>' : '<span style="color:var(--text-muted)">Inactive</span>'}</td>
      <td style="display:flex;gap:6px">
        <button class="btn-action btn-test-alert" data-id="${u.id}" data-name="${u.name}" style="font-size:11px;padding:3px 8px">Test</button>
        <button class="btn-action btn-edit-user" data-id="${u.id}" style="font-size:11px;padding:3px 8px">Edit</button>
        <button class="btn-del-user" data-id="${u.id}" style="font-size:11px;padding:3px 8px;border-radius:4px;border:1px solid rgba(239,68,68,0.3);background:rgba(239,68,68,0.08);color:var(--critical);cursor:pointer">Remove</button>
      </td>
    </tr>`;
}

function logRow(l) {
  const statusColor = l.status === 'sent' ? 'var(--healthy)' : 'var(--critical)';
  const statusBg = l.status === 'sent' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
  return `
    <tr>
      <td style="color:var(--text-muted);font-size:12px">${(l.sent_at || '').replace('T', ' ').slice(0, 16)}</td>
      <td class="col-primary">${l.user_name || '—'}</td>
      <td style="color:var(--text-muted);font-size:12px;text-transform:uppercase">${l.role || '—'}</td>
      <td><span style="font-size:11px;padding:2px 6px;border-radius:4px;background:var(--accent-muted);color:var(--accent)">${l.message_type || '—'}</span></td>
      <td class="font-mono" style="font-size:12px">${l.recipient_phone || '—'}</td>
      <td><span style="font-size:10px;padding:2px 7px;border-radius:4px;color:${statusColor};background:${statusBg};font-family:'DM Mono',monospace;font-weight:600">${(l.status || '').toUpperCase()}</span></td>
      <td style="color:var(--text-muted);font-size:12px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${l.message_body || ''}">${(l.message_body || '').slice(0, 50)}${l.message_body && l.message_body.length > 50 ? '…' : ''}</td>
    </tr>`;
}

function userModalHTML() {
  return `
    <div id="user-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:1000;align-items:center;justify-content:center">
      <div style="background:var(--bg-surface);border:1px solid var(--bg-border);border-radius:10px;padding:28px;width:440px;max-width:90vw">
        <div style="font-size:15px;font-weight:500;color:var(--text-primary);margin-bottom:20px" id="modal-title">Add Recipient</div>
        <input type="hidden" id="user-id">
        <div class="form-group"><label class="form-label">Name *</label><input id="u-name" class="form-input" placeholder="Full name"></div>
        <div class="form-group"><label class="form-label">Phone (91XXXXXXXXXX) *</label><input id="u-phone" class="form-input" placeholder="91XXXXXXXXXX"></div>
        <div class="form-group"><label class="form-label">Role *</label>
          <select id="u-role" class="form-input">
            <option value="mr">MR</option><option value="asm">ASM</option>
            <option value="rsm">RSM</option><option value="manager">Manager</option>
          </select>
        </div>
        <div class="form-group"><label class="form-label">Territory (comma-separated stockist IDs)</label>
          <input id="u-territory" class="form-input" placeholder="e.g. S001,S002,S003">
        </div>
        <div style="display:flex;gap:16px;margin-bottom:16px">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-secondary);cursor:pointer">
            <input type="checkbox" id="u-whatsapp" checked> WhatsApp alerts
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-secondary);cursor:pointer">
            <input type="checkbox" id="u-sms"> SMS fallback
          </label>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button onclick="document.getElementById('user-modal').style.display='none'" style="font-size:13px;color:var(--text-muted);padding:7px 16px;border-radius:5px;border:1px solid var(--bg-border);background:var(--bg-surface-2);cursor:pointer">Cancel</button>
          <button id="user-save" class="btn-action">Save Recipient</button>
        </div>
      </div>
    </div>`;
}

function bindEvents(container, users) {
  document.getElementById('btn-add-user')?.addEventListener('click', () => openUserModal());
  document.getElementById('btn-trigger')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-trigger');
    btn.textContent = 'Running…';
    btn.disabled = true;
    const result = await fetch('/api/alerts/trigger', { method: 'POST', headers: { 'Content-Type': 'application/json' } }).then(r => r.json());
    showToast(result.message || 'Alert run complete', result.success ? 'success' : 'error');
    btn.textContent = '⚡ Trigger Alert Run';
    btn.disabled = false;
    setTimeout(() => renderAlerts(container), 1000);
  });

  container.querySelectorAll('[data-log-filter]').forEach(btn => {
    btn.addEventListener('click', async () => {
      container.querySelectorAll('[data-log-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const status = btn.dataset.logFilter;
      const url = status ? `/api/alerts/log?status=${status}` : '/api/alerts/log';
      const { log } = await fetch(url).then(r => r.json());
      document.getElementById('log-tbody').innerHTML = log.map(l => logRow(l)).join('');
    });
  });

  container.querySelectorAll('.btn-test-alert').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.textContent = 'Sending…';
      const result = await fetch('/api/alerts/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: btn.dataset.id })
      }).then(r => r.json());
      showToast(result.message || result.error, result.success ? 'success' : 'error');
      btn.textContent = 'Test';
      setTimeout(() => renderAlerts(container), 800);
    });
  });

  container.querySelectorAll('.btn-edit-user').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = users.find(x => String(x.id) === btn.dataset.id);
      if (u) openUserModal(u);
    });
  });

  container.querySelectorAll('.btn-del-user').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this recipient?')) return;
      await fetch(`/api/alerts/users/${btn.dataset.id}`, { method: 'DELETE' });
      showToast('Recipient removed', 'warning');
      renderAlerts(container);
    });
  });

  document.getElementById('user-save')?.addEventListener('click', async () => {
    const id = document.getElementById('user-id').value;
    const body = {
      name: document.getElementById('u-name').value,
      phone: document.getElementById('u-phone').value,
      role: document.getElementById('u-role').value,
      territory: document.getElementById('u-territory').value,
      whatsapp: document.getElementById('u-whatsapp').checked ? 1 : 0,
      sms_fallback: document.getElementById('u-sms').checked ? 1 : 0,
      active: 1
    };
    if (!body.name || !body.phone) { showToast('Name and phone are required', 'error'); return; }
    const url = id ? `/api/alerts/users/${id}` : '/api/alerts/users';
    const method = id ? 'PUT' : 'POST';
    const result = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    if (result.error) { showToast(result.error, 'error'); return; }
    document.getElementById('user-modal').style.display = 'none';
    showToast(id ? 'Recipient updated ✓' : 'Recipient added ✓', 'success');
    renderAlerts(container);
  });
}

function openUserModal(user = null) {
  document.getElementById('modal-title').textContent = user ? 'Edit Recipient' : 'Add Recipient';
  document.getElementById('user-id').value = user?.id || '';
  document.getElementById('u-name').value = user?.name || '';
  document.getElementById('u-phone').value = user?.phone || '';
  document.getElementById('u-role').value = user?.role || 'mr';
  document.getElementById('u-territory').value = user?.territory || '';
  document.getElementById('u-whatsapp').checked = user?.whatsapp !== 0;
  document.getElementById('u-sms').checked = user?.sms_fallback === 1;
  const modal = document.getElementById('user-modal');
  modal.style.display = 'flex';
}
