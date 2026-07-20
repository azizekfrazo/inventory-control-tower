import { API_BASE, formatRupees } from './app.js';

let allStockists = [];
let currentSort = 'risk_score';

export async function renderStockists(container) {
  try {
    const stockists = await fetch(`${API_BASE}/api/stockists`).then(r => r.json());
    allStockists = stockists;
    container.innerHTML = buildStockistsHTML(stockists);
    bindSortButtons();

    const params = new URLSearchParams(window.location.search);
    const minRisk = parseInt(params.get('minRisk'), 10);
    const filtered = !isNaN(minRisk) ? allStockists.filter(s => s.risk_score >= minRisk) : allStockists;
    renderGrid(filtered);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load stockists: ${err.message}</div>`;
  }
}

function buildStockistsHTML(stockists) {
  const total = stockists.length;
  const highRisk = stockists.filter(s => s.risk_score >= 70).length;
  const totalExposure = stockists.reduce((acc, s) => acc + (s.risk_value || 0), 0);

  return `
    <div class="stockists-summary-bar">
      <div class="summary-stats">
        <span class="summary-stat"><strong>${total}</strong> stockists</span>
        <span class="summary-stat"><strong style="color:var(--critical)">${highRisk}</strong> high risk</span>
        <span class="summary-stat"><strong>${formatRupees(totalExposure)}</strong> total exposure</span>
      </div>
      <div class="stockist-sort-bar">
        <span class="sort-label">Sort by</span>
        <button class="sort-btn active" data-sort="risk_score">Risk Score</button>
        <button class="sort-btn" data-sort="risk_value">Risk Value</button>
        <button class="sort-btn" data-sort="batches_at_risk">Batches at Risk</button>
        <button class="sort-btn" data-sort="return_rate">Return Rate</button>
      </div>
    </div>
    <div class="stockist-grid" id="stockist-grid"></div>
  `;
}

function bindSortButtons() {
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSort = btn.dataset.sort;
      const sorted = [...allStockists].sort((a, b) => (b[currentSort] || 0) - (a[currentSort] || 0));
      renderGrid(sorted);
    });
  });
}

function renderGrid(stockists) {
  const grid = document.getElementById('stockist-grid');
  if (!grid) return;

  if (stockists.length === 0) {
    grid.innerHTML = '<div class="empty-state">No stockists found.</div>';
    return;
  }

  grid.innerHTML = stockists.map((s, i) => buildCard(s, i)).join('');
  setTimeout(() => {
    grid.querySelectorAll('.risk-bar-fill').forEach(el => {
      const width = el.dataset.width;
      el.style.width = width + '%';
    });
  }, 50);
}

function buildCard(s, index) {
  const riskClass = s.risk_score >= 70 ? 'risk-high' : s.risk_score >= 50 ? 'risk-medium' : 'risk-low';
  const riskBg    = s.risk_score >= 70 ? 'var(--critical-muted)' : s.risk_score >= 50 ? 'var(--warning-muted)' : 'var(--healthy-muted)';
  const barColor  = s.risk_score >= 70 ? 'var(--critical)' : s.risk_score >= 50 ? 'var(--warning)' : 'var(--healthy)';
  const typeLabel = typeLabelMap[s.type] || s.type;

  const delay = (index % 6) * 60;

  return `
    <div class="stockist-card" style="opacity:0;animation:fadeSlideIn 350ms ease ${delay}ms forwards">
      <div class="stockist-card-header">
        <div>
          <div class="stockist-name">${s.name}</div>
          <div class="stockist-location">${s.city}, ${s.state} &middot; ${s.region}</div>
        </div>
        <span class="type-badge">${typeLabel}</span>
      </div>

      <div class="risk-score-section">
        <span class="risk-score-label">Risk Score</span>
        <span class="risk-score-value ${riskClass}"
              style="background:${riskBg};padding:2px 10px;border-radius:6px">${s.risk_score}</span>
      </div>
      <div class="risk-bar-track">
        <div class="risk-bar-fill" data-width="${s.risk_score}"
             style="background:${barColor};width:0%"></div>
      </div>

      <div class="stockist-card-footer">
        <div class="stockist-stat">
          <span class="stockist-stat-label">Return Rate</span>
          <span class="stockist-stat-value">${s.return_rate.toFixed(1)}%</span>
        </div>
        <div class="stockist-stat">
          <span class="stockist-stat-label">Batches at Risk</span>
          <a href="/batches?stockistId=${s.id}" class="batch-count-link">${s.batches_at_risk} batches</a>
        </div>
        <div class="stockist-stat">
          <span class="stockist-stat-label">Exposure</span>
          <span class="stockist-stat-value">${formatRupees(s.risk_value)}</span>
        </div>
        ${s.has_cold_chain_risk ? `
        <div class="stockist-stat" style="margin-top:4px">
          <span class="cold-badge">❄ Cold chain risk</span>
        </div>` : ''}
      </div>
    </div>
  `;
}

const typeLabelMap = {
  super_stockist: 'SUPER STOCKIST',
  stockist:       'STOCKIST',
  sub_stockist:   'SUB-STOCKIST'
};
