const $ = (id) => document.getElementById(id);
const state = {
  session: null,
  assets: [],
  selectedId: null,
  ledger: [],
  decisions: [],
  config: null,
  runner: { x: 60, y: 0, t: 0 },
};

const PALETTES = {
  default: { bg: '#0a0e18', player: '#5eead4', ground: '#1f2738', accent: '#818cf8' },
  warm:    { bg: '#1a0f0a', player: '#fbbf24', ground: '#3a2410', accent: '#fb7185' },
  cool:    { bg: '#0a1420', player: '#7dd3fc', ground: '#16283a', accent: '#a5b4fc' },
  mono:    { bg: '#101010', player: '#e5e5e5', ground: '#262626', accent: '#a3a3a3' },
};

async function api(path, opts) {
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

async function loadSession() {
  const s = await api('/api/session');
  state.session = s.sessionId;
  state.config = s.config;
  $('session-badge').textContent = `session: ${s.sessionId.slice(0, 8)}…`;
  renderRunConfig();
}

async function loadAssets() {
  const path = $('filter-path').value.trim();
  const ext = $('filter-ext').value.trim();
  const q = new URLSearchParams();
  if (path) q.set('path', path);
  if (ext) q.set('ext', ext.startsWith('.') ? ext : `.${ext}`);
  const data = await api(`/api/assets?${q}`);
  state.assets = data.assets;
  renderAssets();
}

function renderAssets() {
  const ul = $('asset-list');
  ul.innerHTML = '';
  if (state.assets.length === 0) {
    ul.innerHTML = '<li class="empty">No assets match.</li>';
    return;
  }
  for (const a of state.assets) {
    const li = document.createElement('li');
    if (a.id === state.selectedId) li.className = 'selected';
    li.innerHTML = `<div class="asset-path">${escapeHtml(a.path)}</div>
      <div class="asset-meta">${(a.size/1024).toFixed(1)} KB · ${escapeHtml(a.license)} · ${escapeHtml(a.sourceArchive.split('/').pop())}</div>`;
    li.onclick = () => selectAsset(a.id);
    ul.appendChild(li);
  }
}

async function selectAsset(id) {
  state.selectedId = id;
  renderAssets();
  const prov = await api(`/api/assets/${encodeURIComponent(id)}`);
  const a = prov.asset;
  $('asset-detail').innerHTML = `
    <dt>id</dt><dd>${escapeHtml(a.id)}</dd>
    <dt>path</dt><dd>${escapeHtml(a.path)}</dd>
    <dt>size</dt><dd>${a.size} bytes</dd>
    <dt>sha256</dt><dd>${escapeHtml(a.sha256)}</dd>
    <dt>license</dt><dd>${escapeHtml(a.license)}</dd>
    <dt>source archive</dt><dd>${escapeHtml(a.sourceArchive)}</dd>
    <dt>events</dt><dd>${prov.events.length}</dd>`;
}

async function refreshLedger() {
  const data = await api('/api/ledger');
  state.ledger = data.events.slice().sort((x, y) => x.timestamp.localeCompare(y.timestamp));
  renderLedger();
}

async function refreshDecisions() {
  const data = await api('/api/decisions');
  state.decisions = data.decisions;
  renderDecisions();
}

function renderLedger() {
  const ul = $('ledger-list');
  ul.innerHTML = '';
  if (state.ledger.length === 0) { ul.innerHTML = '<li class="empty">No events yet.</li>'; return; }
  for (const e of [...state.ledger].reverse()) {
    const li = document.createElement('li');
    li.className = e.type;
    li.innerHTML = `<span class="tag">${e.type}</span><span class="muted">${new Date(e.timestamp).toLocaleTimeString()}</span>
      <div>${e.assetIds.map(escapeHtml).join(', ') || '<span class="muted">—</span>'}</div>
      ${e.sourceArchive ? `<div class="muted">${escapeHtml(e.sourceArchive.split('/').pop())}</div>` : ''}
      ${e.detail ? `<div class="muted">${escapeHtml(e.detail)}</div>` : ''}`;
    ul.appendChild(li);
  }
}

function renderDecisions() {
  const ul = $('decision-list');
  ul.innerHTML = '';
  if (state.decisions.length === 0) { ul.innerHTML = '<li class="empty">No decisions yet.</li>'; return; }
  for (const d of [...state.decisions].reverse()) {
    const li = document.createElement('li');
    li.innerHTML = `<div><span class="tag">next</span>${escapeHtml(d.nextRun.level)} · ${escapeHtml(d.nextRun.difficulty)} · ${escapeHtml(d.nextRun.palette)}</div>
      <div class="muted">${escapeHtml(d.reason)}</div>
      <div class="muted">seed ${d.nextRun.seed} · ${new Date(d.timestamp).toLocaleTimeString()}</div>`;
    ul.appendChild(li);
  }
}

function renderRunConfig() {
  const c = state.config;
  if (!c) return;
  $('run-config').textContent = `level: ${c.level} · seed: ${c.seed} · palette: ${c.palette} · difficulty: ${c.difficulty}`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---- game canvas ----
const canvas = $('game-canvas');
const ctx = canvas.getContext('2d');
function drawGame() {
  const c = state.config ?? { palette: 'default', level: 'level-1', difficulty: 'normal', seed: 0 };
  const pal = PALETTES[c.palette] ?? PALETTES.default;
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
  // parallax stars
  ctx.fillStyle = pal.accent;
  for (let i = 0; i < 40; i++) {
    const x = (i * 137.5 + state.runner.t * 8) % W;
    const y = (i * 61.3) % (H * 0.6);
    ctx.globalAlpha = 0.25 + (i % 5) * 0.1;
    ctx.fillRect(W - x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // ground
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, H - 40, W, 40);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, H - 42, W, 2);
  // player
  const r = state.runner;
  r.t += 0.016;
  const jump = Math.abs(Math.sin(r.t * 3)) * 30;
  const px = 80, py = H - 40 - 28 - jump;
  ctx.fillStyle = pal.player;
  ctx.fillRect(px, py, 24, 28);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(px + 14, py + 6, 4, 4);
  // level label
  ctx.fillStyle = pal.player;
  ctx.font = '12px monospace';
  ctx.fillText(`${c.level} · ${c.difficulty} · seed ${c.seed}`, 12, 20);
  requestAnimationFrame(drawGame);
}

// ---- events ----
function connectEvents() {
  const es = new EventSource('/api/events');
  es.onmessage = (ev) => {
    try {
      const e = JSON.parse(ev.data);
      if (e.type === 'asset-inspect' || e.type === 'asset-load') {
        refreshLedger(); refreshDecisions();
      }
    } catch { /* ignore */ }
  };
}

async function doAction(kind) {
  if (!state.selectedId) { alert('Select an asset first.'); return; }
  try {
    const data = await api(`/api/${kind}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assetId: state.selectedId }),
    });
    if (data.decision) {
      state.config = data.decision.nextRun;
      renderRunConfig();
    }
    await refreshLedger(); await refreshDecisions();
  } catch (err) { alert(String(err)); }
}

$('btn-load').onclick = () => doAction('load');
$('btn-inspect').onclick = () => doAction('inspect');
$('btn-end').onclick = async () => { await api('/api/end', { method: 'POST' }); };
$('btn-refresh').onclick = loadAssets;
$('filter-path').addEventListener('keydown', e => { if (e.key === 'Enter') loadAssets(); });
$('filter-ext').addEventListener('keydown', e => { if (e.key === 'Enter') loadAssets(); });

(async () => {
  await loadSession();
  await loadAssets();
  connectEvents();
  drawGame();
})().catch(err => console.error(err));
