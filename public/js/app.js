import { renderDashboard } from './dashboard.js';
import { renderBatches }   from './batches.js';
import { renderStockists } from './stockists.js';
import { renderAI }        from './ai-assistant.js';
import { renderGeoInventory } from './geo-inventory.js';
import { renderRedistribution } from './redistribution.js';
import { renderReplenishment }  from './replenishment.js';
import { renderWriteOff }       from './writeoff.js';
import { renderAlerts }         from './alerts-mgmt.js';
import { renderDigest }         from './digest-mgmt.js';
import { initSidebarLock }      from './sidebar-lock.js';
import { initTaskModal }        from './tasks.js';

export const API_BASE = '';

// ── Shared utilities ──────────────────────────────────────────────────────────

export function formatRupees(value) {
  if (value === null || value === undefined) return '₹0';
  if (value < 1000)       return `₹${Math.round(value).toLocaleString('en-IN')}`;
  if (value < 100000)     return `₹${(value / 1000).toFixed(1)}K`;
  if (value < 10000000)   return `₹${(value / 100000).toFixed(2)}L`;
  return `₹${(value / 10000000).toFixed(2)}Cr`;
}

export function tierBadge(tier) {
  return `<span class="tier-badge tier-${tier}">${tier.replace(/-/g, ' ').toUpperCase()}</span>`;
}

export function daysDisplay(days) {
  const cls = days <   0 ? 'expired' :
              days <=  45 ? 'most-critical' :
              days <=  90 ? 'critical' :
              days <= 180 ? 'high-risk' :
              days <= 270 ? 'warning' :
              days <= 365 ? 'watch' : 'safe';
  return `<span class="days-left days-${cls}">${days}d</span>`;
}

export function parseMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`)
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[ul|li|p])(.+)$/gm, '<p>$1</p>')
    .replace(/<p><\/p>/g, '');
}

// ── Active chart instances (destroy on navigate) ──────────────────────────────

export let activeCharts = [];

export function clearCharts() {
  activeCharts.forEach(c => { try { c.destroy(); } catch(_){} });
  activeCharts = [];
}

// ── Router ─────────────────────────────────────────────────────────────────────

const routes = {
  '/':               { render: renderDashboard,      title: 'Overview',              page: 'overview'      },
  '/batches':        { render: renderBatches,         title: 'Batch Explorer',        page: 'batches'       },
  '/stockists':      { render: renderStockists,       title: 'Stockist View',         page: 'stockists'     },
  '/geo':            { render: renderGeoInventory,    title: 'Geo Inventory',         page: 'geo'           },
  '/redistribution': { render: renderRedistribution,  title: 'Redistribution Planner',page: 'redistribution'},
  '/replenishment':  { render: renderReplenishment,   title: 'Replenishment Planner', page: 'replenishment' },
  '/writeoff':       { render: renderWriteOff,        title: 'P&L Write-Off Report',  page: 'writeoff'      },
  '/alerts':         { render: renderAlerts,          title: 'Alert Management',      page: 'alerts'        },
  '/digest':         { render: renderDigest,          title: 'Digest & Notifications',page: 'digest'        },
  '/ai':             { render: renderAI,              title: 'AI Assistant',          page: 'ai'            },
};

function getRoute(pathname) {
  return routes[pathname] || routes['/'];
}

function updateNav(page) {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });
}

function updateLastUpdated() {
  const el = document.getElementById('last-updated');
  if (el) {
    const now = new Date();
    el.textContent = `Updated ${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
  }
}

export function navigate(path) {
  clearCharts();
  const url = new URL(path, window.location.origin);
  const route = getRoute(url.pathname);
  window.history.pushState({}, '', url.pathname + url.search);
  document.getElementById('page-title').textContent = route.title;
  updateNav(route.page);

  const content = document.getElementById('main-content');
  content.innerHTML = '<div class="initial-loading"><div class="loading-spinner"></div></div>';
  route.render(content);
  updateLastUpdated();
}

// ── Event listeners ───────────────────────────────────────────────────────────

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    navigate(item.getAttribute('href'));
  });
});

// Global delegation for any in-app link (KPI tiles, batch-count links, etc.)
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="/"]');
  if (!link || link.classList.contains('nav-item')) return;
  e.preventDefault();
  navigate(link.getAttribute('href'));
});

window.addEventListener('popstate', () => navigate(window.location.pathname + window.location.search));

document.getElementById('refresh-btn').addEventListener('click', () => {
  navigate(window.location.pathname);
});

// ── Boot ──────────────────────────────────────────────────────────────────────

initSidebarLock();
initTaskModal();
navigate(window.location.pathname);
