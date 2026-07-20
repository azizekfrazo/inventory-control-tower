import { API_BASE, formatRupees, parseMarkdown } from './app.js';

let chatHistory = [];

export async function renderAI(container) {
  container.innerHTML = buildAILayout();
  loadContextPanel();
  bindChat();

  // Check for pre-fill from batch detail
  const prefill = sessionStorage.getItem('ai-prefill');
  if (prefill) {
    sessionStorage.removeItem('ai-prefill');
    const textarea = document.getElementById('chat-input');
    if (textarea) {
      textarea.value = prefill;
      autoResizeTextarea(textarea);
    }
  }
}

function buildAILayout() {
  const prompts = [
    'Which batches will expire in the next 2 weeks?',
    'Which stockist has the highest financial exposure?',
    'Suggest redistribution for OncoClear batch ONC-2311-015',
    'How much cold chain inventory is at risk today?',
    'Which therapy area has the most expiry risk?',
    'Summarize the top actions I need to take today'
  ];

  return `
    <div class="ai-layout">
      <!-- Context Panel -->
      <div class="ai-context-panel" id="ai-context-panel">
        <div class="context-card">
          <div class="context-card-title">AI Context Summary</div>
          <div id="context-stats">
            <div class="loading-spinner" style="margin:10px auto;width:20px;height:20px;border-width:1.5px"></div>
          </div>
        </div>
        <div class="context-card">
          <div class="context-card-title">Top Risk Stockists</div>
          <div id="context-stockists">
            <div class="loading-spinner" style="margin:10px auto;width:20px;height:20px;border-width:1.5px"></div>
          </div>
        </div>
        <div class="context-card" style="background:var(--accent-muted);border-color:rgba(99,102,241,0.25)">
          <div class="context-card-title" style="color:var(--accent)">What the AI knows</div>
          <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.7">
            <div>✓ All batch expiry dates &amp; quantities</div>
            <div>✓ Stockist locations &amp; risk scores</div>
            <div>✓ Inventory positions per stockist</div>
            <div>✓ Cold chain requirements</div>
            <div>✓ Daily sales velocity data</div>
          </div>
        </div>
      </div>

      <!-- Chat Window -->
      <div class="chat-window">
        <div class="chat-messages" id="chat-messages">
          <div class="chat-welcome">
            <div class="chat-welcome-icon">✦</div>
            <h3>AI Assistant – Near-Expiry Intelligence</h3>
            <p>Ask me anything about your batch expiry risks, stockist performance, or supply chain actions.</p>
            <div class="suggested-prompts" id="suggested-prompts">
              ${prompts.map(p => `<button class="prompt-pill" data-prompt="${p}">${p}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="chat-input-area">
          <div class="chat-input-row">
            <textarea
              id="chat-input"
              class="chat-textarea"
              placeholder="Ask about expiry risks, stockist actions, redistribution…"
              rows="1"
            ></textarea>
            <button class="chat-send-btn" id="chat-send">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M14 8L2 2l3 6-3 6 12-6z" fill="white"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function loadContextPanel() {
  try {
    const [summary, stockists] = await Promise.all([
      fetch(`${API_BASE}/api/dashboard/summary`).then(r => r.json()),
      fetch(`${API_BASE}/api/stockists`).then(r => r.json()),
    ]);

    const statsEl = document.getElementById('context-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        ${contextRowLink('Critical Batches', `<span style="color:var(--critical);font-weight:600">${summary.criticalBatches}</span>`, '/batches?tier=critical')}
        ${contextRowLink('Warning Batches',  `<span style="color:var(--warning);font-weight:600">${summary.warningBatches}</span>`, '/batches?tier=warning')}
        ${contextRow('Total Risk Value', formatRupees(summary.totalRiskValue))}
        ${contextRowLink('Cold Chain at Risk', `${summary.coldChainAtRisk} batches`, '/batches?coldchain=true&tier=critical')}
        ${contextRowLink('High Risk Stockists', summary.highRiskStockists, '/stockists?minRisk=65')}
      `;
    }

    const stockistsEl = document.getElementById('context-stockists');
    if (stockistsEl) {
      const top3 = stockists.slice(0, 3);
      stockistsEl.innerHTML = top3.map(s => `
        <div class="context-stat-row">
          <span class="context-stat-label" style="flex:1">${s.name}</span>
          <span class="context-stat-value" style="color:${s.risk_score >= 70 ? 'var(--critical)' : 'var(--warning)'}">${s.risk_score}/100</span>
        </div>
      `).join('');
    }
  } catch (err) {
    // Context panel is non-critical, fail silently
  }
}

function contextRow(label, value) {
  return `
    <div class="context-stat-row">
      <span class="context-stat-label">${label}</span>
      <span class="context-stat-value">${value}</span>
    </div>
  `;
}

function contextRowLink(label, value, href) {
  return `
    <a href="${href}" class="context-stat-row ai-stat-link">
      <span class="context-stat-label">${label}</span>
      <span class="context-stat-value">${value}</span>
    </a>
  `;
}

function bindChat() {
  const input  = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');

  if (!input || !sendBtn) return;

  input.addEventListener('input', () => autoResizeTextarea(input));

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  sendBtn.addEventListener('click', sendMessage);

  document.querySelectorAll('.prompt-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      input.value = pill.dataset.prompt;
      autoResizeTextarea(input);
      sendMessage();
    });
  });
}

function autoResizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 100) + 'px';
}

async function sendMessage() {
  const input   = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');
  if (!input) return;

  const text = input.value.trim();
  if (!text) return;

  // Hide suggested prompts after first message
  const suggestionsEl = document.getElementById('suggested-prompts');
  if (suggestionsEl) suggestionsEl.closest('.chat-welcome') && (suggestionsEl.closest('.chat-welcome').style.display = 'none');

  input.value = '';
  input.style.height = 'auto';
  if (sendBtn) sendBtn.disabled = true;

  appendMessage('user', text);

  const thinkingId = appendThinking();
  chatHistory.push({ role: 'user', content: text });

  try {
    const res = await fetch(`${API_BASE}/api/ai/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: chatHistory.slice(-10) })
    });

    const data = await res.json();
    removeThinking(thinkingId);

    if (data.error) {
      appendMessage('ai', `Error: ${data.error}`);
    } else {
      appendMessage('ai', data.reply);
      chatHistory.push({ role: 'assistant', content: data.reply });
    }
  } catch (err) {
    removeThinking(thinkingId);
    appendMessage('ai', `Network error: ${err.message}`);
  } finally {
    if (sendBtn) sendBtn.disabled = false;
    if (input) input.focus();
  }
}

function appendMessage(role, text) {
  const messages = document.getElementById('chat-messages');
  if (!messages) return;

  const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const div = document.createElement('div');
  div.className = `message ${role === 'user' ? 'user-msg' : 'ai-msg'}`;

  const content = role === 'ai' ? parseMarkdown(text) : escapeHTML(text);
  div.innerHTML = `
    <div class="message-bubble">${content}</div>
    <span class="message-time">${now}</span>
  `;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function appendThinking() {
  const messages = document.getElementById('chat-messages');
  if (!messages) return null;

  const id = 'thinking-' + Date.now();
  const div = document.createElement('div');
  div.className = 'message ai-msg';
  div.id = id;
  div.innerHTML = `
    <div class="thinking-indicator">
      <div class="thinking-dot"></div>
      <div class="thinking-dot"></div>
      <div class="thinking-dot"></div>
    </div>
  `;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return id;
}

function removeThinking(id) {
  if (id) document.getElementById(id)?.remove();
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
