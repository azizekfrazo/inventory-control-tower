import { API_BASE, formatRupees, activeCharts } from './app.js';
import { showToast } from './redistribution.js';

export async function renderWriteOff(container) {
  container.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';
  try {
    const data = await fetch(`${API_BASE}/api/reports/writeoff`).then(r => r.json());
    container.innerHTML = buildUI(data);
    renderCharts(data);
    bindEvents(container, data);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load write-off report: ${err.message}</div>`;
  }
}

function buildUI(data) {
  const s = data.summary;
  const vsPrev = s.vs_previous_period;
  const vsClass = vsPrev === null ? '' : vsPrev < 0 ? 'color:var(--healthy)' : 'color:var(--critical)';
  const vsText = vsPrev === null ? 'No prior data' : `${vsPrev > 0 ? '+' : ''}${vsPrev}% vs last qtr`;

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px">
      <div>
        <div style="font-size:15px;font-weight:500;color:var(--text-primary)">P&L Write-Off Report</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:2px">${s.period_label}</div>
      </div>
      <div style="display:flex;gap:10px">
        <select id="period-select" style="background:var(--bg-surface-2);border:1px solid var(--bg-border);color:var(--text-primary);padding:7px 12px;border-radius:5px;font-size:13px;height:34px">
          <option value="current_quarter">Current Quarter</option>
          <option value="last_quarter">Last Quarter</option>
          <option value="ytd">Year to Date</option>
        </select>
        <button class="btn-action" id="btn-export">↓ Export CSV</button>
        <button class="btn-action" id="btn-log-writeoff" style="background:rgba(245,158,11,0.1);border-color:rgba(245,158,11,0.3);color:var(--warning)">+ Log Write-Off</button>
      </div>
    </div>

    <div class="kpi-row" style="margin-bottom:20px">
      <div class="kpi-card kpi-critical" style="animation-delay:0ms">
        <div class="kpi-label">Write-Offs This Period</div>
        <div class="kpi-value" style="font-size:22px">${formatRupees(s.total_write_off_value)}</div>
        <div class="kpi-sub">${s.total_units_written_off.toLocaleString('en-IN')} units</div>
      </div>
      <div class="kpi-card kpi-warning" style="animation-delay:80ms">
        <div class="kpi-label">Projected Next 30 Days</div>
        <div class="kpi-value" style="font-size:22px">${formatRupees(s.projected_next_30d)}</div>
        <div class="kpi-sub">Based on current velocity</div>
      </div>
      <div class="kpi-card kpi-watch" style="animation-delay:160ms">
        <div class="kpi-label">Units Written Off</div>
        <div class="kpi-value">${s.total_units_written_off}</div>
        <div class="kpi-sub">${s.period_label}</div>
      </div>
      <div class="kpi-card kpi-accent" style="animation-delay:240ms">
        <div class="kpi-label">vs. Previous Period</div>
        <div class="kpi-value" style="font-size:20px;${vsClass}">${vsText}</div>
        <div class="kpi-sub">${vsPrev !== null ? (vsPrev < 0 ? '↓ Improvement' : '↑ Deterioration') : 'First period'}</div>
      </div>
    </div>

    <div class="charts-row" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Actual vs. Projected Write-Offs (12 months)</div>
        <div class="chart-container" style="height:220px"><canvas id="wo-trend-chart"></canvas></div>
      </div>
      <div class="chart-card">
        <div class="chart-title">Write-off value by therapy area</div>
        <div class="chart-container" style="height:220px"><canvas id="wo-therapy-chart"></canvas></div>
      </div>
    </div>

    <div class="page-tabs" style="margin-bottom:16px">
      <button class="page-tab active" data-tab="product">By Product</button>
      <button class="page-tab" data-tab="region">By Region</button>
      <button class="page-tab" data-tab="log">Full Log</button>
    </div>

    <div id="tab-product" class="tab-pane">${buildByProduct(data.by_product)}</div>
    <div id="tab-region" class="tab-pane" style="display:none">${buildByRegion(data.by_region)}</div>
    <div id="tab-log" class="tab-pane" style="display:none">${buildLog(data.full_log)}</div>

    ${modalHTML()}
  `;
}

function buildByProduct(rows) {
  if (!rows.length) return emptyTable('No write-off records for this period.');
  return `<div class="table-card"><div class="table-scroll"><table class="data-table">
    <thead><tr><th>Product</th><th>Therapy Area</th><th>Units</th><th>Value</th><th>% of Total</th></tr></thead>
    <tbody>${rows.map(r => `<tr>
      <td class="col-primary">${r.product_name}</td>
      <td style="color:var(--text-secondary)">${r.therapy_area}</td>
      <td class="font-mono">${r.units}</td>
      <td style="color:var(--critical)">${formatRupees(r.value)}</td>
      <td><div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1;height:4px;background:var(--bg-border);border-radius:2px;max-width:80px">
          <div style="height:100%;width:${r.pct}%;background:var(--critical);border-radius:2px"></div>
        </div>${r.pct}%</div></td>
    </tr>`).join('')}</tbody></table></div></div>`;
}

function buildByRegion(rows) {
  if (!rows.length) return emptyTable('No write-off records for this period.');
  return `<div class="table-card"><div class="table-scroll"><table class="data-table">
    <thead><tr><th>Region</th><th>Units</th><th>Value</th><th>% of Total</th></tr></thead>
    <tbody>${rows.map(r => `<tr>
      <td class="col-primary">${r.region}</td>
      <td class="font-mono">${r.units}</td>
      <td style="color:var(--critical)">${formatRupees(r.value)}</td>
      <td><div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1;height:4px;background:var(--bg-border);border-radius:2px;max-width:80px">
          <div style="height:100%;width:${r.pct}%;background:var(--warning);border-radius:2px"></div>
        </div>${r.pct}%</div></td>
    </tr>`).join('')}</tbody></table></div></div>`;
}

function buildLog(rows) {
  if (!rows.length) return emptyTable('No write-off records logged for this period. Use "Log Write-Off" to record one.');
  return `<div class="table-card"><div class="table-scroll"><table class="data-table">
    <thead><tr><th>Date</th><th>Batch</th><th>Product</th><th>Stockist</th><th>Qty</th><th>Value</th><th>Notes</th></tr></thead>
    <tbody>${rows.map(r => `<tr>
      <td style="color:var(--text-muted);font-size:12px">${r.write_off_date}</td>
      <td class="font-mono" style="font-size:12px">${r.batch_number}</td>
      <td class="col-primary">${r.product_name}</td>
      <td style="color:var(--text-secondary)">${r.stockist_name}</td>
      <td class="font-mono">${r.quantity}</td>
      <td style="color:var(--critical)">${formatRupees(r.write_off_value)}</td>
      <td style="color:var(--text-muted);font-size:12px;max-width:200px;overflow:hidden;text-overflow:ellipsis">${r.notes || '—'}</td>
    </tr>`).join('')}</tbody></table></div></div>`;
}

function emptyTable(msg) {
  return `<div class="empty-state">${msg}</div>`;
}

function modalHTML() {
  return `
    <div id="wo-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:1000;display:flex;align-items:center;justify-content:center" onclick="if(event.target===this)this.style.display='none'">
      <div style="background:var(--bg-surface);border:1px solid var(--bg-border);border-radius:10px;padding:28px;width:420px;max-width:90vw">
        <div style="font-size:15px;font-weight:500;color:var(--text-primary);margin-bottom:20px">Log Write-Off</div>
        <div class="form-group"><label class="form-label">Batch (near-expiry)</label>
          <select id="wo-batch" class="form-input" onchange="loadWoStockists(this.value)">
            <option value="">Loading batches…</option>
          </select>
        </div>
        <div class="form-group"><label class="form-label">Stockist</label>
          <select id="wo-stockist" class="form-input"><option value="">Select batch first</option></select>
        </div>
        <div class="form-group"><label class="form-label">Quantity</label>
          <input type="number" id="wo-qty" class="form-input" placeholder="Units to write off" min="1">
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea id="wo-notes" class="form-input" rows="3" placeholder="Reason for write-off…" style="resize:vertical"></textarea>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
          <button onclick="document.getElementById('wo-modal').style.display='none'" style="font-size:13px;color:var(--text-muted);padding:7px 16px;border-radius:5px;border:1px solid var(--bg-border);background:var(--bg-surface-2);cursor:pointer">Cancel</button>
          <button id="wo-submit" class="btn-action" style="background:rgba(245,158,11,0.1);border-color:rgba(245,158,11,0.3);color:var(--warning)">Submit Write-Off</button>
        </div>
      </div>
    </div>`;
}

function renderCharts(data) {
  // Trend chart
  const trendCanvas = document.getElementById('wo-trend-chart');
  if (trendCanvas) {
    const chart = new Chart(trendCanvas, {
      type: 'bar',
      data: {
        labels: data.monthly_trend.map(m => m.month),
        datasets: [
          {
            label: 'Actual',
            data: data.monthly_trend.map(m => m.actual || 0),
            backgroundColor: 'rgba(239,68,68,0.75)'
          },
          {
            label: 'Projected',
            data: data.monthly_trend.map(m => m.projected || 0),
            backgroundColor: 'rgba(245,158,11,0.5)',
            borderColor: 'rgba(245,158,11,0.8)',
            borderWidth: 1,
            borderDash: [4, 4]
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#94a3b8', font: { size: 11 }, boxWidth: 10, padding: 12 } },
          tooltip: { backgroundColor: '#1a2235', borderColor: '#1e2d45', borderWidth: 1, titleColor: '#f1f5f9', bodyColor: '#94a3b8' }
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8', font: { size: 10 }, maxRotation: 45 } },
          y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8', font: { size: 11 }, callback: v => v >= 1e5 ? `₹${(v/1e5).toFixed(1)}L` : `₹${v}` } }
        }
      }
    });
    activeCharts.push(chart);
  }

  // Therapy donut chart
  const therapyCanvas = document.getElementById('wo-therapy-chart');
  if (therapyCanvas && data.by_therapy_area.length) {
    const colors = ['#ef4444','#f59e0b','#6366f1','#10b981','#06b6d4','#8b5cf6'];
    const chart = new Chart(therapyCanvas, {
      type: 'doughnut',
      data: {
        labels: data.by_therapy_area.map(t => t.therapy_area),
        datasets: [{
          data: data.by_therapy_area.map(t => Math.round(t.value)),
          backgroundColor: colors,
          borderColor: '#111827',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '60%',
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 }, boxWidth: 10, padding: 10 } },
          tooltip: { backgroundColor: '#1a2235', borderColor: '#1e2d45', borderWidth: 1, titleColor: '#f1f5f9', bodyColor: '#94a3b8' }
        }
      }
    });
    activeCharts.push(chart);
  } else if (therapyCanvas) {
    therapyCanvas.closest('.chart-card').innerHTML = '<div class="chart-title">Write-off value by therapy area</div><div class="empty-state" style="padding:60px 0">No data for this period</div>';
  }
}

function bindEvents(container, data) {
  container.querySelectorAll('.page-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.page-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      container.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
      document.getElementById(`tab-${btn.dataset.tab}`).style.display = '';
    });
  });

  document.getElementById('btn-export')?.addEventListener('click', () => {
    const period = document.getElementById('period-select')?.value || 'current_quarter';
    window.location.href = `/api/reports/writeoff/export?period=${period}`;
  });

  document.getElementById('btn-log-writeoff')?.addEventListener('click', async () => {
    const modal = document.getElementById('wo-modal');
    modal.style.display = 'flex';
    const batches = await fetch('/api/reports/near-expiry-batches').then(r => r.json());
    const sel = document.getElementById('wo-batch');
    sel.innerHTML = '<option value="">Select batch…</option>' + batches.map(b => `<option value="${b.id}">${b.batch_number} — ${b.product_name} (${b.dte}d left)</option>`).join('');
  });

  window.loadWoStockists = async (batchId) => {
    if (!batchId) return;
    const stockists = await fetch(`/api/reports/batch-stockists/${batchId}`).then(r => r.json());
    document.getElementById('wo-stockist').innerHTML = stockists.map(s => `<option value="${s.stockist_id}">${s.name} (${s.quantity} units)</option>`).join('');
  };

  document.getElementById('wo-submit')?.addEventListener('click', async () => {
    const batch_id = document.getElementById('wo-batch').value;
    const stockist_id = document.getElementById('wo-stockist').value;
    const quantity = parseInt(document.getElementById('wo-qty').value);
    const notes = document.getElementById('wo-notes').value;
    if (!batch_id || !stockist_id || !quantity) { showToast('Please fill all required fields', 'error'); return; }
    const result = await fetch('/api/reports/writeoff', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch_id, stockist_id, quantity, notes })
    }).then(r => r.json());
    if (result.error) { showToast(result.error, 'error'); return; }
    document.getElementById('wo-modal').style.display = 'none';
    showToast(`Write-off logged: ${formatRupees(result.write_off_value)} ✓`, 'success');
    setTimeout(() => window.location.reload(), 1500);
  });

  document.getElementById('period-select')?.addEventListener('change', async (e) => {
    const newData = await fetch(`/api/reports/writeoff?period=${e.target.value}`).then(r => r.json());
    renderWriteOff(container);
  });
}
