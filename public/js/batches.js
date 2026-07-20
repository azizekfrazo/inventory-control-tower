import { API_BASE, formatRupees, tierBadge, daysDisplay, navigate } from './app.js';

let allBatches = [];
let therapyAreas = [];
let expandedBatchId = null;

export async function renderBatches(container) {
  try {
    const params = new URLSearchParams(window.location.search);
    const qs = new URLSearchParams();
    if (params.get('tier'))       qs.set('tier', params.get('tier'));
    if (params.get('coldchain'))  qs.set('coldchain', params.get('coldchain'));
    if (params.get('stockistId')) qs.set('stockistId', params.get('stockistId'));
    const query = qs.toString();

    const [batches, areas] = await Promise.all([
      fetch(`${API_BASE}/api/batches${query ? '?' + query : ''}`).then(r => r.json()),
      fetch(`${API_BASE}/api/therapy-areas`).then(r => r.json()),
    ]);
    allBatches = batches;
    therapyAreas = areas;
    container.innerHTML = buildBatchesHTML();
    bindFilters();

    // Reflect exact-tier URL param in the dropdown (coarse KPI buckets like
    // ?tier=critical/warning are already applied server-side, not shown here)
    const exactTiers = ['expired', 'most-critical', 'high-risk', 'watch', 'safe'];
    if (exactTiers.includes(params.get('tier'))) {
      document.getElementById('f-tier').value = params.get('tier');
    }
    if (params.get('coldchain') === 'true') {
      document.getElementById('f-cold').classList.add('active');
    }

    renderTable(allBatches);

    // Auto-highlight/expand a specific batch (from URL or dashboard handoff)
    const batchId = params.get('batchId') || sessionStorage.getItem('highlight-batch');
    if (batchId) {
      sessionStorage.removeItem('highlight-batch');
      setTimeout(() => expandBatchRow(batchId), 150);
    }
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load batches: ${err.message}</div>`;
  }
}

function buildBatchesHTML() {
  return `
    <div class="filter-bar">
      <select id="f-tier">
        <option value="">All Tiers</option>
        <option value="expired">Expired</option>
        <option value="most-critical">Most Critical (0–45d)</option>
        <option value="critical">Critical (46–90d)</option>
        <option value="high-risk">High Risk (91–180d)</option>
        <option value="warning">Warning (181–270d)</option>
        <option value="watch">Watch (271–365d)</option>
        <option value="safe">Safe (&gt;365d)</option>
      </select>
      <select id="f-region">
        <option value="">All Regions</option>
        <option value="North">North</option>
        <option value="South">South</option>
        <option value="East">East</option>
        <option value="West">West</option>
        <option value="Central">Central</option>
        <option value="Northeast">Northeast</option>
      </select>
      <select id="f-therapy">
        <option value="">All Therapy Areas</option>
        ${therapyAreas.map(a => `<option value="${a}">${a}</option>`).join('')}
      </select>
      <button class="filter-toggle" id="f-cold">❄ Cold Chain Only</button>
      <input class="filter-search" id="f-search" type="text" placeholder="Search product or batch…">
    </div>
    <div class="table-card" id="batches-table-wrap">
      <div class="table-scroll">
        <table class="data-table" id="batches-table">
          <thead>
            <tr>
              <th>Tier</th>
              <th>Product</th>
              <th>Batch No.</th>
              <th>Therapy</th>
              <th>Category</th>
              <th>Expiry</th>
              <th>Days Left</th>
              <th>Total Qty</th>
              <th>Risk Value</th>
              <th>Stockists</th>
              <th>❄</th>
              <th></th>
            </tr>
          </thead>
          <tbody id="batches-tbody"></tbody>
        </table>
      </div>
    </div>
  `;
}

function bindFilters() {
  const applyFilters = () => {
    const tier    = document.getElementById('f-tier').value;
    const region  = document.getElementById('f-region').value;
    const therapy = document.getElementById('f-therapy').value;
    const coldOnly = document.getElementById('f-cold').classList.contains('active');
    const search  = document.getElementById('f-search').value.toLowerCase().trim();

    let filtered = allBatches;

    if (tier)    filtered = filtered.filter(b => b.tier === tier);
    if (therapy) filtered = filtered.filter(b => b.therapy_area === therapy);
    if (coldOnly) filtered = filtered.filter(b => b.cold_chain);
    if (search)  filtered = filtered.filter(b =>
      b.product_name.toLowerCase().includes(search) ||
      b.batch_number.toLowerCase().includes(search)
    );

    // Region filter: refetch from API with region param, or pre-filter client-side
    // Since region data is per-stockist, we call API for region filter
    if (region) {
      fetch(`${API_BASE}/api/batches?region=${encodeURIComponent(region)}`)
        .then(r => r.json())
        .then(regionBatches => {
          const regionIds = new Set(regionBatches.map(b => b.id));
          const final = filtered.filter(b => regionIds.has(b.id));
          renderTable(final);
        });
      return;
    }

    renderTable(filtered);
  };

  document.getElementById('f-tier').addEventListener('change', applyFilters);
  document.getElementById('f-region').addEventListener('change', applyFilters);
  document.getElementById('f-therapy').addEventListener('change', applyFilters);
  document.getElementById('f-search').addEventListener('input', applyFilters);

  document.getElementById('f-cold').addEventListener('click', function() {
    this.classList.toggle('active');
    applyFilters();
  });
}

function renderTable(batches) {
  const tbody = document.getElementById('batches-tbody');
  if (!tbody) return;

  if (batches.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" class="empty-state">No batches match the current filters.</td></tr>';
    return;
  }

  tbody.innerHTML = batches.map(b => `
    <tr class="batch-row" data-batch-id="${b.id}">
      <td>${tierBadge(b.tier)}</td>
      <td class="col-primary">${b.product_name}${b.cold_chain ? ' <span class="cold-tag">❄</span>' : ''}</td>
      <td class="font-mono text-muted" style="font-size:12px">${b.batch_number}</td>
      <td class="text-muted">${b.therapy_area}</td>
      <td class="text-muted" style="text-transform:capitalize">${b.category}</td>
      <td class="font-mono text-muted" style="font-size:12px">${b.expiry_date}</td>
      <td>${daysDisplay(b.days_to_expiry)}</td>
      <td class="font-mono">${b.total_quantity_at_risk.toLocaleString('en-IN')}</td>
      <td class="risk-value-text">${formatRupees(b.risk_value)}</td>
      <td class="text-muted">${b.stockist_count}</td>
      <td>${b.cold_chain ? '<span class="cold-tag">❄</span>' : ''}</td>
      <td>
        <button class="btn-action expand-btn" data-batch-id="${b.id}">Detail ▾</button>
        ${(b.tier === 'expired' || b.tier === 'most-critical' || b.tier === 'critical') ? `
        <button class="btn-create-task" onclick="openTaskModal('${b.id}', '${b.batch_number}', '${b.product_name.replace(/'/g, "\\'")}', ${b.days_to_expiry}, ${Math.round(b.risk_value)})">+ Create Task</button>` : ''}
      </td>
    </tr>
    <tr class="batch-detail-row" id="detail-row-${b.id}" style="display:none">
      <td colspan="12">
        <div class="batch-detail-inner" id="detail-inner-${b.id}">
          <div class="batch-detail-content" id="detail-content-${b.id}">
            <div class="loading-spinner" style="margin:20px auto"></div>
          </div>
        </div>
      </td>
    </tr>
  `).join('');

  document.querySelectorAll('.batch-row').forEach(row => {
    row.addEventListener('click', e => {
      if (e.target.closest('.expand-btn')) return;
      const id = row.dataset.batchId;
      expandBatchRow(id);
    });
  });

  document.querySelectorAll('.expand-btn').forEach(btn => {
    btn.addEventListener('click', () => expandBatchRow(btn.dataset.batchId));
  });
}

async function expandBatchRow(batchId) {
  if (expandedBatchId === batchId) {
    collapseRow(batchId);
    expandedBatchId = null;
    return;
  }

  // Collapse previous
  if (expandedBatchId) collapseRow(expandedBatchId);

  expandedBatchId = batchId;
  const detailRow  = document.getElementById(`detail-row-${batchId}`);
  const detailInner = document.getElementById(`detail-inner-${batchId}`);
  if (!detailRow || !detailInner) return;

  detailRow.style.display = '';
  setTimeout(() => detailInner.classList.add('expanded'), 10);

  // Update expand button label
  document.querySelectorAll(`.expand-btn[data-batch-id="${batchId}"]`).forEach(b => {
    b.textContent = 'Detail ▴';
  });

  try {
    const { batch, stockists } = await fetch(`${API_BASE}/api/batches/${batchId}`).then(r => r.json());
    const content = document.getElementById(`detail-content-${batchId}`);
    if (!content) return;
    content.innerHTML = buildDetailHTML(batch, stockists);

    content.querySelector('.ask-ai-btn')?.addEventListener('click', () => {
      sessionStorage.setItem('ai-prefill',
        `Analyze batch ${batch.batch_number} (${batch.product_name}). It expires in ${batch.days_to_expiry} days. ` +
        `What actions should I take?`);
      navigate('/ai');
    });
  } catch (err) {
    const content = document.getElementById(`detail-content-${batchId}`);
    if (content) content.innerHTML = `<div class="error-state">Failed to load detail: ${err.message}</div>`;
  }
}

function collapseRow(batchId) {
  const detailInner = document.getElementById(`detail-inner-${batchId}`);
  const detailRow   = document.getElementById(`detail-row-${batchId}`);
  if (detailInner) detailInner.classList.remove('expanded');
  if (detailRow) setTimeout(() => { detailRow.style.display = 'none'; }, 300);
  document.querySelectorAll(`.expand-btn[data-batch-id="${batchId}"]`).forEach(b => {
    b.textContent = 'Detail ▾';
  });
}

function buildDetailHTML(batch, stockists) {
  return `
    <div class="batch-meta">
      <h4>Batch Info</h4>
      ${metaItem('Batch No.',     batch.batch_number)}
      ${metaItem('Product',       batch.product_name)}
      ${metaItem('Therapy Area',  batch.therapy_area)}
      ${metaItem('Category',      batch.category)}
      ${metaItem('Mfg Date',      batch.mfg_date)}
      ${metaItem('Expiry Date',   batch.expiry_date)}
      ${metaItem('Days Remaining', `<span class="days-left days-${batch.tier}">${batch.days_to_expiry}d</span>`)}
      ${metaItem('Status',        `<span class="tier-badge tier-${batch.tier}">${batch.tier.toUpperCase()}</span>`)}
      ${batch.cold_chain ? metaItem('Cold Chain', '<span class="cold-badge">❄ REQUIRED</span>') : ''}
      ${metaItem('Total Qty at Risk', batch.total_quantity_at_risk.toLocaleString('en-IN'))}
      ${metaItem('Risk Value',    `<span class="risk-value-text">${formatRupees(batch.risk_value)}</span>`)}
    </div>
    <div class="batch-stockists">
      <h4>
        <span>Stockist Breakdown (${stockists.length})</span>
        <button class="ask-ai-btn">✦ Ask AI about this batch</button>
      </h4>
      <div class="table-scroll">
        <table class="data-table" style="font-size:12px">
          <thead>
            <tr>
              <th>Stockist</th>
              <th>Region</th>
              <th>Qty</th>
              <th>Daily Sales</th>
              <th>Days-on-Hand</th>
              <th>Will Sell?</th>
              <th>Projected Unsold</th>
            </tr>
          </thead>
          <tbody>
            ${stockists.map(s => `
              <tr>
                <td class="col-primary">${s.stockist_name}</td>
                <td class="text-muted">${s.city}, ${s.state}</td>
                <td class="font-mono">${s.quantity.toLocaleString('en-IN')}</td>
                <td class="font-mono text-muted">${s.avg_daily_sales.toFixed(1)}/day</td>
                <td class="font-mono">${s.days_on_hand === Infinity ? '∞' : s.days_on_hand + 'd'}</td>
                <td><span class="sell-badge ${s.can_sell_before_expiry ? 'sell-yes' : 'sell-no'}">${s.can_sell_before_expiry ? 'YES' : 'NO'}</span></td>
                <td class="font-mono ${s.projected_unsold > 0 ? 'val-danger' : 'val-green'}">${s.projected_unsold.toLocaleString('en-IN')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function metaItem(label, value) {
  return `
    <div class="batch-meta-item">
      <span class="batch-meta-label">${label}</span>
      <span class="batch-meta-value">${value}</span>
    </div>
  `;
}
