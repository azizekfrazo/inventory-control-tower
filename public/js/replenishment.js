import { API_BASE, formatRupees } from './app.js';
import { showToast } from './redistribution.js';

export async function renderReplenishment(container) {
  container.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';
  try {
    const [{ recommendations }, config] = await Promise.all([
      fetch(`${API_BASE}/api/replenishment/recommendations`).then(r => r.json()),
      fetch(`${API_BASE}/api/replenishment/config`).then(r => r.json())
    ]);
    container.innerHTML = buildUI(recommendations, config);
    bindEvents(container, recommendations, config);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load replenishment data: ${err.message}</div>`;
  }
}

function buildUI(recs, config) {
  const totalValue = recs.reduce((s, r) => s + r.total_order_value, 0);
  const warningCount = recs.reduce((s, r) => s + r.orders.filter(o => o.shelf_life_warning).length, 0);

  return `
    <div class="page-tabs">
      <button class="page-tab active" data-tab="orders">Order Recommendations</button>
      <button class="page-tab" data-tab="config">Configuration</button>
    </div>
    <div id="tab-orders" class="tab-pane">
      <div class="kpi-row" style="margin-bottom:20px">
        <div class="kpi-card kpi-watch" style="animation-delay:0ms">
          <div class="kpi-label">Total Recommendations</div>
          <div class="kpi-value">${recs.length}</div>
          <div class="kpi-sub">Stockists with orders needed</div>
        </div>
        <div class="kpi-card kpi-warning" style="animation-delay:80ms">
          <div class="kpi-label">Estimated Order Value</div>
          <div class="kpi-value" style="font-size:22px">${formatRupees(totalValue)}</div>
          <div class="kpi-sub">Across all stockists</div>
        </div>
        <div class="kpi-card kpi-critical" style="animation-delay:160ms">
          <div class="kpi-label">Shelf-Life Warnings</div>
          <div class="kpi-value">${warningCount}</div>
          <div class="kpi-sub">Products with short shelf life</div>
        </div>
      </div>
      <div class="filter-bar" style="margin-bottom:16px">
        <select id="filter-region" style="background:var(--bg-surface-2);border:1px solid var(--bg-border);color:var(--text-primary);padding:7px 12px;border-radius:5px;font-size:13px;height:34px">
          <option value="">All Regions</option>
          ${[...new Set(recs.map(r => r.region))].sort().map(r => `<option value="${r}">${r}</option>`).join('')}
        </select>
        <select id="filter-category" style="background:var(--bg-surface-2);border:1px solid var(--bg-border);color:var(--text-primary);padding:7px 12px;border-radius:5px;font-size:13px;height:34px">
          <option value="">All Categories</option>
          ${[...new Set(recs.flatMap(r => r.orders.map(o => o.category)))].sort().map(c => `<option value="${c}">${c}</option>`).join('')}
        </select>
        <button class="filter-toggle" id="filter-warnings">⚠ Shelf-Life Warnings Only</button>
      </div>
      <div id="recs-list">
        ${recs.map((s, i) => stockistCard(s, i)).join('') || '<div class="empty-state">All stockists are at target stock levels.</div>'}
      </div>
    </div>
    <div id="tab-config" class="tab-pane" style="display:none">
      ${buildConfig(config)}
    </div>
  `;
}

function stockistCard(s, i) {
  const warnings = s.orders.filter(o => o.shelf_life_warning).length;
  return `
    <div class="stockist-repl-card" data-region="${s.region}" data-i="${i}" style="background:var(--bg-surface);border:1px solid var(--bg-border);border-radius:8px;margin-bottom:12px;overflow:hidden">
      <div style="padding:14px 18px;display:flex;align-items:center;justify-content:space-between;cursor:pointer" onclick="toggleRepl(${i})">
        <div style="display:flex;align-items:center;gap:12px">
          <div>
            <span style="font-weight:500;color:var(--text-primary)">${s.stockist_name}</span>
            <span style="font-size:12px;color:var(--text-muted);margin-left:8px">${s.region}</span>
          </div>
          ${warnings > 0 ? `<span style="font-size:11px;padding:2px 8px;border-radius:4px;background:rgba(245,158,11,0.12);color:var(--warning)">⚠ ${warnings} shelf-life warning${warnings > 1 ? 's' : ''}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:16px">
          <div style="text-align:right">
            <div style="font-size:13px;font-weight:500;color:var(--text-primary)">${formatRupees(s.total_order_value)}</div>
            <div style="font-size:11px;color:var(--text-muted)">${s.orders.length} product${s.orders.length > 1 ? 's' : ''}</div>
          </div>
          <span id="repl-chevron-${i}" style="color:var(--text-muted)">▼</span>
        </div>
      </div>
      ${s.nearestDC ? `
      <div class="nearest-dc-strip">
        <span class="dc-label">📦 Nearest DC:</span>
        <span class="dc-name">${s.nearestDC.name}</span>
        <span class="dc-divider">·</span>
        <span class="dc-distance">${s.nearestDC.distanceKm} km</span>
        <span class="dc-divider">·</span>
        <span class="dc-cost">~₹${s.freight.cost} freight</span>
        <span class="dc-pill">${s.freight.days}d delivery</span>
      </div>` : ''}
      <div id="repl-body-${i}" style="display:none;border-top:1px solid var(--bg-border)">
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr>
              <th>Product</th><th>Category</th><th>Current DOH</th><th>Target DOH</th>
              <th>Rec. Qty</th><th>Est. Value</th><th>Warning</th>
            </tr></thead>
            <tbody>${s.orders.map(o => `
              <tr class="order-row" data-category="${o.category}" data-warning="${o.shelf_life_warning}">
                <td class="col-primary">${o.product_name}</td>
                <td><span style="font-size:11px;padding:2px 7px;border-radius:4px;background:var(--accent-muted);color:var(--accent)">${o.category}</span></td>
                <td style="color:${o.current_doh < o.target_doh * 0.5 ? 'var(--critical)' : 'var(--text-secondary)'}">${o.current_doh}d</td>
                <td style="color:var(--text-muted)">${o.target_doh}d</td>
                <td class="font-mono" style="color:var(--text-primary);font-weight:500">${o.recommended_qty.toLocaleString('en-IN')}</td>
                <td style="color:var(--warning)">${formatRupees(o.estimated_value_inr)}</td>
                <td>${o.shelf_life_warning ? '<span style="color:var(--warning)">⚠ Short shelf-life</span>' : '<span style="color:var(--healthy)">✓</span>'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div style="padding:12px 18px;border-top:1px solid var(--bg-border);display:flex;justify-content:flex-end;background:var(--bg-surface-2)">
          <button class="btn-action btn-export-repl" data-i="${i}" data-name="${s.stockist_name}">↓ Export Order Sheet</button>
        </div>
      </div>
    </div>`;
}

function buildConfig(config) {
  return `
    <div style="max-width:600px">
      <div class="section-header" style="margin-bottom:16px">
        <span class="section-title">Replenishment Parameters</span>
      </div>
      <p style="font-size:12px;color:var(--text-muted);margin-bottom:16px">These parameters control order quantity calculations across all recommendations.</p>
      <div class="table-card">
        <table class="data-table">
          <thead><tr><th>Category</th><th>Target DOH (days)</th><th>Safety Stock (days)</th><th>Action</th></tr></thead>
          <tbody id="config-body">
            ${config.map(c => configRow(c)).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function configRow(c, editing = false) {
  if (editing) return `
    <tr data-cat="${c.category}">
      <td class="col-primary" style="text-transform:capitalize">${c.category}</td>
      <td><input type="number" class="cfg-doh" value="${c.target_doh}" min="7" max="90" style="width:70px;background:var(--bg-primary);border:1px solid var(--accent);color:var(--text-primary);padding:4px 8px;border-radius:4px;font-size:13px"></td>
      <td><input type="number" class="cfg-safety" value="${c.safety_stock_days}" min="1" max="30" style="width:70px;background:var(--bg-primary);border:1px solid var(--accent);color:var(--text-primary);padding:4px 8px;border-radius:4px;font-size:13px"></td>
      <td style="display:flex;gap:8px">
        <button class="btn-action btn-cfg-save" data-cat="${c.category}" style="background:rgba(16,185,129,0.1);border-color:rgba(16,185,129,0.3);color:var(--healthy)">Save</button>
        <button class="btn-cfg-cancel" data-cat="${c.category}" style="font-size:12px;color:var(--text-muted);padding:4px 10px;border-radius:4px;border:1px solid var(--bg-border);background:var(--bg-surface);cursor:pointer">Cancel</button>
      </td>
    </tr>`;
  return `
    <tr data-cat="${c.category}">
      <td class="col-primary" style="text-transform:capitalize">${c.category}</td>
      <td class="font-mono">${c.target_doh}d</td>
      <td class="font-mono">${c.safety_stock_days}d</td>
      <td><button class="btn-action btn-cfg-edit" data-cat="${c.category}" data-doh="${c.target_doh}" data-safety="${c.safety_stock_days}">Edit</button></td>
    </tr>`;
}

function bindEvents(container, recs, config) {
  container.querySelectorAll('.page-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.page-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      container.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
      document.getElementById(`tab-${btn.dataset.tab}`).style.display = '';
    });
  });

  document.getElementById('filter-region')?.addEventListener('change', applyFilters);
  document.getElementById('filter-category')?.addEventListener('change', applyFilters);
  document.getElementById('filter-warnings')?.addEventListener('click', function() {
    this.classList.toggle('active');
    applyFilters();
  });

  container.querySelectorAll('.btn-export-repl').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = recs[btn.dataset.i];
      const csv = ['Product,Category,Current DOH,Target DOH,Recommended Qty,Est. Value (INR)']
        .concat(s.orders.map(o => `"${o.product_name}",${o.category},${o.current_doh},${o.target_doh},${o.recommended_qty},${o.estimated_value_inr}`))
        .join('\n');
      downloadCSV(csv, `replenishment-${s.stockist_name}.csv`);
    });
  });

  bindConfigEvents(container, config);

  window.toggleRepl = (i) => {
    const body = document.getElementById(`repl-body-${i}`);
    const chev = document.getElementById(`repl-chevron-${i}`);
    const open = body.style.display !== 'none';
    body.style.display = open ? 'none' : '';
    chev.textContent = open ? '▼' : '▲';
  };
}

function applyFilters() {
  const region = document.getElementById('filter-region')?.value || '';
  const category = document.getElementById('filter-category')?.value || '';
  const warningsOnly = document.getElementById('filter-warnings')?.classList.contains('active');

  document.querySelectorAll('.stockist-repl-card').forEach(card => {
    const matchRegion = !region || card.dataset.region === region;
    let show = matchRegion;
    if (show && category) {
      const rows = card.querySelectorAll(`.order-row[data-category="${category}"]`);
      show = rows.length > 0;
    }
    if (show && warningsOnly) {
      const wRows = card.querySelectorAll('.order-row[data-warning="true"]');
      show = wRows.length > 0;
    }
    card.style.display = show ? '' : 'none';
  });
}

function bindConfigEvents(container, config) {
  container.addEventListener('click', async (e) => {
    if (e.target.classList.contains('btn-cfg-edit')) {
      const cat = e.target.dataset.cat;
      const c = config.find(x => x.category === cat);
      const row = e.target.closest('tr');
      row.outerHTML = configRow(c, true);
      bindConfigEvents(container, config);
    }
    if (e.target.classList.contains('btn-cfg-save')) {
      const cat = e.target.dataset.cat;
      const row = e.target.closest('tr');
      const doh = parseInt(row.querySelector('.cfg-doh').value);
      const safety = parseInt(row.querySelector('.cfg-safety').value);
      await fetch(`/api/replenishment/config/${cat}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_doh: doh, safety_stock_days: safety })
      });
      const idx = config.findIndex(x => x.category === cat);
      config[idx] = { ...config[idx], target_doh: doh, safety_stock_days: safety };
      row.outerHTML = configRow(config[idx]);
      showToast(`${cat} config updated ✓`, 'success');
    }
    if (e.target.classList.contains('btn-cfg-cancel')) {
      const cat = e.target.dataset.cat;
      const c = config.find(x => x.category === cat);
      e.target.closest('tr').outerHTML = configRow(c);
    }
  });
}

function downloadCSV(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}
