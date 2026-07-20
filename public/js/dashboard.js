import { API_BASE, formatRupees, tierBadge, daysDisplay, activeCharts, navigate } from './app.js';

export async function renderDashboard(container) {
  try {
    const [summary, batches, timeline, therapyRisk] = await Promise.all([
      fetch(`${API_BASE}/api/dashboard/summary`).then(r => r.json()),
      fetch(`${API_BASE}/api/batches`).then(r => r.json()),
      fetch(`${API_BASE}/api/charts/expiry-timeline`).then(r => r.json()),
      fetch(`${API_BASE}/api/charts/therapy-risk`).then(r => r.json()),
    ]);

    const top8 = [...batches].sort((a, b) => a.days_to_expiry - b.days_to_expiry).slice(0, 8);

    container.innerHTML = buildDashboardHTML(summary, top8);
    animateKPIs(summary);
    renderTimelineChart(timeline);
    renderTherapyChart(therapyRisk, summary.totalRiskValue);
  } catch (err) {
    container.innerHTML = `<div class="error-state">Failed to load dashboard: ${err.message}</div>`;
  }
}

function buildDashboardHTML(s, batches) {
  const rv = s.totalRiskValue;
  const rvClass = rv > 500000 ? 'danger' : 'amber';

  return `
    <div class="kpi-row">
      <a href="/batches?tier=critical" class="kpi-card kpi-critical kpi-clickable${s.criticalBatches > 0 ? ' has-value' : ''}" style="animation-delay:0ms">
        <div class="kpi-label">Critical Batches</div>
        <div class="kpi-value" data-target="${s.criticalBatches}">${s.criticalBatches}</div>
        <div class="kpi-sub">&le;90 days to expiry</div>
      </a>
      <a href="/batches?tier=warning" class="kpi-card kpi-warning kpi-clickable" style="animation-delay:80ms">
        <div class="kpi-label">Watch Batches</div>
        <div class="kpi-value" data-target="${s.warningBatches}">${s.warningBatches}</div>
        <div class="kpi-sub">&le;270 days to expiry</div>
      </a>
      <div class="kpi-card kpi-watch" style="animation-delay:160ms">
        <div class="kpi-label">Total Risk Value</div>
        <div class="kpi-value" id="kpi-risk-val">${formatRupees(rv)}</div>
        <div class="kpi-sub ${rvClass}">Incl. warning &amp; watch tiers</div>
      </div>
      <a href="/batches?coldchain=true&tier=critical" class="kpi-card kpi-cold kpi-clickable" style="animation-delay:240ms">
        <div class="kpi-label">Cold Chain at Risk</div>
        <div class="kpi-value" data-target="${s.coldChainAtRisk}">${s.coldChainAtRisk}</div>
        <div class="kpi-sub">❄ Temperature-sensitive batches</div>
      </a>
      <a href="/stockists?minRisk=65" class="kpi-card kpi-accent kpi-clickable" style="animation-delay:320ms">
        <div class="kpi-label">High Risk Stockists</div>
        <div class="kpi-value" data-target="${s.highRiskStockists}">${s.highRiskStockists}</div>
        <div class="kpi-sub">Risk score &gt;65</div>
      </a>
    </div>

    <div class="charts-row">
      <div class="chart-card">
        <div class="chart-title">Inventory expiring by week</div>
        <div class="chart-container" style="height:220px">
          <canvas id="timeline-chart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <div class="chart-title">Risk value by therapy area</div>
        <div class="chart-container" style="height:220px">
          <canvas id="therapy-chart"></canvas>
        </div>
      </div>
    </div>

    <div class="section-header">
      <span class="section-title">Highest priority batches</span>
      <span class="section-action" id="view-all-batches">View all batches →</span>
    </div>
    <div class="table-card">
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Tier</th>
              <th>Product</th>
              <th>Batch No.</th>
              <th>Days Left</th>
              <th>Qty at Risk</th>
              <th>Risk Value</th>
              <th>Stockists</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${batches.map(b => `
              <tr>
                <td>${tierBadge(b.tier)}</td>
                <td class="col-primary">${b.product_name}${b.cold_chain ? ' <span class="cold-tag">❄</span>' : ''}</td>
                <td class="font-mono text-muted" style="font-size:12px">${b.batch_number}</td>
                <td>${daysDisplay(b.days_to_expiry)}</td>
                <td class="font-mono">${b.total_quantity_at_risk.toLocaleString('en-IN')}</td>
                <td class="risk-value-text">${formatRupees(b.risk_value)}</td>
                <td class="text-muted">${b.stockist_count}</td>
                <td>
                  <button class="btn-action" data-batch-id="${b.id}">View Detail →</button>
                  ${(b.tier === 'expired' || b.tier === 'most-critical' || b.tier === 'critical') ? `
                  <button class="btn-create-task" onclick="openTaskModal('${b.id}', '${b.batch_number}', '${b.product_name.replace(/'/g, "\\'")}', ${b.days_to_expiry}, ${Math.round(b.risk_value)})">+ Create Task</button>` : ''}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function animateKPIs(summary) {
  const targets = document.querySelectorAll('.kpi-value[data-target]');
  targets.forEach(el => {
    const target = parseInt(el.dataset.target, 10);
    if (isNaN(target) || target === 0) return;
    let start = 0;
    const duration = 800;
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * target);
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = target;
    }
    requestAnimationFrame(step);
  });

  // Wire up action buttons
  document.querySelectorAll('.btn-action[data-batch-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigate('/batches');
      sessionStorage.setItem('highlight-batch', btn.dataset.batchId);
    });
  });

  document.getElementById('view-all-batches')?.addEventListener('click', () => navigate('/batches'));
}

const CHART_COLORS = {
  critical: 'rgba(192,57,43,0.85)',
  warning:  'rgba(230,126,34,0.85)',
  watch:    'rgba(0,77,153,0.8)',
};

function renderTimelineChart(data) {
  const canvas = document.getElementById('timeline-chart');
  if (!canvas) return;
  canvas.height = 220;

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: data.labels,
      datasets: [
        { label: 'Critical', data: data.datasets.critical, backgroundColor: CHART_COLORS.critical, stack: 'a' },
        { label: 'Warning',  data: data.datasets.warning,  backgroundColor: CHART_COLORS.warning,  stack: 'a' },
        { label: 'Watch',    data: data.datasets.watch,    backgroundColor: CHART_COLORS.watch,    stack: 'a' },
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: { color: '#4A5568', font: { size: 11, family: 'DM Sans' }, boxWidth: 10, padding: 14 }
        },
        tooltip: { backgroundColor: '#1A2B3C', borderColor: '#E2E8F0', borderWidth: 1, titleColor: '#FFFFFF', bodyColor: '#94a3b8' }
      },
      scales: {
        x: { stacked: true, grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { color: '#718096', font: { size: 11 } } },
        y: { stacked: true, grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { color: '#718096', font: { size: 11 } } }
      }
    }
  });
  activeCharts.push(chart);
}

function renderTherapyChart(data, totalRisk) {
  const canvas = document.getElementById('therapy-chart');
  if (!canvas) return;
  canvas.height = 220;

  const colors = ['#007A8A','#C0392B','#E67E22','#27AE60','#004D99','#8b5cf6'];

  const chart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: data.map(d => d.therapy_area),
      datasets: [{
        data: data.map(d => Math.round(d.risk_value)),
        backgroundColor: colors,
        borderColor: '#FFFFFF',
        borderWidth: 2,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#4A5568', font: { size: 11, family: 'DM Sans' }, boxWidth: 10, padding: 10 }
        },
        tooltip: {
          backgroundColor: '#1A2B3C',
          borderColor: '#E2E8F0',
          borderWidth: 1,
          titleColor: '#FFFFFF',
          bodyColor: '#94a3b8',
          callbacks: {
            label: ctx => {
              const v = ctx.parsed;
              const label = ctx.label;
              const pct = totalRisk > 0 ? ((v / totalRisk) * 100).toFixed(1) : 0;
              return ` ${label}: ₹${(v/100000).toFixed(2)}L (${pct}%)`;
            }
          }
        }
      }
    },
    plugins: [{
      id: 'centerText',
      afterDraw(chart) {
        const { ctx, chartArea: { left, top, right, bottom } } = chart;
        const cx = (left + right) / 2;
        const cy = (top + bottom) / 2;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 13px "DM Mono", monospace';
        ctx.fillStyle = '#f1f5f9';
        ctx.fillText(formatRupees(totalRisk), cx, cy);
        ctx.font = '400 10px "DM Sans", sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText('total risk', cx, cy + 16);
        ctx.restore();
      }
    }]
  });
  activeCharts.push(chart);
}
