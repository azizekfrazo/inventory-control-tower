import { API_BASE, formatRupees } from './app.js';
import { initSupplyChainMap, destroySupplyChainMap } from './geo-supply-chain-map.js';

// ── Module state ──────────────────────────────────────────────────────────────

let allStockists = [];
let allBatches   = [];
let currentRole  = 'general_manager';
let navStack     = [];  // [{level, label, region?, state?, stockistId?}]
let geoMap          = null; // Leaflet map instance
let mapGenerationId = 0;   // increments on each view change; cancels stale async map inits

// ── Entry point ────────────────────────────────────────────────────────────────

export async function renderGeoInventory(container) {
  // Destroy any previous map instances before rebuilding the DOM
  destroySupplyChainMap();
  if (geoMap) {
    try { geoMap.remove(); } catch(e) {}
    geoMap = null;
  }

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
        navStack = [{ level: 'india', label: '🇮🇳 All India' }];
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
        navStack = [{ level: 'india', label: '🇮🇳 All India' }];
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
    navStack = [{ level: 'india', label: '🇮🇳 All India' }];
  } else if (role === 'state_owner') {
    stateGroup.style.display    = 'flex';
    districtGroup.style.display = 'none';
    stateSelect.value = '';
    navStack = [{ level: 'india', label: '🇮🇳 All India' }];
  } else if (role === 'district_manager') {
    stateGroup.style.display    = 'flex';
    districtGroup.style.display = 'flex';
    stateSelect.value = '';
    document.getElementById('district-select').innerHTML = '<option value="">— Select —</option>';
    navStack = [{ level: 'india', label: '🇮🇳 All India' }];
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
  else if (top.level === 'state')    renderCityTable(content, top.state);
  else if (top.level === 'city')     renderStockistTable(content, top.state, top.city);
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
    const critBatches   = allBatches.filter(b => b.tier === 'expired' || b.tier === 'most-critical' || b.tier === 'critical').length;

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
    const critical = allBatches.filter(b => b.tier === 'expired' || b.tier === 'most-critical' || b.tier === 'critical').slice(0, 5);
    if (critical.length === 0) {
      alertEl.innerHTML = '<div class="geo-alert geo-alert-ok">✓ No critical batches</div>';
    } else {
      alertEl.innerHTML = critical.map(b => `
        <div class="geo-alert geo-alert-critical" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <a href="/batches?batchId=${b.id}" class="geo-alert-item" style="flex:1;min-width:0">
            <div class="alert-product">${b.product_name}</div>
            <div class="alert-meta">${b.batch_number} · <strong>${b.days_to_expiry}d</strong></div>
          </a>
          <button class="btn-create-task" style="flex-shrink:0" onclick="event.stopPropagation();openTaskModal('${b.id}', '${b.batch_number}', '${b.product_name.replace(/'/g, "\\'")}', ${b.days_to_expiry}, ${Math.round(b.risk_value || 0)})">+ Task</button>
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
          { level: 'india',    label: '🇮🇳 All India'  },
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

// ── Map section HTML ──────────────────────────────────────────────────────────

function scMapSectionHTML() {
  return `
    <div class="map-section-card">
      <div class="map-section-header">
        <h3 class="map-title" id="sc-map-title">Supply Chain Hierarchy — All India</h3>
        <div class="map-legend" id="sc-map-legend"></div>
      </div>
      <div id="geo-inventory-map" style="height:450px;width:100%;border-radius:8px;"></div>
    </div>
  `;
}

function mapSectionHTML(title) {
  return `
    <div class="map-section-card">
      <div class="map-section-header">
        <h3 class="map-title">${title}</h3>
        <div class="map-legend">
          <span class="legend-item legend-critical"><span class="legend-dot"></span> Critical (&lt;90 days)</span>
          <span class="legend-item legend-warning"><span class="legend-dot"></span> Warning (90–270 days)</span>
          <span class="legend-item legend-safe"><span class="legend-dot"></span> Safe (&gt;270 days)</span>
        </div>
      </div>
      <div id="geo-inventory-map" style="height:420px;width:100%;border-radius:8px;"></div>
    </div>
  `;
}

// ── Geo Map helpers ────────────────────────────────────────────────────────────

function getRiskColour(days) {
  if (days <=  90) return '#D32F2F';
  if (days <= 270) return '#E67E22';
  return '#27AE60';
}

function getRiskLabelInfo(days) {
  if (days <=  90) return { label: 'Critical', cls: 'popup-status-critical' };
  if (days <= 270) return { label: 'Warning',  cls: 'popup-status-warning'  };
  return                   { label: 'Safe',     cls: 'popup-status-safe'     };
}

// fitToMarkers=true auto-zooms to the marker bounds (used for region/state views)
function initGeoInventoryMap(stockists, fitToMarkers) {
  if (geoMap) {
    try { geoMap.remove(); } catch(e) {}
    geoMap = null;
  }

  const el = document.getElementById('geo-inventory-map');
  if (!el) return;

  if (typeof L === 'undefined') {
    el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#718096;font-size:13px;">Map library unavailable — check network connection</div>';
    return;
  }

  geoMap = L.map('geo-inventory-map', { zoomControl: true }).setView([22.5937, 78.9629], 5);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
    maxZoom: 18
  }).addTo(geoMap);

  const markerGroup = L.featureGroup();

  stockists.forEach(function(s) {
    if (!s.lat || !s.lng) return;

    const daysMin  = (s.min_days_to_expiry !== null && s.min_days_to_expiry !== undefined) ? s.min_days_to_expiry : 999;
    const colour   = getRiskColour(daysMin);
    const risk     = getRiskLabelInfo(daysMin);
    const batches  = s.batches_at_risk || s.critical_batches || 0;
    const exposure = s.risk_value || s.financial_exposure || 0;
    const formatted = '₹' + (exposure / 100000).toFixed(1) + 'L';

    const marker = L.circleMarker([s.lat, s.lng], {
      radius:      batches > 5 ? 12 : batches > 2 ? 9 : 7,
      fillColor:   colour,
      color:       '#FFFFFF',
      weight:      2,
      opacity:     1,
      fillOpacity: 0.85
    });

    marker.bindPopup(`
      <div class="popup-name">${s.name}</div>
      <div style="color:#718096;font-size:12px">${s.city ? s.city + ', ' : ''}${s.state || ''}</div>
      <div class="${risk.cls}" style="margin-top:4px">&#9651; ${risk.label} &mdash; ${batches} batch${batches !== 1 ? 'es' : ''}</div>
      <div style="margin-top:2px">Exposure: <strong>${formatted}</strong></div>
      <div style="color:#718096;font-size:11px;margin-top:4px">Min expiry: ${daysMin === 999 ? 'N/A' : daysMin + ' days'}</div>
    `);

    markerGroup.addLayer(marker);
  });

  markerGroup.addTo(geoMap);

  if (fitToMarkers && markerGroup.getLayers().length > 0) {
    geoMap.fitBounds(markerGroup.getBounds().pad(0.3), { maxZoom: 9 });
  }

  setTimeout(function() { if (geoMap) geoMap.invalidateSize(true); }, 100);
  setTimeout(function() { if (geoMap) geoMap.invalidateSize(true); }, 300);
  setTimeout(function() { if (geoMap) geoMap.invalidateSize(true); }, 600);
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
    ${scMapSectionHTML()}
    <div class="geo-table-header">
      <h3 class="geo-table-title">All India — Regional Overview</h3>
      <span class="geo-table-hint">Click a row to drill into states</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);
  const genId = ++mapGenerationId;
  requestAnimationFrame(function() {
    if (genId !== mapGenerationId) return;
    initSupplyChainMap('geo-inventory-map');
  });
}

// Fetch real geo data (with min_days_to_expiry) then init the India-level map.
// genId guards against the user navigating to a region/state view before the fetch completes.
async function loadAndRenderMap(genId) {
  await new Promise(resolve => requestAnimationFrame(resolve));
  if (genId !== mapGenerationId) return;

  try {
    const res = await fetch(`${API_BASE}/api/stockists/geo`);
    if (genId !== mapGenerationId) return;
    if (res.ok) {
      const json = await res.json();
      const data = (json.stockists || json.data || json);
      if (Array.isArray(data) && data.length > 0) {
        if (genId !== mapGenerationId) return;
        initGeoInventoryMap(data, false);
        return;
      }
    }
  } catch (e) { /* fall through to stockist-derived data */ }

  if (genId !== mapGenerationId) return;
  initGeoInventoryMap(allStockists.map(s => ({
    ...s,
    min_days_to_expiry: s.risk_score >= 70 ? 20 : s.risk_score >= 50 ? 45 : 80
  })), false);
}

// ── Level 1: State table ───────────────────────────────────────────────────────

function renderStateTable(content, region) {
  destroySupplyChainMap();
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
    ${mapSectionHTML(region + ' Region — Distribution Map')}
    <div class="geo-table-header">
      <h3 class="geo-table-title">${region} Region — State Breakdown</h3>
      <span class="geo-table-hint">Click a state to view stockists</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);

  const genId = ++mapGenerationId;
  requestAnimationFrame(function() {
    if (genId !== mapGenerationId) return;
    const regionStockists = allStockists
      .filter(s => s.region === region)
      .map(s => ({
        ...s,
        min_days_to_expiry: s.risk_score >= 70 ? 20 : s.risk_score >= 50 ? 45 : 80
      }));
    initGeoInventoryMap(regionStockists, true);
  });
}

// ── Level 2: City table ─────────────────────────────────────────────────────────

function renderCityTable(content, state) {
  destroySupplyChainMap();
  const cities = [...new Set(allStockists.filter(s => s.state === state).map(s => s.city))].sort();

  const rowsHTML = cities.map(city => {
    const stockists = allStockists.filter(s => s.state === state && s.city === city);
    const agg = aggregateStockists(stockists);
    if (!agg) return '';

    return `
      <tr class="geo-row clickable" data-action="city" data-state="${state}" data-city="${city}">
        <td class="col-name">${city}</td>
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
    ${th('City')}${th('Status')}${th('Health %', 'class="col-num"')}
    ${th('Stockists', 'class="col-num"')}${th('Batches at Risk', 'class="col-num"')}
    ${th('Risk Exposure', 'class="col-val"')}${th('')}
  `;

  content.innerHTML = `
    ${mapSectionHTML(state + ' — City Breakdown')}
    <div class="geo-table-header">
      <h3 class="geo-table-title">${state} — Cities</h3>
      <span class="geo-table-hint">Click a city to view distribution points</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);

  const genId = ++mapGenerationId;
  requestAnimationFrame(function() {
    if (genId !== mapGenerationId) return;
    const stateStockists = allStockists
      .filter(s => s.state === state)
      .map(s => ({
        ...s,
        min_days_to_expiry: s.risk_score >= 70 ? 20 : s.risk_score >= 50 ? 45 : 80
      }));
    initGeoInventoryMap(stateStockists, true);
  });
}

// ── Level 3: Stockist table ─────────────────────────────────────────────────────

function renderStockistTable(content, state, city) {
  destroySupplyChainMap();
  const stockists = allStockists.filter(s => s.state === state && (!city || s.city === city));

  const rowsHTML = stockists.map(s => {
    const riskColor = s.risk_score >= 70 ? 'var(--critical)' : s.risk_score >= 50 ? 'var(--warning)' : 'var(--healthy)';
    const typeMap   = { super_stockist: 'SUPER', sub_stockist: 'SUB', stockist: 'DIST' };
    const typeLabel = typeMap[s.type] || s.type.toUpperCase();

    return `
      <tr class="geo-row clickable" data-action="stockist" data-stockist-id="${s.id}" data-town="${s.town || s.city}">
        <td class="col-name">
          ${s.name}
          ${s.has_cold_chain_risk ? '<span class="cold-tag">❄</span>' : ''}
        </td>
        <td class="col-city">${s.town || s.city}</td>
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
    ${th('Stockist')}${th('Town')}${th('Type')}
    ${th('Risk Score', 'class="col-num"')}${th('Return Rate', 'class="col-num"')}
    ${th('Batches at Risk', 'class="col-num"')}${th('Risk Exposure', 'class="col-val"')}${th('')}
  `;

  content.innerHTML = `
    ${mapSectionHTML((city || state) + ' — Stockist Distribution Map')}
    <div class="geo-table-header">
      <h3 class="geo-table-title">${city ? city + ', ' + state : state} — Distribution Points</h3>
      <span class="geo-table-hint">Click a stockist to view their inventory</span>
    </div>
    ${tableWrap(head, rowsHTML)}
  `;

  bindDrills(content);

  const genId = ++mapGenerationId;
  requestAnimationFrame(function() {
    if (genId !== mapGenerationId) return;
    const stateStockists = allStockists
      .filter(s => s.state === state)
      .map(s => ({
        ...s,
        min_days_to_expiry: s.risk_score >= 70 ? 20 : s.risk_score >= 50 ? 45 : 80
      }));
    initGeoInventoryMap(stateStockists, true);
  });
}

// ── Level 3: Batch table ───────────────────────────────────────────────────────

async function renderBatchTable(content, stockistId) {
  destroySupplyChainMap();
  const stockist = getStockist(stockistId);
  content.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';

  try {
    const { stockist: detail, inventory } = await fetch(`${API_BASE}/api/stockists/${stockistId}`).then(r => r.json());

    const riskColor = detail.risk_score >= 70 ? 'var(--critical)' : detail.risk_score >= 50 ? 'var(--warning)' : 'var(--healthy)';

    const rowsHTML = inventory.map(item => {
      const daysColor = item.days_to_expiry <=  90 ? 'var(--critical)' :
                        item.days_to_expiry <= 270 ? 'var(--warning)'  :
                        item.days_to_expiry <= 365 ? 'var(--watch)'    : 'var(--healthy)';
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
          <td><span class="tier-badge tier-${item.tier}">${item.tier.replace(/-/g, ' ').toUpperCase()}</span></td>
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

  content.querySelectorAll('[data-action="city"]').forEach(row => {
    row.addEventListener('click', () => {
      drillDown({ level: 'city', state: row.dataset.state, city: row.dataset.city, label: row.dataset.city });
    });
  });

  content.querySelectorAll('[data-action="stockist"]').forEach(row => {
    row.addEventListener('click', () => {
      const s = getStockist(row.dataset.stockistId);
      drillDown({ level: 'stockist', stockistId: row.dataset.stockistId, label: row.dataset.town || (s ? s.name : row.dataset.stockistId) });
    });
  });
}
