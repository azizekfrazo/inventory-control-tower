import { API_BASE, formatRupees } from './app.js';

export async function renderRedistribution(container) {
  container.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';
  try {
    const [{ recommendations }, { history }] = await Promise.all([
      fetch(`${API_BASE}/api/redistribution/recommendations`).then(r => r.json()),
      fetch(`${API_BASE}/api/redistribution/history`).then(r => r.json())
    ]);
    container.innerHTML = buildUI(recommendations, history);
    bindEvents(container, recommendations);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load redistribution data: ${err.message}</div>`;
  }
}

function buildUI(recs, history) {
  return `
    <div class="page-tabs">
      <button class="page-tab active" data-tab="reco">Recommendations <span class="tab-count">${recs.length}</span></button>
      <button class="page-tab" data-tab="history">Transfer History <span class="tab-count">${history.length}</span></button>
    </div>
    <div id="tab-reco" class="tab-pane">${buildRecommendations(recs)}</div>
    <div id="tab-history" class="tab-pane" style="display:none">${buildHistory(history)}</div>
  `;
}

function buildRecommendations(recs) {
  if (!recs.length) return `
    <div class="empty-state">
      <div style="font-size:40px;margin-bottom:12px">✅</div>
      <div style="font-size:15px;color:var(--healthy);margin-bottom:6px;font-weight:500">No Redistribution Needed</div>
      <div>All near-expiry batches can be absorbed by current sales velocity.</div>
    </div>`;

  const critical = recs.filter(r => r.days_to_expiry <= 45).length;
  const warning  = recs.filter(r => r.days_to_expiry > 45).length;

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
      <div>
        <div style="font-size:15px;font-weight:500;color:var(--text-primary)">AI-Powered Transfer Recommendations</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:2px">Move near-expiry stock to higher-velocity locations</div>
      </div>
    </div>
    <div class="filter-bar" style="margin-bottom:16px">
      <button class="filter-toggle active" data-filter="all">All (${recs.length})</button>
      <button class="filter-toggle" data-filter="critical">Critical ≤45d (${critical})</button>
      <button class="filter-toggle" data-filter="warning">Warning 46-90d (${warning})</button>
    </div>
    <div id="rec-list">${recs.map((r, i) => recCard(r, i)).join('')}</div>`;
}

function recCard(r, i) {
  const tier = r.days_to_expiry <= 45 ? 'critical' : 'warning';
  const tierColor = tier === 'critical' ? 'var(--critical)' : 'var(--warning)';
  const top = r.destinations[0];
  return `
    <div class="rec-card" data-tier="${tier}" data-i="${i}" style="background:var(--bg-surface);border:1px solid var(--bg-border);border-radius:8px;margin-bottom:12px;overflow:hidden">
      <div style="padding:14px 18px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bg-border)">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="tier-badge tier-${tier}">${tier.toUpperCase()}</span>
          <span style="font-weight:500;color:var(--text-primary)">${r.product_name}</span>
          <span style="font-family:'DM Mono',monospace;font-size:12px;color:var(--text-muted)">${r.batch_number}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:12px;color:${tierColor}">Expires ${r.expiry_date} · ${r.days_to_expiry}d left</span>
          <button class="btn-expand btn-action" data-i="${i}">▼ Details</button>
        </div>
      </div>
      <div style="padding:16px 18px;display:grid;grid-template-columns:1fr 40px 1fr;gap:12px;align-items:center">
        <div style="background:var(--bg-surface-2);border-radius:6px;padding:14px;border-left:3px solid var(--critical)">
          <div class="section-title" style="margin-bottom:6px">Source</div>
          <div style="font-weight:500;color:var(--text-primary)">${r.source.name}</div>
          <div style="font-size:12px;color:var(--text-secondary)">${r.source.region}</div>
          <div style="margin-top:8px;display:flex;gap:12px">
            <span style="color:var(--critical);font-weight:500">${r.source.qty_at_risk.toLocaleString('en-IN')} units</span>
            <span style="color:var(--text-muted);font-size:12px">${formatRupees(r.source.value_at_risk)}</span>
          </div>
        </div>
        <div style="text-align:center;font-size:22px;color:var(--text-muted)">→</div>
        <div style="background:var(--bg-surface-2);border-radius:6px;padding:14px;border-left:3px solid var(--healthy)">
          <div class="section-title" style="margin-bottom:6px">
            Top Destination
            ${top.same_region ? '<span style="margin-left:6px;font-size:10px;padding:2px 6px;border-radius:3px;background:rgba(16,185,129,0.12);color:var(--healthy)">Same Region</span>' : ''}
          </div>
          <div style="font-weight:500;color:var(--text-primary)">${top.name}</div>
          <div style="font-size:12px;color:var(--text-secondary)">${top.region}</div>
          <div style="margin-top:8px;display:flex;gap:12px">
            <span style="color:var(--healthy);font-weight:500">Transfer ${top.recommended_qty} units</span>
            <span style="font-size:12px;color:var(--text-muted)">Capacity: ${top.absorption_capacity}</span>
          </div>
        </div>
      </div>
      <div class="rec-expand" id="re-${i}" style="display:none;padding:0 18px 14px">
        <div class="section-title" style="margin-bottom:8px">All Destination Options</div>
        ${r.destinations.map((d, j) => `
          <div style="background:var(--bg-primary);border-radius:6px;padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div>
              <span style="font-weight:500;color:var(--text-primary)">${d.name}</span>
              <span style="font-size:12px;color:var(--text-muted);margin-left:8px">${d.region}</span>
              ${d.same_region ? '<span style="margin-left:6px;font-size:10px;padding:2px 5px;border-radius:3px;background:rgba(16,185,129,0.12);color:var(--healthy)">Same Region</span>' : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
              <span style="font-size:13px;color:var(--text-secondary)">Move <strong style="color:var(--text-primary)">${d.recommended_qty}</strong> units</span>
              <button class="btn-dest-action btn-action" data-i="${i}" data-j="${j}" style="background:rgba(16,185,129,0.1);border-color:rgba(16,185,129,0.3);color:var(--healthy)">✓ Action</button>
              <button class="btn-dest-dismiss" data-i="${i}" data-j="${j}" style="font-size:12px;color:var(--text-muted);padding:4px 10px;border-radius:4px;border:1px solid var(--bg-border);background:var(--bg-surface-2);cursor:pointer">Dismiss</button>
            </div>
          </div>`).join('')}
      </div>
      <div style="padding:10px 18px;border-top:1px solid var(--bg-border);display:flex;gap:8px;justify-content:flex-end;background:var(--bg-surface-2)">
        <button class="btn-create-task" onclick="openTaskModal('${r.batch_id}', '${r.batch_number}', '${r.product_name.replace(/'/g, "\\'")}', ${r.days_to_expiry}, ${Math.round(r.source.value_at_risk || 0)}, '${r.source.stockist_id || ''}')">+ Create Task</button>
        <button class="btn-main-action btn-action" data-i="${i}" style="background:rgba(16,185,129,0.1);border-color:rgba(16,185,129,0.3);color:var(--healthy)">✓ Mark Actioned</button>
        <button class="btn-main-dismiss" data-i="${i}" style="font-size:12px;color:var(--text-muted);padding:4px 10px;border-radius:4px;border:1px solid var(--bg-border);background:var(--bg-surface);cursor:pointer">Dismiss</button>
      </div>
    </div>`;
}

function buildHistory(history) {
  if (!history.length) return `<div class="empty-state">No transfer history yet. Actions taken on recommendations will appear here.</div>`;
  return `
    <div class="table-card">
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>Batch</th><th>Product</th><th>From</th><th>To</th><th>Qty</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>${history.map(h => `
            <tr>
              <td class="font-mono" style="font-size:12px">${h.batch_number}</td>
              <td class="col-primary">${h.product_name}</td>
              <td>${h.from_name} <span style="color:var(--text-muted)">(${h.from_region})</span></td>
              <td>${h.to_name} <span style="color:var(--text-muted)">(${h.to_region})</span></td>
              <td class="font-mono">${h.recommended_qty}</td>
              <td>${statusChip(h.status)}</td>
              <td style="color:var(--text-muted);font-size:12px">${(h.actioned_at || h.created_at || '').split('T')[0]}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function statusChip(s) {
  const map = {
    actioned: ['var(--healthy)', 'rgba(16,185,129,0.12)'],
    dismissed: ['var(--text-muted)', 'var(--bg-surface-2)'],
    pending:   ['var(--watch)',   'rgba(59,130,246,0.12)'],
    sent:      ['var(--healthy)', 'rgba(16,185,129,0.12)'],
    failed:    ['var(--critical)','rgba(239,68,68,0.12)']
  };
  const [c, bg] = map[s] || ['var(--text-muted)', 'var(--bg-surface-2)'];
  return `<span style="font-size:10px;padding:3px 8px;border-radius:4px;color:${c};background:${bg};font-family:'DM Mono',monospace;font-weight:600">${s.toUpperCase()}</span>`;
}

function bindEvents(container, recs) {
  container.querySelectorAll('.page-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.page-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      container.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
      document.getElementById(`tab-${btn.dataset.tab}`).style.display = '';
    });
  });

  container.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;
      container.querySelectorAll('.rec-card').forEach(c => {
        c.style.display = (f === 'all' || c.dataset.tier === f) ? '' : 'none';
      });
    });
  });

  container.querySelectorAll('.btn-expand').forEach(btn => {
    btn.addEventListener('click', () => {
      const panel = document.getElementById(`re-${btn.dataset.i}`);
      const open = panel.style.display !== 'none';
      panel.style.display = open ? 'none' : '';
      btn.textContent = open ? '▼ Details' : '▲ Collapse';
    });
  });

  container.querySelectorAll('.btn-main-action').forEach(btn => {
    btn.addEventListener('click', async () => {
      const r = recs[btn.dataset.i];
      await doAction(r.batch_id, r.source.stockist_id, r.destinations[0].stockist_id, r.destinations[0].recommended_qty, 'actioned');
      btn.closest('.rec-card').remove();
      showToast('Transfer marked as actioned ✓', 'success');
    });
  });

  container.querySelectorAll('.btn-main-dismiss').forEach(btn => {
    btn.addEventListener('click', async () => {
      const r = recs[btn.dataset.i];
      await doAction(r.batch_id, r.source.stockist_id, r.destinations[0].stockist_id, r.destinations[0].recommended_qty, 'dismissed');
      btn.closest('.rec-card').remove();
      showToast('Recommendation dismissed', 'warning');
    });
  });

  container.querySelectorAll('.btn-dest-action').forEach(btn => {
    btn.addEventListener('click', async () => {
      const r = recs[btn.dataset.i], d = r.destinations[btn.dataset.j];
      await doAction(r.batch_id, r.source.stockist_id, d.stockist_id, d.recommended_qty, 'actioned');
      showToast(`Transfer of ${d.recommended_qty} units to ${d.name} actioned ✓`, 'success');
    });
  });

  container.querySelectorAll('.btn-dest-dismiss').forEach(btn => {
    btn.addEventListener('click', async () => {
      const r = recs[btn.dataset.i], d = r.destinations[btn.dataset.j];
      await doAction(r.batch_id, r.source.stockist_id, d.stockist_id, d.recommended_qty, 'dismissed');
      showToast('Option dismissed', 'warning');
    });
  });
}

async function doAction(batch_id, from_stockist_id, to_stockist_id, recommended_qty, status) {
  await fetch('/api/redistribution/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batch_id, from_stockist_id, to_stockist_id, recommended_qty, status })
  });
}

export function showToast(message, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = message;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('toast-show'));
  setTimeout(() => { t.classList.remove('toast-show'); setTimeout(() => t.remove(), 300); }, 3000);
}
