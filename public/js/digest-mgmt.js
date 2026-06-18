import { API_BASE } from './app.js';
import { showToast } from './redistribution.js';

export async function renderDigest(container) {
  container.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';
  try {
    const [subscribers, log] = await Promise.all([
      fetch(`${API_BASE}/api/digest/subscribers`).then(r => r.json()),
      fetch(`${API_BASE}/api/digest/log`).then(r => r.json())
    ]);
    container.innerHTML = buildUI(subscribers, log);
    bindEvents(container, subscribers);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load digest settings: ${err.message}</div>`;
  }
}

function buildUI(subscribers, log) {
  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px">
      <div>
        <div style="font-size:15px;font-weight:500;color:var(--text-primary)">Digest & Notifications</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:2px">Weekly AI-narrated email digest for managers and team leads</div>
      </div>
      <button class="btn-action" id="btn-add-sub">+ Add Subscriber</button>
    </div>

    <div style="margin-bottom:24px">
      <div class="section-header" style="margin-bottom:12px">
        <span class="section-title">Weekly Digest Recipients</span>
        <span style="font-size:12px;color:var(--text-muted)">${subscribers.filter(s => s.active).length} active</span>
      </div>
      <div class="table-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Region</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="sub-tbody">${subscribers.map(s => subRow(s)).join('')}</tbody>
          </table>
        </div>
      </div>
      ${!subscribers.length ? '<div class="empty-state">No digest subscribers yet. Add one to start receiving weekly reports.</div>' : ''}
    </div>

    <div style="background:var(--bg-surface);border:1px solid var(--bg-border);border-radius:8px;padding:20px;margin-bottom:24px">
      <div class="section-title" style="margin-bottom:16px">Send Controls</div>
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div>
          <div style="font-size:13px;color:var(--text-secondary)">Scheduled: <strong style="color:var(--text-primary)">Every Monday at 7:00 AM IST</strong></div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:4px">AI-narrated summary of inventory risk, critical batches, and write-off trajectory</div>
        </div>
        <button class="btn-action" id="btn-send-now" style="background:rgba(99,102,241,0.1);border-color:rgba(99,102,241,0.3);color:var(--accent)">Send Digest Now</button>
      </div>
    </div>

    <div>
      <div class="section-header" style="margin-bottom:12px">
        <span class="section-title">Send History</span>
      </div>
      <div class="table-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Sent At</th><th>Recipients</th><th>Subject</th><th>Status</th></tr></thead>
            <tbody>${log.map(l => logRow(l)).join('')}</tbody>
          </table>
        </div>
      </div>
      ${!log.length ? '<div class="empty-state">No digests sent yet. Use "Send Digest Now" to trigger a send.</div>' : ''}
    </div>

    ${subModalHTML()}
    <div id="preview-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:1000;align-items:center;justify-content:center">
      <div style="background:#fff;border-radius:10px;width:640px;max-width:90vw;max-height:80vh;overflow:hidden;display:flex;flex-direction:column">
        <div style="padding:16px 20px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e5e7eb">
          <span style="font-weight:600;color:#111">Email Preview</span>
          <button onclick="document.getElementById('preview-modal').style.display='none'" style="font-size:18px;color:#6b7280;border:none;background:none;cursor:pointer">✕</button>
        </div>
        <div id="preview-content" style="flex:1;overflow-y:auto"></div>
      </div>
    </div>
  `;
}

function subRow(s) {
  return `
    <tr data-id="${s.id}">
      <td class="col-primary">${s.name}</td>
      <td style="color:var(--text-secondary)">${s.email}</td>
      <td><span style="font-size:11px;padding:2px 7px;border-radius:4px;background:var(--accent-muted);color:var(--accent);text-transform:capitalize">${s.role.replace('_',' ')}</span></td>
      <td style="color:var(--text-muted)">${s.region || 'National'}</td>
      <td>${s.active ? '<span style="color:var(--healthy)">Active</span>' : '<span style="color:var(--text-muted)">Inactive</span>'}</td>
      <td style="display:flex;gap:6px">
        <button class="btn-action btn-preview" data-id="${s.id}" data-name="${s.name}" style="font-size:11px;padding:3px 8px">Preview</button>
        <button class="btn-action btn-edit-sub" data-id="${s.id}" style="font-size:11px;padding:3px 8px">Edit</button>
        <button class="btn-del-sub" data-id="${s.id}" style="font-size:11px;padding:3px 8px;border-radius:4px;border:1px solid rgba(239,68,68,0.3);background:rgba(239,68,68,0.08);color:var(--critical);cursor:pointer">Remove</button>
      </td>
    </tr>`;
}

function logRow(l) {
  const c = l.status === 'sent' ? 'var(--healthy)' : 'var(--critical)';
  const bg = l.status === 'sent' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
  return `
    <tr>
      <td style="color:var(--text-muted);font-size:12px">${(l.sent_at || '').replace('T',' ').slice(0,16)}</td>
      <td class="font-mono">${l.recipient_count || 0}</td>
      <td style="color:var(--text-secondary)">${l.subject || '—'}</td>
      <td><span style="font-size:10px;padding:2px 7px;border-radius:4px;color:${c};background:${bg};font-family:'DM Mono',monospace;font-weight:600">${(l.status || '').toUpperCase()}</span></td>
    </tr>`;
}

function subModalHTML() {
  return `
    <div id="sub-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:1000;align-items:center;justify-content:center">
      <div style="background:var(--bg-surface);border:1px solid var(--bg-border);border-radius:10px;padding:28px;width:420px;max-width:90vw">
        <div style="font-size:15px;font-weight:500;color:var(--text-primary);margin-bottom:20px" id="sub-modal-title">Add Subscriber</div>
        <input type="hidden" id="sub-id">
        <div class="form-group"><label class="form-label">Name *</label><input id="s-name" class="form-input" placeholder="Full name"></div>
        <div class="form-group"><label class="form-label">Email *</label><input id="s-email" class="form-input" type="email" placeholder="email@company.com"></div>
        <div class="form-group"><label class="form-label">Role *</label>
          <select id="s-role" class="form-input">
            <option value="national">National Manager</option>
            <option value="rsm">RSM</option>
            <option value="asm">ASM</option>
            <option value="brand_manager">Brand Manager</option>
          </select>
        </div>
        <div class="form-group"><label class="form-label">Region (blank = national view)</label>
          <input id="s-region" class="form-input" placeholder="e.g. South, North, East…">
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button onclick="document.getElementById('sub-modal').style.display='none'" style="font-size:13px;color:var(--text-muted);padding:7px 16px;border-radius:5px;border:1px solid var(--bg-border);background:var(--bg-surface-2);cursor:pointer">Cancel</button>
          <button id="sub-save" class="btn-action">Save Subscriber</button>
        </div>
      </div>
    </div>`;
}

function bindEvents(container, subscribers) {
  document.getElementById('btn-add-sub')?.addEventListener('click', () => openSubModal());

  document.getElementById('btn-send-now')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-send-now');
    btn.textContent = 'Sending…';
    btn.disabled = true;
    const result = await fetch('/api/digest/send-now', { method: 'POST', headers: { 'Content-Type': 'application/json' } }).then(r => r.json());
    showToast(result.message || result.error, result.success ? 'success' : 'error');
    btn.textContent = 'Send Digest Now';
    btn.disabled = false;
    setTimeout(() => renderDigest(container), 1000);
  });

  container.querySelectorAll('.btn-preview').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.textContent = 'Loading…';
      const result = await fetch('/api/digest/preview', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscriber_id: btn.dataset.id })
      }).then(r => r.json());
      btn.textContent = 'Preview';
      if (result.error) { showToast(result.error, 'error'); return; }
      const modal = document.getElementById('preview-modal');
      document.getElementById('preview-content').innerHTML = result.html;
      modal.style.display = 'flex';
    });
  });

  container.querySelectorAll('.btn-edit-sub').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = subscribers.find(x => String(x.id) === btn.dataset.id);
      if (s) openSubModal(s);
    });
  });

  container.querySelectorAll('.btn-del-sub').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this subscriber?')) return;
      await fetch(`/api/digest/subscribers/${btn.dataset.id}`, { method: 'DELETE' });
      showToast('Subscriber removed', 'warning');
      renderDigest(container);
    });
  });

  document.getElementById('sub-save')?.addEventListener('click', async () => {
    const id = document.getElementById('sub-id').value;
    const body = {
      name: document.getElementById('s-name').value,
      email: document.getElementById('s-email').value,
      role: document.getElementById('s-role').value,
      region: document.getElementById('s-region').value,
      active: 1
    };
    if (!body.name || !body.email) { showToast('Name and email are required', 'error'); return; }
    const url = id ? `/api/digest/subscribers/${id}` : '/api/digest/subscribers';
    const method = id ? 'PUT' : 'POST';
    const result = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    if (result.error) { showToast(result.error, 'error'); return; }
    document.getElementById('sub-modal').style.display = 'none';
    showToast(id ? 'Subscriber updated ✓' : 'Subscriber added ✓', 'success');
    renderDigest(container);
  });
}

function openSubModal(sub = null) {
  document.getElementById('sub-modal-title').textContent = sub ? 'Edit Subscriber' : 'Add Subscriber';
  document.getElementById('sub-id').value = sub?.id || '';
  document.getElementById('s-name').value = sub?.name || '';
  document.getElementById('s-email').value = sub?.email || '';
  document.getElementById('s-role').value = sub?.role || 'national';
  document.getElementById('s-region').value = sub?.region || '';
  const modal = document.getElementById('sub-modal');
  modal.style.display = 'flex';
}
