'use strict';

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const BASE = '';

// ─── API ──────────────────────────────────────────────────────────────────────
const API = {
  async get(url) {
    const r = await fetch(BASE + url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  },
  stats()             { return this.get('/api/stats'); },
  trains(p = {})      { return this.get('/api/trains?' + new URLSearchParams(p)); },
  train(no)           { return this.get('/api/trains/' + encodeURIComponent(no)); },
  search(p = {})      { return this.get('/api/search?' + new URLSearchParams(p)); },
  between(from, to, p = {}) {
    const q = new URLSearchParams({ from, to, ...p });
    return this.get('/api/between?' + q.toString());
  },
  stations(p = {})    { return this.get('/api/stations?' + new URLSearchParams(p)); },
  station(name, p = {}) {
    const qs = new URLSearchParams(p);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.get('/api/stations/' + encodeURIComponent(name) + suffix);
  },
};

// ─── STATE ────────────────────────────────────────────────────────────────────
const State = {
  theme:   localStorage.getItem('mrrts-theme') || 'light',
  view:    'home',
  trainFilter: { type: 'all', search: '', sort: 'no' },
  stationSearch: '',
  _allStations: [],
  activeTrainNo: '',
  activeStationName: '',
  liveRefreshHandle: null, // unused
};

// ─── THEME ────────────────────────────────────────────────────────────────────
function initTheme() {
  document.documentElement.setAttribute('data-theme', State.theme);
  updateThemeIcon();
}
function toggleTheme() {
  State.theme = State.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', State.theme);
  localStorage.setItem('mrrts-theme', State.theme);
  updateThemeIcon();
}
function updateThemeIcon() {
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = State.theme === 'dark' ? '☀️' : '🌙';
  const mbtn = document.getElementById('mobile-theme-toggle');
  if (mbtn) mbtn.textContent = State.theme === 'dark' ? '☀️' : '🌙';
}

function formatIstClock() {
  const now = new Date();
  const date = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const time = now.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `IST ${time} (${date})`;
}

function startIstClock() {
  const el = document.getElementById('ist-clock');
  if (!el) return;
  const paint = () => { el.textContent = formatIstClock(); };
  paint();
  setInterval(paint, 1000);
}

// Live auto-refresh removed (was causing UI glitches)

// ─── ROUTER ───────────────────────────────────────────────────────────────────
const Router = {
  navigate(view) {
    State.view = view;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    closeMobileMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    switch (view) {
      case 'home':     Render.home();     break;
      case 'trains':   Render.trains();   break;
      case 'stations': Render.stations(); break;
      case 'search':   /* no auto-load */ break;
    }
  }
};

// ─── MOBILE MENU ─────────────────────────────────────────────────────────────
function toggleMobileMenu() {
  const m = document.getElementById('mobile-menu');
  m.hidden = !m.hidden;
}
function closeMobileMenu() {
  const m = document.getElementById('mobile-menu');
  if (m) m.hidden = true;
}

// ─── MODAL ────────────────────────────────────────────────────────────────────
const Modal = {
  _prev: null,
  open(id) {
    const m = document.getElementById(id);
    m.hidden = false;
    this._prev = document.activeElement;
    setTimeout(() => m.querySelector('.modal-close')?.focus(), 50);
    document.body.style.overflow = 'hidden';
  },
  close(id) {
    const m = document.getElementById(id);
    m.hidden = true;
    document.body.style.overflow = '';
    if (this._prev) this._prev.focus();
  },
  closeAll() {
    document.querySelectorAll('.modal').forEach(m => { m.hidden = true; });
    document.body.style.overflow = '';
  }
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function timeToMin(t) {
  if (!t || t === '-') return -1;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}
function fmtHalt(arr, dep) {
  if (!arr || !dep || arr === '-' || dep === '-') return '-';
  let d = timeToMin(dep) - timeToMin(arr);
  if (d < 0) d += 1440;
  if (d === 0) return '-';
  return d + ' min';
}
function typeClass(type) {
  return 'badge-' + (type || 'Local').replace(/\s+/g, '');
}
function typeColor(type) {
  const map = {
    'Duronto':   '#80FF00',
    'Shatabdi':  '#0092FF',
    'Garib Rath':'#007F0E',
    'Rajdhani':  '#E20000',
    'Express':   '#783000',
    'SF Express':'#BB4B00',
    'Local':     '#7F92FF',
    'MEMU':      '#7F92FF'
  };
  return map[type] || '#1a56db';
}
function typeIcon(type) {
  const map = {
    'Rajdhani':'🔴','Shatabdi':'🟣','Duronto':'🔵','Garib Rath':'🟠',
    'SF Express':'🟩','Express':'🟢','Local':'🚉','MEMU':'⚡'
  };
  return map[type] || '🚂';
}
function esc(s) {
  const d = document.createElement('div'); d.textContent = s; return d.innerHTML;
}
function html(strings, ...vals) {
  return strings.reduce((acc, str, i) => acc + str + (vals[i] != null ? esc(String(vals[i])) : ''), '');
}

function stationLabel(name, code, displayName) {
  if (displayName) return displayName;
  if (!name) return '—';
  return code ? `${name} (${code})` : name;
}

function formatMinutes(mins) {
  if (mins == null || Number.isNaN(mins)) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

// ─── AUTOCOMPLETE ─────────────────────────────────────────────────────────────
async function loadAutocomplete() {
  try {
    const stations = await API.stations({ limit: 200 });
    const dl = document.getElementById('station-list');
    if (!dl) return;
    dl.innerHTML = stations.map(s => `<option value="${esc(stationLabel(s.name, s.code, s.displayName))}">`).join('');
    State._allStations = stations;
  } catch (e) { /* silently fail */ }
}

// ─── RENDER HOME ──────────────────────────────────────────────────────────────
const Render = {
  async home() {
    try {
      const [stats, trains] = await Promise.all([API.stats(), API.trains({ limit: 6 })]);

      // Stats
      const tv = stats.totalTrains, sv = stats.totalStations;
      ['stat-trains','stat-trains2'].forEach(id => { const e = document.getElementById(id); if(e) e.textContent = tv; });
      ['stat-stations','stat-stations2'].forEach(id => { const e = document.getElementById(id); if(e) e.textContent = sv; });
      document.getElementById('stat-types').textContent    = Object.keys(stats.types || stats.byType || {}).length;
      const maxSpeed = document.getElementById('stat-max-speed');
      if (maxSpeed) maxSpeed.textContent = stats.maxSpeedKmph ?? '—';
      const directRoutes = document.getElementById('stat-routes');
      if (directRoutes) directRoutes.textContent = stats.directRoutes ?? '—';
      const departures = document.getElementById('stat-departures');
      if (departures) departures.textContent = stats.departuresPerDay ?? '—';
      const avgDistance = document.getElementById('stat-avg-distance');
      if (avgDistance) avgDistance.textContent = stats.avgDistanceKm != null ? `${stats.avgDistanceKm} km` : '—';
      const avgJourney = document.getElementById('stat-avg-journey');
      if (avgJourney) avgJourney.textContent = formatMinutes(stats.avgJourneyMin);
      const topDivision = document.getElementById('stat-top-division');
      if (topDivision) {
        const top = (stats.topDivisions || [])[0];
        topDivision.textContent = top ? `${top.division} (${top.count})` : '—';
      }

      // Type grid
      const typeGrid = document.getElementById('type-grid');
      const byType = stats.types || stats.byType || {};
      typeGrid.innerHTML = Object.entries(byType).map(([type, cnt]) => `
        <button class="type-card" data-type="${esc(type)}" style="--tc-color:${typeColor(type)}"
          tabindex="0" aria-label="Show ${esc(type)} trains">
          <div class="type-icon">${typeIcon(type)}</div>
          <div class="type-name">${esc(type)}</div>
          <div class="type-cnt">${cnt} train${cnt !== 1 ? 's' : ''}</div>
        </button>`).join('');
      typeGrid.querySelectorAll('.type-card').forEach(btn => {
        btn.addEventListener('click', () => {
          State.trainFilter.type = btn.dataset.type;
          Router.navigate('trains');
        });
        btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') btn.click(); });
      });

      // Featured trains
      this._renderTrainGrid('featured-trains', trains);

    } catch (e) { console.error('Home render error', e); }
  },

  // ─── TRAINS LIST ──────────────────────────────────────────────────────────
  async trains() {
    const grid = document.getElementById('trains-grid');
    grid.innerHTML = '<div class="loading-msg">Loading trains…</div>';

    // Update filter chip UI
    document.querySelectorAll('.filter-chip').forEach(c =>
      c.classList.toggle('active', c.dataset.type === State.trainFilter.type));
    const sortEl = document.getElementById('trains-sort');
    if (sortEl) sortEl.value = State.trainFilter.sort;
    const srchEl = document.getElementById('train-search');
    if (srchEl) srchEl.value = State.trainFilter.search;

    try {
      const params = { sort: State.trainFilter.sort, search: State.trainFilter.search };
      if (State.trainFilter.type !== 'all') params.type = State.trainFilter.type;
      const trains = await API.trains(params);
      this._renderTrainGrid('trains-grid', trains);
    } catch (e) {
      grid.innerHTML = '<div class="empty-state"><div class="es-icon">⚠️</div><h3>Failed to load trains</h3></div>';
    }
  },

  _renderTrainGrid(containerId, trains) {
    const el = document.getElementById(containerId);
    if (!trains || !trains.length) {
      el.innerHTML = '<div class="empty-state"><div class="es-icon">🚂</div><h3>No trains found</h3><p>Try adjusting your filters.</p></div>';
      return;
    }
    el.innerHTML = trains.map(t => this._trainCard(t)).join('');
    el.querySelectorAll('.train-card').forEach(c =>
      c.addEventListener('click', () => Render.trainDetail(c.dataset.no)));
  },

  _trainCard(t) {
    const color = typeColor(t.type);
    const tClass = typeClass(t.type);
    const originLabel = stationLabel(t.origin, t.originCode, t.originDisplay);
    const destinationLabel = stationLabel(t.destination, t.destinationCode, t.destinationDisplay);
    return `<div class="train-card" data-no="${esc(t.trainNo)}" tabindex="0"
        style="--tc-color:${color}" role="button" aria-label="Train ${esc(t.trainNo)} ${esc(t.trainName)}">
      <div class="tc-head">
        <div>
          <div class="tc-no">${esc(t.trainNo)}</div>
          <div class="tc-name">${esc(t.trainName)}</div>
        </div>
        <div style="display:flex;gap:.35rem;align-items:center;flex-wrap:wrap;justify-content:flex-end">
          <span class="badge ${tClass}">${esc(t.type)}</span>
          ${t.cancelled ? '<span class="badge badge-danger">Cancelled</span>' : ''}
        </div>
      </div>
      <div class="tc-route">
        <span class="tc-stn" title="${esc(originLabel)}">${esc(originLabel)}</span>
        <span class="tc-route-arrow">→</span>
        <span class="tc-stn" title="${esc(destinationLabel)}">${esc(destinationLabel)}</span>
      </div>
      <div class="tc-foot">
        <span class="tc-days">${esc(t.days || 'Daily')}</span>
        ${t.cancelled ? `<span class="tc-stops" style="color:var(--accent)">· ${esc(t.cancellationReason || 'Service cancelled')}</span>` : ''}
        ${t.stopsCount != null ? `<span class="tc-stops">· ${t.stopsCount} stops</span>` : ''}
        <span class="tc-stops">· ${esc(t.departure || t.arrival || '')}</span>
      </div>
    </div>`;
  },

  // ─── TRAIN DETAIL ─────────────────────────────────────────────────────────
  async trainDetail(trainNo, opts = {}) {
    if (!opts.keepOpen) Modal.open('train-modal');
    State.activeTrainNo = trainNo;
    State.activeStationName = '';
    const body = document.getElementById('train-modal-body');
    if (!opts.silent) body.innerHTML = '<div class="loading-msg">Loading train details…</div>';
    try {
      const t = await API.train(trainNo);
      body.innerHTML = this._trainDetailHtml(t);
      // Wire tabs
      body.querySelectorAll('.modal-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          body.querySelectorAll('.modal-tab').forEach(x => x.classList.remove('active'));
          body.querySelectorAll('.tab-content').forEach(x => x.classList.remove('active'));
          tab.classList.add('active');
          body.querySelector('#tab-' + tab.dataset.tab)?.classList.add('active');
        });
      });
      // Wire station links in stops table
      body.querySelectorAll('.stn-link').forEach(a => {
        a.addEventListener('click', e => {
          e.stopPropagation();
          Modal.close('train-modal');
          Render.stationDetail(a.dataset.stn);
        });
      });
    } catch (e) {
      body.innerHTML = '<div class="empty-state"><div class="es-icon">⚠️</div><h3>Failed to load train details</h3></div>';
    }
  },

  _trainDetailHtml(t) {
    const color = typeColor(t.type);
    const tClass = typeClass(t.type);
    const stops  = (t.stops || []);
    const originLabel = stationLabel(t.origin, t.originCode, t.originDisplay);
    const destinationLabel = stationLabel(t.destination, t.destinationCode, t.destinationDisplay);

    // Status
    const status = t.status || { label: 'Unknown', cls: 'neutral', detail: '' };

    // Build route diagram (max 15 shown)
    const shown = stops.length > 15
      ? [...stops.slice(0, 7), { _ellipsis: true }, ...stops.slice(-7)]
      : stops;

    const routeHtml = shown.map((s, i) => {
      if (s._ellipsis) return `<div class="route-stop"><div class="rs-dot" style="background:var(--border-strong);border-color:var(--border-strong)"></div><div class="rs-name">…</div></div>`;
      const cls = i === 0 ? ' origin' : (i === shown.length - 1 ? ' destination' : '');
      const time = s.departure || s.arrival || '';
      return `<div class="route-stop${cls}">
        <div class="rs-dot"></div>
        <div class="rs-name">${esc(s.station)}</div>
        ${s.code ? `<div class="rs-code">${esc(s.code)}</div>` : ''}
        <div class="rs-time">${esc(time)}</div>
      </div>`;
    }).join('');

    // Full stops table
    const stopsTableRows = stops.map((s, i) => {
      const isOrigin = i === 0, isDest = i === stops.length - 1;
      const rowClass = isOrigin ? ' stop-origin' : isDest ? ' stop-destination' : '';
      const halt = isOrigin || isDest ? '-' : fmtHalt(s.arrival, s.departure);
      const dayLabel = s.day && s.day > 1 ? ` <small style="color:var(--text-muted)">(Day ${s.day})</small>` : '';
      return `<tr class="${rowClass}">
        <td>${i + 1}</td>
        <td><span class="stn-link" data-stn="${esc(s.station)}" tabindex="0">${esc(s.station)}</span>${s.code ? ` <span class="stn-code-inline">${esc(s.code)}</span>` : ''}</td>
        <td>${s.arrival && !isOrigin ? esc(s.arrival) + dayLabel : '—'}</td>
        <td>${s.departure && !isDest ? esc(s.departure) + dayLabel : '—'}</td>
        <td>${halt !== '-' ? `<span class="halt-pill">${halt}</span>` : '—'}</td>
        <td>${s.platform ? esc(s.platform) : '—'}</td>
        <td>${s.distance ? esc(s.distance) + ' km' : '—'}</td>
      </tr>`;
    }).join('');

    // Coach composition — t.coaches is now {sequence, summary, hasPantry, pantryStation, totalCoaches, dataSource}
    const coachData   = (t.coaches && !Array.isArray(t.coaches)) ? t.coaches : { summary: t.coaches || [], sequence: null, hasPantry: false, pantryStation: null, totalCoaches: 0, dataSource: 'estimated' };
    const coachSummary = coachData.summary || [];
    const coachSeq     = coachData.sequence || null; // physical rake order (verified only)

    // Rake diagram (verified: individual numbered coaches in sequence; estimated: grouped summary)
    const rakeHtml = coachSeq
      ? `<div class="rake-diagram"><div class="rake-row">${coachSeq.map((c, i) => {
          const lbl = (c.code === 'LCMC' || c.code === 'GS' || c.code === 'EOG') ? c.code : `${c.code}${c.num}`;
          return `<div class="coach-unit"><div class="coach-pos-num">${i + 1}</div><div class="coach-car" style="background:${esc(c.color)}" title="${esc(c.label)}">${esc(lbl)}</div></div>${i < coachSeq.length - 1 ? '<div class="rake-coupler"></div>' : ''}`;
        }).join('')}</div></div>`
      : `<div class="coach-strip">${coachSummary.map(c =>
          `<div class="coach-block"><div class="coach-rect" style="background:${esc(c.color)}">${esc(c.label)}</div><div class="coach-lbl">${esc(c.cls)}</div><div class="coach-cnt">×${c.count}</div></div>`
        ).join('')}</div>`;

    const coachStrip = rakeHtml; // kept for template use below

    const coachLegend = coachSummary.map(c => `
      <div class="legend-item">
        <div class="legend-dot" style="background:${esc(c.color)}"></div>
        <span>${esc(c.cls)} (${c.count})</span>
      </div>`).join('');

    const pantryNote = coachData.hasPantry
      ? `<p class="coach-note">🍽️ Pantry car available on board.</p>`
      : coachData.pantryStation
        ? `<p class="coach-note">🍽️ Catering at <strong>${esc(coachData.pantryStation)}</strong> station.</p>`
        : '';
    const dataSourceBadge = coachData.dataSource === 'verified'
      ? `<span class="badge badge-success" title="Composition manually verified">✔ Verified</span>`
      : `<span class="badge badge-neutral" title="Estimated based on train type">~ Estimated</span>`;

    return `
      <div class="md-header">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;flex-wrap:wrap">
          <div>
            <div class="md-train-no" style="color:${color}">${esc(t.trainNo)}</div>
            <div class="md-train-name">${esc(t.trainName)}</div>
            <div class="md-meta-row">
              <span class="badge ${tClass}">${esc(t.type)}</span>
              <span class="badge badge-neutral">${esc(t.days || 'Daily')}</span>
              ${t.cancelled ? '<span class="badge badge-danger">Cancelled</span>' : ''}
              ${t.zone ? `<span class="badge badge-neutral">Zone: ${esc(t.zone)}</span>` : ''}
              ${t.totalDistance ? `<span class="badge badge-neutral">${esc(t.totalDistance)}</span>` : ''}
              ${t.avgSpeed ? `<span class="badge badge-neutral">${esc(t.avgSpeed)}</span>` : ''}
            </div>
          </div>
        </div>
      </div>

      <div class="status-bar">
        <div class="status-dot ${esc(status.cls)}"></div>
        <span class="status-label">${esc(status.label)}</span>
        <span class="status-detail">${esc(status.detail)}</span>
      </div>

      <nav class="modal-tabs" role="tablist">
        <button class="modal-tab active" data-tab="schedule" role="tab" aria-selected="true">📅 Schedule</button>
        <button class="modal-tab" data-tab="coaches"  role="tab" aria-selected="false">🚃 Coaches</button>
        <button class="modal-tab" data-tab="info"     role="tab" aria-selected="false">ℹ️ Info</button>
      </nav>

      <div id="tab-schedule" class="tab-content active">
        <h4 style="margin-bottom:.75rem;color:var(--text-muted);font-size:.85rem">ROUTE MAP</h4>
        <div class="route-line">${routeHtml || '<p class="text-muted">No route data</p>'}</div>
        <hr class="divider">
        <div style="overflow-x:auto">
          <table class="stops-table" aria-label="Train stops">
            <thead><tr>
              <th>#</th><th>Station</th><th>Arrival</th>
              <th>Departure</th><th>Halt</th><th>PF</th><th>Dist</th>
            </tr></thead>
            <tbody>${stopsTableRows || '<tr><td colspan="7" class="text-muted" style="text-align:center">No stops data available</td></tr>'}</tbody>
          </table>
        </div>
      </div>

      <div id="tab-coaches" class="tab-content">
        <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.75rem;flex-wrap:wrap">
          <h4 style="margin:0">Coach Composition</h4>
          ${dataSourceBadge}
          ${coachData.totalCoaches ? `<span class="badge badge-neutral">${coachData.totalCoaches} coaches</span>` : ''}
        </div>
        ${pantryNote}
        ${coachSeq ? '<p style="font-size:.78rem;color:var(--text-muted);margin-bottom:.4rem">← Origin end &nbsp;&nbsp; Destination end →</p>' : ''}
        ${rakeHtml || '<p class="text-muted">No coach data</p>'}
        ${coachSummary.length ? `<div class="coach-summary"><h4>Summary</h4><div class="coach-legend">${coachLegend}</div></div>` : ''}
      </div>

      <div id="tab-info" class="tab-content">
        <table class="info-table">
          <tr><td>Train Number</td><td><strong>${esc(t.trainNo)}</strong></td></tr>
          <tr><td>Name</td><td>${esc(t.trainName)}</td></tr>
          <tr><td>Type</td><td><span class="badge ${tClass}">${esc(t.type)}</span></td></tr>
          <tr><td>Origin</td><td>${esc(originLabel)}</td></tr>
          <tr><td>Destination</td><td>${esc(destinationLabel)}</td></tr>
          <tr><td>Via</td><td>${esc(t.via || '—')}</td></tr>
          <tr><td>Days</td><td>${esc(t.days || '—')}</td></tr>
          <tr><td>Service Status</td><td>${t.cancelled ? '<span class="badge badge-danger">Cancelled</span>' : 'Running'}</td></tr>
          <tr><td>Total Distance</td><td>${esc(t.totalDistance || '—')}</td></tr>
          <tr><td>Average Speed</td><td>${esc(t.avgSpeed || '—')}</td></tr>
          <tr><td>Journey Time</td><td>${esc(t.journeyTime || '—')}</td></tr>
          <tr><td>Zone</td><td>${esc(t.zone || '—')}</td></tr>
          <tr><td>Total Stops</td><td>${stops.length}</td></tr>
        </table>
      </div>`;
  },

  // ─── STATIONS LIST ────────────────────────────────────────────────────────
  async stations() {
    const grid = document.getElementById('stations-grid');
    grid.innerHTML = '<div class="loading-msg">Loading stations…</div>';
    try {
      const stn = await API.stations({ search: State.stationSearch });
      if (!stn.length) {
        grid.innerHTML = '<div class="empty-state"><div class="es-icon">🏙️</div><h3>No stations found</h3></div>';
        return;
      }
      grid.innerHTML = '<div class="station-grid">' + stn.map(s => `
        <div class="station-card" data-stn="${esc(s.name)}" tabindex="0" role="button">
          <div class="sc-name">${esc(stationLabel(s.name, s.code, s.displayName))}</div>
          <div class="sc-meta">${esc(s.division || '')} ${s.stnType ? '· ' + s.stnType : ''}</div>
          <div class="sc-trains">${s.trainCount} train${s.trainCount !== 1 ? 's' : ''}</div>
        </div>`).join('') + '</div>';
      grid.querySelectorAll('.station-card').forEach(c => {
        c.addEventListener('click', () => Render.stationDetail(c.dataset.stn));
        c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') c.click(); });
      });
    } catch(e) {
      grid.innerHTML = '<div class="empty-state"><div class="es-icon">⚠️</div><h3>Failed to load</h3></div>';
    }
  },

  // ─── STATION DETAIL ───────────────────────────────────────────────────────
  async stationDetail(name, opts = {}) {
    if (!opts.keepOpen) Modal.open('station-modal');
    State.activeStationName = name;
    State.activeTrainNo = '';
    const body = document.getElementById('station-modal-body');
    if (!opts.silent) body.innerHTML = '<div class="loading-msg">Loading station…</div>';
    try {
      const s = await API.station(name);
      body.innerHTML = this._stationDetailHtml(s);
      const applyStationFilters = () => {
        const q = (body.querySelector('.stn-train-filter')?.value || '').toLowerCase().trim();
        const type = body.querySelector('.stn-type-filter')?.value || 'all';
        const depFrom = body.querySelector('.stn-dep-from')?.value || '';
        body.querySelectorAll('.st-row').forEach(row => {
          const textOk = !q || row.textContent.toLowerCase().includes(q);
          const typeOk = type === 'all' || row.dataset.type === type;
          const dep = row.dataset.dep || '';
          const depOk = !depFrom || !dep || dep >= depFrom;
          row.hidden = !(textOk && typeOk && depOk);
        });
      };
      body.querySelector('.stn-train-filter')?.addEventListener('input', applyStationFilters);
      body.querySelector('.stn-type-filter')?.addEventListener('change', applyStationFilters);
      body.querySelector('.stn-dep-from')?.addEventListener('change', applyStationFilters);
      body.querySelector('.show-all-trains-btn')?.addEventListener('click', () => {
        body.querySelector('#stn-all-trains')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      // Train links in station detail
      body.querySelectorAll('.st-no-link').forEach(a => {
        a.addEventListener('click', () => {
          Modal.close('station-modal');
          Render.trainDetail(a.dataset.no);
        });
      });
      body.querySelectorAll('.nearby-item').forEach(a => {
        a.addEventListener('click', e => {
          e.preventDefault();
          Render.stationDetail(a.dataset.stn);
        });
      });
    } catch(e) {
      body.innerHTML = '<div class="empty-state"><div class="es-icon">⚠️</div><h3>Failed to load station</h3></div>';
    }
  },

  _stationDetailHtml(s) {
    const trains = (s.trains || []);
    const stationDisplay = stationLabel(s.name, s.code, s.displayName);
    const names = s.names || {};
    const stats = s.stats || {};
    const classCounts = stats.classCounts || {};
    const classRows = Object.entries(classCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<span class="badge ${typeClass(k)}">${esc(k)}: ${v}</span>`)
      .join('');
    const near20 = (s.nearbyStations20 || []).map(n => `
      <a class="nearby-item" href="#" data-stn="${esc(n.name)}">
        <span>${esc(n.displayName || n.name)}</span><span>${esc(String(n.distanceKm))} km</span>
      </a>`).join('');
    const near50 = (s.nearbyStations21to50 || []).map(n => `
      <a class="nearby-item" href="#" data-stn="${esc(n.name)}">
        <span>${esc(n.displayName || n.name)}</span><span>${esc(String(n.distanceKm))} km</span>
      </a>`).join('');
    
    const advisories = '';
    const clusterHint = '';

    const rows = trains.map(t => {
      const color = typeColor(t.type);
      const haltedAt = t.haltedAt || s.name;
      return `<tr class="st-row">
        <td><span class="st-no-link" data-no="${esc(t.trainNo)}" style="color:${color};cursor:pointer;font-weight:700">${esc(t.trainNo)}</span></td>
        <td>${esc(t.trainName || '—')}</td>
        <td><span class="badge ${typeClass(t.type)}">${esc(t.type || '—')}</span></td>
        <td>${esc(haltedAt)}</td>
        <td>${esc(stationLabel(t.origin, t.originCode, t.originDisplay))} → ${esc(stationLabel(t.destination, t.destinationCode, t.destinationDisplay))}</td>
        <td>${esc(t.arrival || '—')}</td>
        <td>${esc(t.departure || '—')}</td>
        <td>${esc(t.days || '—')}</td>
        <td>${t.cancelled ? '<span class="badge badge-danger">Cancelled</span>' : `<span class="badge badge-${esc((t.status?.cls || 'neutral'))}">${esc(t.status?.label || 'Scheduled')}</span>`}</td>
      </tr>`
        .replace('<tr class="st-row">', `<tr class="st-row" data-type="${esc(t.type || '')}" data-dep="${esc(t.departure || '')}">`);
    }).join('');

    const tips = (s.tips || []).map(x => `<li>${esc(x)}</li>`).join('');
    const news = (s.recentNews || []).map(x => `<li>${esc(x)}</li>`).join('');
    const staleBanner = s.dataFreshness?.stale
      ? `<div class="stale-banner">Data last updated ${esc(s.dataFreshness.lastUpdatedIso || '')}. This appears older than 30 days; please report discrepancies.</div>`
      : '';

    const typeOptions = ['all', ...Object.keys(classCounts).sort()]
      .map(tp => `<option value="${esc(tp)}">${tp === 'all' ? 'All Classes' : esc(tp)}</option>`)
      .join('');

    return `
      <div class="stn-hdr">
        <span class="stn-name">${esc(s.officialName || stationDisplay)}</span>
        <span class="stn-code">${esc(s.code || '')}</span>
        <div class="stn-lang-row">
          <span>EN: ${esc(names.en || s.officialName || s.name || '—')}</span>
          <span>HI: ${esc(names.hi || '—')}</span>
          <span>KN: ${esc(names.kn || '—')}</span>
        </div>
        <div class="stn-meta-row">
          ${s.operational?.zoneCode ? `<span class="badge badge-info">Zone: ${esc(s.operational.zoneCode)} ${esc(s.operational.zoneName || '')}</span>` : ''}
          ${s.operational?.division ? `<span class="badge badge-info">Division: ${esc(s.operational.division)}</span>` : ''}
          ${s.operational?.category ? `<span class="badge badge-neutral">Category: ${esc(s.operational.category)}</span>` : ''}
          ${s.operational?.type ? `<span class="badge badge-neutral">Type: ${esc(s.operational.type)}</span>` : ''}
          ${s.trackInfo ? `<span class="badge badge-neutral">Track: ${esc(s.trackInfo)}</span>` : ''}
          <span class="badge badge-neutral">${esc(String(s.followers || 0))} Members</span>
          <span class="badge badge-neutral">Updated: ${esc((s.lastUpdated || '').replace('T', ' ').slice(0, 16) || '—')}</span>
        </div>
      </div>
      ${staleBanner}
      ${advisories || ''}

      <div class="stn-stats-grid">
        <div class="stat-mini"><div class="v">${esc(String(stats.platforms ?? '—'))}</div><div class="k">Platforms</div></div>
        <div class="stat-mini"><div class="v">${esc(String(stats.haltingTrains ?? trains.length))}</div><div class="k">Halting Trains</div></div>
        <div class="stat-mini"><div class="v">${esc(String(stats.originatingTrains ?? 0))}</div><div class="k">Originating</div></div>
        <div class="stat-mini"><div class="v">${esc(String(stats.terminatingTrains ?? 0))}</div><div class="k">Terminating</div></div>
      </div>

      <div class="stn-class-summary">${classRows || '<span class="text-muted">No class summary available</span>'}</div>

      <div class="stn-panels">
        <div class="stn-panel">
          <h4>Address & Physical Details</h4>
          <p>${esc(s.address || '—')}</p>
          <p><strong>State:</strong> ${esc(s.state || '—')} · <strong>Elevation:</strong> ${esc(s.elevationM != null ? String(s.elevationM) + 'm' : '—')}</p>
        </div>
        <div class="stn-panel">
          <h4>Travel Tips</h4>
          <ul>${tips || '<li>No travel tips yet.</li>'}</ul>
          <h4 style="margin-top:.8rem">Recent News</h4>
          <ul>${news || `<li>No Recent News for ${esc(s.code || s.name || 'this station')}.</li>`}</ul>
        </div>
      </div>

      <div class="stn-nearby-wrap">
        <h4>Nearby Stations (within 20 km)</h4>
        <div class="nearby-list">${near20 || '<span class="text-muted">No nearby station data available.</span>'}</div>
        ${near50 ? `<details class="nearby-more"><summary>See More (21–50 km)</summary><div class="nearby-list">${near50}</div></details>` : ''}
      </div>

      <div class="stn-nearby-wrap">
      
      <div class="stn-filter-row">
        <button type="button" class="btn btn-primary btn-sm show-all-trains-btn">Show ALL Trains</button>
        <input class="search-input stn-train-filter" type="search" placeholder="Filter trains…" aria-label="Filter trains at this station">
        <select class="stn-type-filter" aria-label="Filter by class">${typeOptions}</select>
        <input class="stn-dep-from" type="time" aria-label="Departure from time" title="Departure from time">
      </div>

      <div id="stn-all-trains" style="overflow-x:auto">
        <table class="stops-table" aria-label="Trains at ${esc(s.name)}">
          <thead><tr>
            <th>Train No</th><th>Name</th><th>Type</th><th>Halts At</th><th>Route</th><th>Arrival</th><th>Departure</th><th>Days</th><th>Status</th>
          </tr></thead>
          <tbody>${rows || '<tr><td colspan="9" class="text-muted" style="text-align:center">No trains found</td></tr>'}</tbody>
        </table>
      </div>`;
  },

  // ─── SEARCH VIEW ──────────────────────────────────────────────────────────
  async search(params = {}) {
    const resEl  = document.getElementById('search-results');
    const hdrEl  = document.querySelector('#results-header');

    // Populate form fields if params provided
    if (params.from)  document.getElementById('adv-from')?.setAttribute('value', params.from);
    if (params.to)    document.getElementById('adv-to')?.setAttribute('value', params.to);

    const from  = (document.getElementById('adv-from')?.value || '').trim();
    const to    = (document.getElementById('adv-to')?.value   || '').trim();
    const type  = document.getElementById('adv-type')?.value  || '';
    const zone  = (document.getElementById('adv-zone')?.value || '').trim();
    const division = (document.getElementById('adv-division')?.value || '').trim();
    const days  = document.getElementById('adv-days')?.value  || '';
    const depFrom = document.getElementById('adv-dep-from')?.value || '';
    const depTo = document.getElementById('adv-dep-to')?.value || '';
    const arrFrom = document.getElementById('adv-arr-from')?.value || '';
    const arrTo = document.getElementById('adv-arr-to')?.value || '';
    const preference = document.getElementById('adv-pref')?.value || '';
    const q     = document.getElementById('adv-q')?.value     || '';

    if (!from && !to && !type && !zone && !division && !days && !depFrom && !depTo && !arrFrom && !arrTo && !q) {
      resEl.innerHTML = '<div class="empty-state"><div class="es-icon">🔍</div><h3>Enter search criteria above</h3></div>';
      hdrEl.hidden = true;
      return;
    }

    resEl.innerHTML = '<div class="loading-msg">Searching…</div>';
    hdrEl.hidden = true;

    try {
      const p = {};
      if (from) p.from = from;
      if (to) p.to = to;
      if (q) p.q = q;
      if (type) p.type = type;
      if (zone) p.zone = zone;
      if (division) p.division = division;
      if (days) p.days = days;
      if (preference) p.preference = preference;
      if (depFrom && depTo) {
        p.depFrom = depFrom;
        p.depTo = depTo;
      }
      if (arrFrom && arrTo) {
        p.arrFrom = arrFrom;
        p.arrTo = arrTo;
      }

      const payload = await API.search(p);
      const results = Array.isArray(payload?.items)
        ? payload.items
        : (Array.isArray(payload) ? payload : []);
      const mode = payload?.mode || (from && to ? 'pair' : 'network');

      const count = results.length;
      hdrEl.hidden = false;
      const hdrTitle = document.getElementById('results-count');
      if (hdrTitle) {
        if (mode === 'pair') {
          hdrTitle.textContent = `${count} train${count !== 1 ? 's' : ''} from ${from} → ${to}`;
        } else {
          hdrTitle.textContent = `${count} train${count !== 1 ? 's' : ''} found`;
        }
      }

      if (!count) {
        if (mode === 'pair') {
          resEl.innerHTML = `<div class="empty-state"><div class="es-icon">🚂</div><h3>No trains found</h3><p>No direct trains found from ${esc(from)} to ${esc(to)}.</p></div>`;
        } else {
          resEl.innerHTML = '<div class="empty-state"><div class="es-icon">🚂</div><h3>No trains found</h3><p>Try different criteria. Cancelled trains appear only for explicit train number/name searches.</p></div>';
        }
        return;
      }

      if (mode === 'pair') {
        const pairResults = Array.isArray(results) ? results : [];
        const direct = pairResults.filter(t => t.routeCategory === 'direct');
        const alternate = pairResults.filter(t => t.routeCategory !== 'direct');

        let fastestNo = '';
        let slowestNo = '';
        if (direct.length) {
          const sortedByDuration = [...direct].sort((a, b) => ((a.totalJourneyMin ?? a.duration ?? 9999) - (b.totalJourneyMin ?? b.duration ?? 9999)));
          fastestNo = sortedByDuration[0]?.trainNo || '';
          slowestNo = sortedByDuration[sortedByDuration.length - 1]?.trainNo || '';
        }

        const directHtml = direct.map(t => this._betweenCard(t, from, to, {
          isFastest: fastestNo && t.trainNo === fastestNo,
          isSlowest: slowestNo && t.trainNo === slowestNo,
        })).join('');
        const alternateHtml = alternate.map(t => this._betweenCard(t, from, to)).join('');

        const suggestion = direct.length
          ? `<div class="satellite-callout">Direct connections are shown first. Additional nearby-station alternatives are listed below without duplicate trains.</div>`
          : `<div class="satellite-callout">No direct train found right now. Showing nearby-station assisted alternatives from source and destination sides.</div>`;
        resEl.innerHTML = `${suggestion}
          ${direct.length ? `<div class="between-group"><h4>Direct Trains (${direct.length})</h4>${directHtml}</div>` : ''}
          ${alternate.length ? `<div class="between-group"><h4>Alternate Routes via Neighbor Stations (${alternate.length})</h4>${alternateHtml}</div>` : ''}`;
        resEl.querySelectorAll('.between-card').forEach(c =>
          c.addEventListener('click', () => {
            if (c.dataset.no) Render.trainDetail(c.dataset.no);
          }));
      } else {
        resEl.innerHTML = '<div class="card-grid">' + results.map(t => this._trainCard(t)).join('') + '</div>';
        resEl.querySelectorAll('.train-card').forEach(c =>
          c.addEventListener('click', () => Render.trainDetail(c.dataset.no)));
      }
    } catch(e) {
      resEl.innerHTML = '<div class="empty-state"><div class="es-icon">⚠️</div><h3>Search failed</h3></div>';
    }
  },

  _betweenCard(t, from, to, opts = {}) {
    const color = typeColor(t.type);
    const tClass = typeClass(t.type);
    const dep = t.fromDep || '—';
    const arr = t.toArr   || '—';
    const fromLabel = stationLabel(t.fromStation, t.fromCode, t.fromDisplay);
    const toLabel = stationLabel(t.toStation, t.toCode, t.toDisplay);
    let dur = '';
    if (t.duration != null) {
      const h = Math.floor(t.duration / 60), m = t.duration % 60;
      dur = `${h}h ${m}m`;
    }
    const cancelledBadge = t.cancelled
      ? '<span class="badge badge-danger">Cancelled</span>'
      : '';
    const fastestBadge = opts.isFastest ? '<span class="badge badge-success">Fastest</span>' : '';
    const slowestBadge = opts.isSlowest ? '<span class="badge badge-warning">Slowest</span>' : '';
    const assistedBadge = t.routeCategory === 'direct'
      ? '<span class="badge badge-success">Direct Halt</span>'
      : '<span class="badge badge-info">Neighbor Assisted</span>';
    const transferCount = t.transferCount ? `<span class="badge badge-neutral">Transfers: ${esc(String(t.transferCount))}</span>` : '';
    const totalJourney = t.totalJourneyMin != null
      ? `<span class="badge badge-neutral">Total: ${esc(formatMinutes(t.totalJourneyMin))}</span>`
      : '';
    const quotaBadge = t.quota ? `<span class="badge badge-neutral">Quota: ${esc(t.quota)}</span>` : '';
    const availabilityBadge = t.availabilityStatus ? `<span class="badge badge-neutral">${esc(t.availabilityStatus)}</span>` : '';
    const classComposition = Array.isArray(t.classComposition) && t.classComposition.length
      ? `<span class="badge badge-neutral">Classes: ${esc(t.classComposition.join(', '))}</span>`
      : '';
    const fromAssist = t.fromTransfer
      ? `<div class="assist-note">Origin assist: ${esc(t.requestedFrom || from)} → ${esc(t.fromStation)} by ${esc(t.fromTransfer.mode || 'local')} (${esc(String(t.fromTransfer.distanceKm || ''))} km, ${esc(String(t.fromTransfer.transferTimeMin || ''))} min, ${esc(t.fromTransfer.fare || '')})</div>`
      : '';
    const toAssist = t.toTransfer
      ? `<div class="assist-note">Destination assist: ${esc(t.toStation)} → ${esc(t.requestedTo || to)} by ${esc(t.toTransfer.mode || 'local')} (${esc(String(t.toTransfer.distanceKm || ''))} km, ${esc(String(t.toTransfer.transferTimeMin || ''))} min, ${esc(t.toTransfer.fare || '')})</div>`
      : '';
    
    return `<div class="between-card" data-no="${esc(t.trainNo)}" role="button" tabindex="0"
        style="--tc-color:${color}">
      <div class="bc-no">${esc(t.trainNo)}</div>
      <div>
        <div class="bc-name">${esc(t.trainName)}</div>
        <span class="badge ${tClass}" style="font-size:.72rem">${esc(t.type)}</span>
        ${assistedBadge}
        ${fastestBadge}
        ${slowestBadge}
        ${cancelledBadge}
        ${transferCount}
        ${totalJourney}
        ${quotaBadge}
        ${availabilityBadge}
        ${classComposition}
      </div>
      <div class="bc-times">${esc(dep)} → ${esc(arr)}</div>
      <div class="bc-route">${esc(fromLabel)} → ${esc(toLabel)}</div>
      ${fromAssist}
      ${toAssist}
      ${dur ? `<div class="bc-dur">${esc(dur)}</div>` : ''}
      <div class="badge badge-neutral" style="font-size:.72rem">${esc(t.days || 'Daily')}</div>
    </div>`;
  },
};

// ─── HERO FORM ────────────────────────────────────────────────────────────────
function heroFormSubmit(e) {
  e.preventDefault();
  const from = document.getElementById('hero-from')?.value.trim() || '';
  const to   = document.getElementById('hero-to')?.value.trim()   || '';
  Router.navigate('search');
  if (from) document.getElementById('adv-from').value = from;
  if (to)   document.getElementById('adv-to').value   = to;
  setTimeout(() => Render.search(), 100);
}

function swapHero() {
  const fromEl = document.getElementById('hero-from');
  const toEl   = document.getElementById('hero-to');
  if (fromEl && toEl) {
    [fromEl.value, toEl.value] = [toEl.value, fromEl.value];
  }
}

// ─── ADVANCED SEARCH ─────────────────────────────────────────────────────────
function advFormSubmit(e) {
  e.preventDefault();
  Render.search();
}

function advFormReset() {
  ['adv-from','adv-to','adv-type','adv-zone','adv-division','adv-days','adv-dep-from','adv-dep-to','adv-arr-from','adv-arr-to','adv-q','adv-pref'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('search-results').innerHTML = '';
  document.getElementById('results-header').hidden = true;
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  startIstClock();

  // Nav buttons
  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => Router.navigate(btn.dataset.view));
  });

  // Theme toggles
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);
  document.getElementById('mobile-theme-toggle')?.addEventListener('click', toggleTheme);

  // Hamburger
  document.getElementById('hamburger')?.addEventListener('click', toggleMobileMenu);

  // Modal close buttons
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => Modal.close(btn.closest('.modal').id));
  });
  // Close on backdrop click
  document.querySelectorAll('.modal-backdrop').forEach(bd => {
    bd.addEventListener('click', () => Modal.close(bd.closest('.modal').id));
  });
  // ESC key closes all modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') Modal.closeAll();
  });

  // Hero form
  document.getElementById('hero-form')?.addEventListener('submit', heroFormSubmit);
  document.getElementById('hero-swap')?.addEventListener('click', swapHero);

  // Train filters
  document.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      State.trainFilter.type = btn.dataset.type;
      Render.trains();
    });
  });
  document.getElementById('train-search')?.addEventListener('input', (e) => {
    clearTimeout(window._srchTimeout);
    window._srchTimeout = setTimeout(() => {
      State.trainFilter.search = e.target.value;
      Render.trains();
    }, 350);
  });
  document.getElementById('trains-sort')?.addEventListener('change', e => {
    State.trainFilter.sort = e.target.value;
    Render.trains();
  });

  // Station search
  document.getElementById('station-search')?.addEventListener('input', e => {
    clearTimeout(window._stnTimeout);
    window._stnTimeout = setTimeout(() => {
      State.stationSearch = e.target.value;
      Render.stations();
    }, 350);
  });

  // Advanced search form
  document.getElementById('adv-form')?.addEventListener('submit', advFormSubmit);
  document.getElementById('adv-reset')?.addEventListener('click', advFormReset);

  // Load autocomplete data
  loadAutocomplete();

  // Boot home view
  Router.navigate('home');
});
