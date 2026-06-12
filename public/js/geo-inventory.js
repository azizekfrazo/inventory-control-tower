import { API_BASE, formatRupees } from './app.js';

// ── Module state ──────────────────────────────────────────────────────────────

let allStockists = [];
let allBatches   = [];
let currentRole  = 'general_manager';
let navStack     = [];  // [{level, label, region?, state?, stockistId?}]

// ── Entry point ────────────────────────────────────────────────────────────────

export async function renderGeoInventory(container) {
  try {
    [allStockists, allBatches] = await Promise.all([
      fetch(`${API_BASE}/api/stockists`).then(r => r.json()),
      fetch(`${API_BASE}/api/batches`).then(r => r.json()),
    ]);
    container.innerHTML = buildShell();
    bindShellEvents();
    applyRole('general_manager');
  } catch (err) {
    container.innerHTML = `<div class="error-state"><p>Failed to load Geo Inventory</p><small>${err.message}</small></div>`;
  }
}

// ── Derived helpers ────────────────────────────────────────────────────────────

// Get unique sorted states in a region from actual data
function statesInRegion(region) {
  return [...new Set(allStockists.filter(s => s.region === region).map(s => s.state))].sort();
}

// Get unique sorted regions from actual data
function allRegions() {
  return [...new Set(allStockists.map(s => s.region))].sort();
}

// All unique states sorted
function allStatesSorted() {
  return [...new Set(allStockists.map(s => s.state))].sort();
}

function getStockist(id) {
  return allStockists.find(s => s.id === id);
}

function regionForState(state) {
  const s = allStockists.find(x => x.state === state);
  return s ? s.region : null;
}

// ── Shell HTML ─────────────────────────────────────────────────────────────────

function buildShell() {
  const states = allStatesSorted();

  return `
    <div class="geo-wrapper">

      <!-- Role bar -->
      <div class="geo-role-bar">
        <div class="geo-role-group">
          <label class="geo-field-label">User Role</label>
          <select id="role-select" class="geo-select">
            <option value="general_manager">👨‍💼  General Manager</option>
            <option value="state_owner">🏛️  State Owner</option>
            <option value="district_manager">📍  District Manager</option>
          </select>
        </div>

        <div class="geo-role-group" id="state-selector-group" style="display:none">
          <label class="geo-field-label">State</label>
          <select id="state-select" class="geo-select">
            <option value="">— Select State —</option>
            ${states.map(s => `<option value="${s}">${s}</option>`).join('')}
          </select>
        </div>

        <div class="geo-role-group" id="district-selector-group" style="display:none">
          <label class="geo-field-label">Distribution Point</label>
          <select id="district-select" class="geo-select">
            <option value="">— Select —</option>
          </select>
        </div>

        <div class="geo-role-badge" id="role-badge">
          <span>👨‍💼</span>
          <div>
            <div class="role-badge-name">General Manager</div>
            <div class="role-badge-desc">Full India view — all regions</div>
          </div>
        </div>
      </div>

      <!-- Body -->
      <div class="geo-body">

        <!-- Sidebar -->
        <aside class="geo-sidebar">
          <div class="geo-section" id="sidebar-kpis"></div>
          <div class="geo-section">
            <div class="geo-section-title">Critical Alerts</div>
            <div id="sidebar-alerts"></div>
          </div>
          <div class="geo-section">
            <div class="geo-section-title">Top Risk Stockists</div>
            <div id="sidebar-top-stockists"></div>
          </div>
        </aside>

        <!-- Main content -->
        <main class="geo-main">
          <div class="geo-nav-bar">
            <div class="geo-breadcrumb" id="geo-breadcrumb"></div>
            <button class="geo-back-btn" id="geo-back-btn" style="display:none">← Back</button>
          </div>
          <div class="geo-content" id="geo-content">
            <div class="initial-loading"><div class="loading-spinner"></div></div>
          </div>
        </main>

      </div>
    </div>
  `;
}

// ── Event bindings ─────────────────────────────────────────────────────────────

function bindShellEvents() {
  document.getElementById('role-select').addEventListener('change', e => {
    applyRole(e.target.value);
  });

  document.getElementById('state-select').addEventListener('change', e => {
    const state = e.target.value || null;
    populateDistrictDropdown(state);
    document.getElementById('district-select').value = '';

    if (currentRole === 'state_owner') {
      if (state) {
        navStack = [{ level: 'state', state, label: state }];
      } else {
        navStack = [{ level: 'india', label: 'India' }];
      }
      renderView();
    }
  });

  document.getElementById('district-select').addEventListener('change', e => {
    const stockistId = e.target.value || null;
    if (currentRole === 'district_manager' && stockistId) {
      const s = getStockist(stockistId);
      navStack = [{ level: 'stockist', stockistId, label: s ? s.name : stockistId }];
      renderView();
    } else if (currentRole === 'district_manager') {
      const stateVal = document.getElementById('state-select').value;
      if (stateVal) {
        navStack = [{ level: 'state', state: stateVal, label: stateVal }];
      } else {
        navStack = [{ level: 'india', label: 'India' }];
      }
      renderView();
    }
  });

  document.getElementById('geo-back-btn').addEventListener('click', () => {
    if (navStack.length > 1) {
      navStack.pop();
      renderView();
    }
  });
}

// ── Role management ────────────────────────────────────────────────────────────

const ROLE_CONFIG = {
  general_manager:  { icon: '👨‍💼', name: 'General Manager',  desc: 'Full India view — all regions' },
  state_owner:      { icon: '🏛️',  name: 'State Owner',       desc: 'Select a state to view its data' },
  district_manager: { icon: '📍',  name: 'District Manager',  desc: 'Select state and distribution point' },
};

function applyRole(role) {
  currentRole = role;
  const cfg = ROLE_CONFIG[role];

  // Update badge
  const badge = document.getElementById('role-badge');
  badge.innerHTML = `
    <span>${cfg.icon}</span>
    <div>
      <div class="role-badge-name">${cfg.name}</div>
      <div class="role-badge-desc">${cfg.desc}</div>
    </div>
  `;

  const stateGroup    = document.getElementById('state-selector-group');
  const districtGroup = document.getElementById('district-selector-group');
  const stateSelect   = document.getElementById('state-select');

  if (role === 'general_manager') {
    stateGroup.style.display    = 'none';
    districtGroup.style.display = 'none';
    navStack = [{ level: 'india', label: 'India' }];
  } else if (role === 'state_owner') {
    stateGroup.style.display    = 'flex';
    districtGroup.style.display = 'none';
    stateSelect.value = '';
    navStack = [{ level: 'india', label: 'India' }];
  } else if (role === 'district_manager') {
    stateGroup.style.display    = 'flex';
    districtGroup.style.display = 'flex';
    stateSelect.value = '';
    document.getElementById('district-select').innerHTML = '<option value="">— Select —</option>';
    navStack = [{ level: 'india', label: 'India' }];
  }

  renderView();
}

function populateDistrictDropdown(state) {
  const sel = document.getElementById('district-select');
  if (!state) {
    sel.innerHTML = '<option value="">— Select —</option>';
    return;
  }
  const stockists = allStockists.filter(s => s.state === state);
  sel.innerHTML = `<option value="">— Select Distribution Point —</option>` +
    stockists.map(s => `<option value="${s.id}">${s.name} — ${s.city}</option>`).join('');
}

// ── View router ────────────────────────────────────────────────────────────────

function renderView() {
  updateBreadcrumb();
  updateSidebar();

  const top = navStack[navStack.length - 1];
  const content = document.getElementById('geo-content');
  if (!content) return;

  // Prompt un-scoped roles to select their scope
  if (top.level === 'india' && currentRole === 'state_owner') {
    content.innerHTML = `
      <div class="geo-empty-state">
        <div class="geo-empty-icon">🏛️</div>
        <div class="geo-empty-title">Select Your State</div>
        <div class="geo-empty-desc">Use the State dropdown above to view your state's distribution data.</div>
      </div>
    `;
    return;
  }

  if (top.level === 'india' && currentRole === 'district_manager') {
    content.innerHTML = `
      <div class="geo-empty-state">
        <div class="geo-empty-icon">📍</div>
        <div class="geo-empty-title">Select Your Distribution Point</div>
        <div class="geo-empty-desc">Choose a state, then select your distribution point from the dropdowns above.</div>
      </div>
    `;
    return;
  }

  if (top.level === 'india')     renderRegionTable(content);
  else if (top.level === 'region')   renderStateTable(content, top.region);
  else if (top.level === 'state')    renderStockistTable(content, top.state);
  else if (top.level === 'stockist') renderBatchTable(content, top.stockistId);
}

// ── Breadcrumb ─────────────────────────────────────────────────────────────────

function updateBreadcrumb() {
  const el  = document.getElementById('geo-breadcrumb');
  const btn = document.getElementById('geo-back-btn');
  if (!el) return;

  el.innerHTML = navStack.map((item, i) => {
    const isLast = i === navStack.length - 1;
    if (isLast) return `<span class="crumb-current">${item.label}</span>`;
    return `<span class="crumb-link" data-index="${i}">${item.label}</span><span class="crumb-sep">›</span>`;
  }).join('');

  el.querySelectorAll('.crumb-link').forEach(link => {
    link.addEventListener('click', () => {
      const idx = parseInt(link.dataset.index, 10);
      navStack = navStack.slice(0, idx + 1);
      renderView();
    });
  });

  btn.style.display = navStack.length > 1 ? 'block' : 'none';
}

function drillDown(entry) {
  navStack.push(entry);
  renderView();
}

// ── Sidebar ────────────────────────────────────────────────────────────────────

function updateSidebar() {
  const top = navStack[navStack.length - 1];
  const visible = visibleStockists();

  // KPIs
  const kpiEl = document.getElementById('sidebar-kpis');
  if (kpiEl) {
    const totalExposure = visible.reduce((s, x) => s + (x.risk_value || 0), 0);
    const highRisk      = visible.filter(s => s.risk_score >= 70).length;
    const coldChain     = visible.filter(s => s.has_cold_chain_risk).length;
    const critBatches   = allBatches.filter(b => b.tier === 'critical').length;

    const scopeLabel = top.level === 'india'    ? 'Regions'    :
                       top.level === 'region'   ? 'States'     :
                       top.level === 'state'    ? 'Stockists'  : 'Batches';

    const scopeCount = top.level === 'india'   ? allRegions().length :
                       top.level === 'region'  ? statesInRegion(top.region).length :
                       top.level === 'state'   ? allStockists.filter(s => s.state === top.state).length :
                       '—';

    kpiEl.innerHTML = `
      <div class="geo-section-title">KPI Summary</div>
      <div class="geo-kpi-grid">
        <div class="geo-kpi">
          <div class="geo-kpi-value">${scopeCount}</div>
          <div class="geo-kpi-label">${scopeLabel}</div>
        </div>
        <div class="geo-kpi">
          <div class="geo-kpi-value" style="color:var(--critical)">${critBatches}</div>
          <div class="geo-kpi-label">Critical</div>
        </div>
        <div class="geo-kpi">
          <div class="geo-kpi-value" style="color:var(--warning)">${highRisk}</div>
          <div class="geo-kpi-label">High Risk</div>
        </div>
        <div class="geo-kpi">
          <div class="geo-kpi-value" style="color:var(--cold-chain)">${coldChain}</div>
          <div class="geo-kpi-label">Cold Chain</div>
        </div>
      </div>
      <div class="geo-exposure-bar">
        <span class="geo-exposure-label">Risk Exposure</span>
        <span class="geo-exposure-value">${formatRupees(totalExposure)}</span>
      </div>
    `;
  }

  // Alerts
  const alertEl = document.getElementById('sidebar-alerts');
  if (alertEl) {
    const critical = allBatches.filter(b => b.tier === 'critical').slice(0, 5);
    if (critical.length === 0) {
      alertEl.innerHTML = '<div class="geo-alert geo-alert-ok">✓ No critical batches</div>';
    } else {
      alertEl.innerHTML = critical.map(b => `
        <div class="geo-alert geo-alert-critical">
          <div class="alert-product">${b.product_name}</div>
          <div class="alert-meta">${b.batch_number} · <strong>${b.days_to_expiry}d</strong></div>
        </div>
      `).join('');
    }
  }

  // Top stockists
  const topEl = document.getElementById('sidebar-top-stockists');
  if (topEl) {
    const top5 = [...visible]
      .sort((a, b) => b.risk_score - a.risk_score)
      .slice(0, 5);

    topEl.innerHTML = top5.map(s => {
      const color = s.risk_score >= 70 ? 'var(--critical)' : s.risk_score >= 50 ? 'var(--warning)' : 'var(--healthy)';
      return `
        <div class="geo-stockist-row" data-id="${s.id}" title="Click to view batches">
          <div>
            <div class="gsr-name">${s.name}</div>
            <div class="gsr-city">${s.city}, ${s.state}</div>
          </div>
          <div class="gsr-score" style="color:${color}">${s.risk_score}</div>
        </div>
      `;
    }).join('');

    topEl.querySelectorAll('.geo-stockist-row').forEach(row => {
      row.addEventListener('click', () => {
        const s = getStockist(row.dataset.id);
        if (!s) return;
        const region = s.region;
        navStack = [
          { level: 'india',    label: 'India'  },
          { level: 'region',   region,          label: region  },
          { level: 'state',    state: s.state,  label: s.state },
          { level: 'stockist', stockistId: s.id, label: s.name },
        ];
        renderView();
      });
    });
  }
}

function visibleStockists() {
  const top = navStack[navStack.length - 1];
  if (top.level === 'india')    return allStockists;
  if (top.level === 'region')   return allStockists.filter(s => s.region === top.region);
  if (top.level === 'state')    return allStockists.filter(s => s.state === top.state);
  if (top.level === 'stockist') return allStockists.filter(s => s.id === top.stockistId);
  return allStockists;
}

// ── Aggregation helpers ────────────────────────────────────────────────────────

function aggregateStockists(stockists) {
  const count = stockists.length;
  if (count === 0) return null;
  const avgHealth = Math.round(stockists.reduce((s, x) => s + (100 - x.risk_score), 0) / count);
  return {
    health:          avgHealth,
    stockist_count:  count,
    batches_at_risk: stockists.reduce((s, x) => s + (x.batches_at_risk || 0), 0),
    risk_value:      stockists.reduce((s, x) => s + (x.risk_value || 0), 0),
  };
}

function statusBadge(health) {
  const label = health >= 70 ? 'Healthy' : health >= 45 ? 'Warning' : 'Critical';
  const cls   = health >= 70 ? 'badge-healthy' : health >= 45 ? 'badge-warning' : 'badge-critical';
  return `<span class="status-badge ${cls}">${label}</span>`;
}

function tableWrap(thead, tbody) {
  return `
    <div class="geo-table-scroll">
      <table class="geo-data-table">
        <thead><tr>${thead}</tr></thead>
        <tbody>${tbody}</tbody>
      </table>
    </div>
  `;
}

function th(label, extra = '') {
  return `<th ${extra}>${label}</th>`;
}

// ── Level 0: Region table ──────────────────────────────────────────────────────

function renderRegionTable(content) {
  const regions = allRegions();

  const rowsHTML = regions.map(region => {
    const stockists = allStockists.filter(s => s.region === region);
    const agg = aggregateStockists(stockists);
    const stateCount = statesInRegion(region).length;
    if (!agg) return '';

    return `
      <tr class="geo-row clickable" data-action="region" data-region="${region}">
        <td class="col-name">${region}</td>
        <td>${statusBadge(agg.health)}</td>
        <td class="col-num">${agg.health}%</td>
        <td class="col-num">${stateCount}</td>
        <td class="col-num">${agg.stockist_count}</td>
        <td class="col-num ${agg.batches_at_risk > 0 ? 'val-warn' : ''}">${agg.batches_at_risk}</td>
        <td class="col-val">${formatRupees(agg.risk_value)}</td>
        <td class="col-arrow">›</td>
      </tr>
    `;
  }).join('');

  const head = `
    ${th('Region')}${th('Status')}${th('Health %', 'class="col-num"')}
    ${th('States', 'class="col-num"')}${th('Stockists', 'class="col-num"')}
    ${th('Batches at Risk', 'class="col-num"')}${th('Risk Exposure', 'class="col-val"')}${th('')}
  `;

  content.innerHTML = `
    <div class="geo-table-header">
      <h3 class="geo-table-title">All India — Regional Overview</h3>
      <span class="geo-table-hint">Click a row to drill into states</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);
}

// ── Level 1: State table ───────────────────────────────────────────────────────

function renderStateTable(content, region) {
  const states = statesInRegion(region);

  const rowsHTML = states.map(state => {
    const stockists = allStockists.filter(s => s.state === state);
    const agg = aggregateStockists(stockists);
    if (!agg) return '';

    return `
      <tr class="geo-row clickable" data-action="state" data-state="${state}">
        <td class="col-name">${state}</td>
        <td>${statusBadge(agg.health)}</td>
        <td class="col-num">${agg.health}%</td>
        <td class="col-num">${agg.stockist_count}</td>
        <td class="col-num ${agg.batches_at_risk > 0 ? 'val-warn' : ''}">${agg.batches_at_risk}</td>
        <td class="col-val">${formatRupees(agg.risk_value)}</td>
        <td class="col-arrow">›</td>
      </tr>
    `;
  }).join('');

  const head = `
    ${th('State')}${th('Status')}${th('Health %', 'class="col-num"')}
    ${th('Stockists', 'class="col-num"')}${th('Batches at Risk', 'class="col-num"')}
    ${th('Risk Exposure', 'class="col-val"')}${th('')}
  `;

  content.innerHTML = `
    <div class="geo-table-header">
      <h3 class="geo-table-title">${region} Region — State Breakdown</h3>
      <span class="geo-table-hint">Click a state to view stockists</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);
}

// ── Level 2: Stockist table ────────────────────────────────────────────────────

function renderStockistTable(content, state) {
  const stockists = allStockists.filter(s => s.state === state);

  const rowsHTML = stockists.map(s => {
    const riskColor = s.risk_score >= 70 ? 'var(--critical)' : s.risk_score >= 50 ? 'var(--warning)' : 'var(--healthy)';
    const typeMap   = { super_stockist: 'SUPER', sub_stockist: 'SUB', stockist: 'DIST' };
    const typeLabel = typeMap[s.type] || s.type.toUpperCase();

    return `
      <tr class="geo-row clickable" data-action="stockist" data-stockist-id="${s.id}">
        <td class="col-name">
          ${s.name}
          ${s.has_cold_chain_risk ? '<span class="cold-tag">❄</span>' : ''}
        </td>
        <td class="col-city">${s.city}</td>
        <td><span class="type-pill">${typeLabel}</span></td>
        <td class="col-num" style="color:${riskColor};font-weight:600">${s.risk_score}</td>
        <td class="col-num">${(s.return_rate || 0).toFixed(1)}%</td>
        <td class="col-num ${s.batches_at_risk > 0 ? 'val-warn' : ''}">${s.batches_at_risk}</td>
        <td class="col-val">${formatRupees(s.risk_value)}</td>
        <td class="col-arrow">›</td>
      </tr>
    `;
  }).join('');

  const head = `
    ${th('Stockist')}${th('City')}${th('Type')}
    ${th('Risk Score', 'class="col-num"')}${th('Return Rate', 'class="col-num"')}
    ${th('Batches at Risk', 'class="col-num"')}${th('Risk Exposure', 'class="col-val"')}${th('')}
  `;

  content.innerHTML = `
    <div class="geo-table-header">
      <h3 class="geo-table-title">${state} — Distribution Points</h3>
      <span class="geo-table-hint">Click a stockist to view their inventory</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);
}

// ── Level 3: Batch table ───────────────────────────────────────────────────────

async function renderBatchTable(content, stockistId) {
  const stockist = getStockist(stockistId);
  content.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';

  try {
    const { stockist: detail, inventory } = await fetch(`${API_BASE}/api/stockists/${stockistId}`).then(r => r.json());

    const riskColor = detail.risk_score >= 70 ? 'var(--critical)' : detail.risk_score >= 50 ? 'var(--warning)' : 'var(--healthy)';

    const rowsHTML = inventory.map(item => {
      const daysColor = item.days_to_expiry <= 30 ? 'var(--critical)' :
                        item.days_to_expiry <= 60 ? 'var(--warning)'  :
                        item.days_to_expiry <= 90 ? 'var(--watch)'    : 'var(--healthy)';
      const value = item.quantity * item.trade_price;

      return `
        <tr class="geo-row">
          <td class="col-name">
            ${item.product_name}
            ${item.cold_chain ? '<span class="cold-tag">❄</span>' : ''}
          </td>
          <td class="col-mono">${item.batch_number}</td>
          <td class="col-therapy">${item.therapy_area}</td>
          <td class="col-mono text-muted">${item.expiry_date}</td>
          <td class="col-num" style="color:${daysColor};font-weight:600">${item.days_to_expiry}d</td>
          <td><span class="tier-badge tier-${item.tier}">${item.tier.toUpperCase()}</span></td>
          <td class="col-num">${item.quantity.toLocaleString('en-IN')}</td>
          <td class="col-val">${formatRupees(value)}</td>
        </tr>
      `;
    }).join('');

    const head = `
      ${th('Product')}${th('Batch No.', 'class="col-mono"')}${th('Therapy')}
      ${th('Expiry', 'class="col-mono"')}${th('Days Left', 'class="col-num"')}${th('Tier')}
      ${th('Quantity', 'class="col-num"')}${th('Value', 'class="col-val"')}
    `;

    const meta = stockist ? `${stockist.city}, ${stockist.state} · ${stockist.region}` : '';

    content.innerHTML = `
      <div class="geo-table-header">
        <div>
          <h3 class="geo-table-title">${detail.name} — Batch Inventory</h3>
          <div class="geo-detail-meta">
            ${meta} &nbsp;·&nbsp; Risk Score: <strong style="color:${riskColor}">${detail.risk_score}/100</strong>
            &nbsp;·&nbsp; ${inventory.length} batch(es)
          </div>
        </div>
      </div>
      ${tableWrap(head, rowsHTML)}
    `;
  } catch (err) {
    content.innerHTML = `<div class="error-state">Failed to load inventory: ${err.message}</div>`;
  }
}

// ── Drill-down event binding ────────────────────────────────────────────────────

function bindDrills(content) {
  content.querySelectorAll('[data-action="region"]').forEach(row => {
    row.addEventListener('click', () => {
      drillDown({ level: 'region', region: row.dataset.region, label: row.dataset.region });
    });
  });

  content.querySelectorAll('[data-action="state"]').forEach(row => {
    row.addEventListener('click', () => {
      drillDown({ level: 'state', state: row.dataset.state, label: row.dataset.state });
    });
  });

  content.querySelectorAll('[data-action="stockist"]').forEach(row => {
    row.addEventListener('click', () => {
      const s = getStockist(row.dataset.stockistId);
      drillDown({ level: 'stockist', stockistId: row.dataset.stockistId, label: s ? s.name : row.dataset.stockistId });
    });
  });
}
