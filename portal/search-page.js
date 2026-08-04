import { stations, trainTypes, trainTypeBadge, trainTypeShort, weekdays, zones, trains, minuteValue, durationLabel, normalize } from './data-module.js';
import { escapeHtml, highlightMatch, normalizeStationQuery, stationLabel } from './utils.js';
import { StationAutocomplete } from './station-service.js';

// Pre-built index mappings for O(1) searches
const stationLookupByCode = new Map(stations.map(s => [normalize(s.code), s]));
const stationLookupByName = new Map(stations.map(s => [normalize(s.name), s]));
const trainLookupByNo = new Map(trains.map(t => [normalize(t.trainNo), t]));

// Pre-calculate stops mapping on each train object
trains.forEach(t => {
  t.routeStationsSet = new Set((t.routeStations || []).map(normalize));
  t.stopIndicesMap = new Map((t.stops || []).map((stop, idx) => [normalize(stop.code), idx]));
});

// Cache for station queries to prevent linear lookup scans
const stationCache = new Map();
function getStationCached(query) {
  const raw = normalize(query);
  if (!raw) return null;
  if (stationCache.has(raw)) return stationCache.get(raw);
  
  let found = stationLookupByCode.get(raw);
  if (!found) {
    found = stationLookupByName.get(raw);
  }
  if (!found) {
    found = stations.find(s => normalize(s.code) === raw || normalize(s.name) === raw || normalize(stationLabel(s)) === raw) || null;
  }
  stationCache.set(raw, found);
  return found;
}

const state = {
  mode: 'number',
  page: 1,
  perPage: 20,
  results: [],
  filtered: [],
  loading: false,
  recent: loadRecent(),
  advancedZones: [],
  filters: {},
};

function loadRecent() {
  return [];
}

function saveRecent(items) {}

  const zoneSuggestions = document.getElementById('zoneSuggestions');
  if (zoneSuggestions) {
    const divs = [...new Set(stations.map(s => s.division).filter(Boolean))];
    zoneSuggestions.innerHTML = divs.map(d => `<option value="${escapeHtml(d)}"></option>`).join('');
  }
  const numSuggestions = document.getElementById('trainNumberSuggestions');
  if (numSuggestions) numSuggestions.innerHTML = '';
  const nameSuggestions = document.getElementById('trainNameSuggestions');
  if (nameSuggestions) nameSuggestions.innerHTML = '';
  const stationOptions = stations.map(station => `<option value="${escapeHtml(stationLabel(station))}"></option>`).join('');
  document.querySelectorAll('#stationSuggestions').forEach(el => { el.innerHTML = stationOptions; });
}

function renderTypes() {
  document.getElementById('typeCheckboxGrid').innerHTML = trainTypes.map(type => `
    <label class="train-type-option">
      <input class="form-check-input m-0" type="checkbox" value="${escapeHtml(type)}" data-type-check>
      <span class="train-type-pill ${trainTypeBadge[type]}">${trainTypeShort[type]}</span>
    </label>
  `).join('');
}

function updateRunningDaysButtonText() {
  const selectedDays = readDays();
  const btn = document.getElementById('runningDaysSelectBtn');
  if (!btn) return;
  if (selectedDays.length === 0) {
    btn.textContent = 'Select Days';
  } else if (selectedDays.length === 7) {
    btn.textContent = 'All Days';
  } else {
    const shortNames = selectedDays.map(d => d.slice(0, 3));
    btn.textContent = shortNames.join(', ');
  }
}

function renderDays() {
  updateRunningDaysButtonText();
}

function renderPopular() {
  const popularSearches = [
    { trainNo: '12006', label: '12006 - Induvalu - Melukote Shatabdi' },
    { trainNo: '14009', label: '14009 - Induvalu - KR Pete Rajdhani' },
    { trainNo: '11001', label: '11001 - Mandya - Mysuru Duronto' },
    { trainNo: '12660', label: '12660 - Mandya - Bengaluru Superfast' },
    { trainNo: '20114', label: '20114 - Mandya - Mysuru MEMU' },
    { trainNo: '13005', label: '13005 - Srirangapatna - Mysuru Garib Rath' },
  ];

  document.getElementById('popularSearchGrid').innerHTML = popularSearches.map(item => `
    <a href="train-details.html?train=${item.trainNo}" class="popular-card" data-popular-train="${item.trainNo}">
      <div class="popular-top"><span class="popular-no">${escapeHtml(item.trainNo)}</span><span class="portal-pill">Open</span></div>
      <div>${escapeHtml(item.label.replace(`${item.trainNo} - `, ''))}</div>
    </a>
  `).join('');
}

function renderRecent() {
  const list = state.recent.length ? state.recent : [{ empty: true, label: 'No recent searches yet' }];
  const html = list.map(item => item.empty ? `<div class="portal-muted small">${escapeHtml(item.label)}</div>` : `
    <button type="button" class="recent-link text-start" data-recent='${escapeHtml(JSON.stringify(item.filters))}'>
      <div class="recent-top"><span class="recent-no">${escapeHtml(item.label)}</span><span class="portal-pill">Recent</span></div>
      <div class="portal-muted small">${escapeHtml(item.summary)}</div>
    </button>
  `).join('');
  document.getElementById('recentSearchList').innerHTML = html;
  document.getElementById('recentSearchListMobile').innerHTML = html;
}

function renderQuickFilters() {
  document.getElementById('quickFilterList').innerHTML = [
    'All Rajdhani',
    'All Superfast',
    'Daily Services',
    'Southern Division',
  ].map(label => `<button type="button" class="quick-filter-card text-start" data-quick-filter="${escapeHtml(label)}">${escapeHtml(label)}</button>`).join('');
}

function renderAdvancedZoneChips() {
  document.getElementById('advancedZoneChips').innerHTML = state.advancedZones.map(zone => `
    <span class="selection-chip" data-zone-chip="${escapeHtml(zone)}">${escapeHtml(zone)} <button type="button" aria-label="Remove ${escapeHtml(zone)}">×</button></span>
  `).join('');
}

function readTypes() {
  return Array.from(document.querySelectorAll('[data-type-check]')).filter(check => check.checked).map(check => check.value);
}

function readDays() {
  const checkboxes = document.querySelectorAll('.running-day-checkbox');
  return Array.from(checkboxes).filter(c => c.checked).map(c => c.value);
}

function readFilters() {
  return {
    mode: document.getElementById('searchMode').value,
    number: document.getElementById('trainNumberInput').value.trim(),
    name: document.getElementById('trainNameInput').value.trim(),
    origin: document.getElementById('originStationInput').value.trim(),
    destination: document.getElementById('destinationStationInput').value.trim(),
    station: document.getElementById('stationSearchInput').value.trim(),
    route: '',
    line: document.getElementById('lineQueryInput') ? document.getElementById('lineQueryInput').value.trim() : '',
    zone: document.getElementById('zoneInput').value.trim(),
    types: readTypes(),
    days: readDays(),
    depStart: document.getElementById('depStart').value,
    depEnd: document.getElementById('depEnd').value,
    arrStart: document.getElementById('arrStart').value,
    arrEnd: document.getElementById('arrEnd').value,
    journeyMin: document.getElementById('journeyMin').value,
    journeyMax: document.getElementById('journeyMax').value,
    distanceMin: document.getElementById('distanceMin').value,
    distanceMax: document.getElementById('distanceMax').value,
    maxStops: document.getElementById('maxStops').value,
    advancedZones: [...state.advancedZones],
    sortBy: document.getElementById('sortBy').value,
    sortDirection: document.getElementById('sortDirection').value,
  };
}

function matchesStation(train, stationValue) {
  if (!stationValue) return true;
  const station = getStationCached(stationValue);
  if (!station) return false;
  return train.routeStationsSet.has(normalize(station.code));
}

function matchesBetweenStations(train, originValue, destinationValue) {
  if (originValue && destinationValue) {
    const origin = getStationCached(originValue);
    const destination = getStationCached(destinationValue);
    if (!origin || !destination) return false;
    if (origin.code === destination.code) return false;
    const originCode = normalize(origin.code);
    const destCode = normalize(destination.code);
    const originIndex = train.stopIndicesMap.get(originCode) ?? -1;
    const destinationIndex = train.stopIndicesMap.get(destCode) ?? -1;
    return originIndex >= 0 && destinationIndex > originIndex;
  }
  return true;
}

function compareValue(train, key) {
  switch (key) {
    case 'trainNo': return Number(train.trainNo);
    case 'trainName': return normalize(train.trainName);
    case 'departure': return minuteValue(train.departure) ?? 0;
    case 'arrival': return minuteValue(train.arrival) ?? 0;
    case 'journeyMinutes': return train.journeyMinutes ?? 0;
    case 'distanceKm': return train.distanceKm ?? 0;
    case 'stopsCount': return train.stops.length;
    case 'averageSpeed': return train.averageSpeed === '—' ? 0 : Number(train.averageSpeed);
    default: return train.trainNo;
  }
}

function filterTrains(filters) {
  const numberQuery = filters.number.replace(/\D/g, '');
  const nameQuery = normalize(filters.name);
  const allowedZones = filters.advancedZones.length ? filters.advancedZones : (filters.zone ? [filters.zone] : []);

  return trains.filter(train => {
    if (filters.mode === 'number') {
      if (!numberQuery || numberQuery.length < 4 || numberQuery.length > 6) return false;
      if (!normalize(train.trainNo).includes(numberQuery)) return false;
    }
    if (filters.mode === 'name' && nameQuery && !normalize(train.trainName).includes(nameQuery)) return false;
    if (filters.mode === 'station' && !matchesStation(train, filters.station)) return false;
    if (filters.mode === 'between' && !matchesBetweenStations(train, filters.origin, filters.destination)) return false;

    if (allowedZones.length) {
      const trainDivs = [...new Set(train.stops.map(s => {
        const stn = stationLookupByCode.get(normalize(s.code));
        return stn ? stn.division : '';
      }).filter(Boolean))];
      if (!allowedZones.some(zone => trainDivs.some(td => normalize(td).includes(normalize(zone))))) return false;
    }
    if (filters.types.length && !filters.types.includes(train.type)) return false;
    if (filters.days.length && !filters.days.some(day => train.runningDays.includes(day))) return false;

    if (filters.depStart || filters.depEnd) {
      const dep = minuteValue(train.departure);
      if (dep == null) return false;
      if (filters.depStart && dep < minuteValue(filters.depStart)) return false;
      if (filters.depEnd && dep > minuteValue(filters.depEnd)) return false;
    }
    if (filters.arrStart || filters.arrEnd) {
      const arr = minuteValue(train.arrival);
      if (arr == null) return false;
      if (filters.arrStart && arr < minuteValue(filters.arrStart)) return false;
      if (filters.arrEnd && arr > minuteValue(filters.arrEnd)) return false;
    }
    if (filters.journeyMin && (train.journeyMinutes ?? 0) < Number(filters.journeyMin)) return false;
    if (filters.journeyMax && (train.journeyMinutes ?? 0) > Number(filters.journeyMax)) return false;
    if (filters.distanceMin && train.distanceKm < Number(filters.distanceMin)) return false;
    if (filters.distanceMax && train.distanceKm > Number(filters.distanceMax)) return false;
    if (filters.maxStops && train.stops.length > Number(filters.maxStops)) return false;
    return true;
  });
}

function sortResults(items, key, direction) {
  const dir = direction === 'desc' ? -1 : 1;
  return [...items].sort((left, right) => {
    const a = compareValue(left, key);
    const b = compareValue(right, key);
    if (typeof a === 'string') return a.localeCompare(b) * dir;
    return (a - b) * dir;
  });
}

function updateAnalytics(results) {
  const cards = [
    ['Total Trains Found', results.length]
  ];
  document.getElementById('analyticsCards').innerHTML = cards.map(([label, value]) => `
    <article class="analytics-card">
      <div class="analytics-value">${escapeHtml(value)}</div>
      <div class="analytics-label">${escapeHtml(label)}</div>
    </article>
  `).join('');
}

function buildRow(train, index, filters) {
  const typeClass = trainTypeBadge[train.type] || 'badge-mail';
  const rowId = `detail-${train.trainNo}-${index}`;
  const nameQuery = filters.name || filters.route || '';
  
  const originStn = stationLookupByCode.get(normalize(train.stops[0]?.code));
  const originDiv = originStn ? originStn.division : 'Northern Division';
  const divTransitions = [...new Set(train.stops.map(s => {
    const stn = stationLookupByCode.get(normalize(s.code));
    return stn ? stn.division : '';
  }).filter(Boolean))];

  return `
    <tr class="result-row" data-train-no="${escapeHtml(train.trainNo)}">
      <td><a class="train-link" href="train-details.html?train=${escapeHtml(train.trainNo)}">${escapeHtml(train.trainNo)}</a></td>
      <td class="train-name-cell"><a class="train-link" href="train-details.html?train=${escapeHtml(train.trainNo)}">${highlightMatch(train.trainName, nameQuery)}</a></td>
      <td><span class="train-type-pill ${typeClass}">${escapeHtml(train.type)}</span></td>
      <td>${escapeHtml(train.origin)}</td>
      <td>${escapeHtml(train.destination)}</td>
      <td class="text-center mono-time">${escapeHtml(train.departure)}</td>
      <td class="text-center mono-time">${escapeHtml(train.arrival)}</td>
      <td class="text-end mono-time">${escapeHtml(train.journeyTime)}</td>
      <td class="text-end">${escapeHtml(String(train.distanceKm))} km</td>
      <td class="text-end">${escapeHtml(String(train.stops.length))}</td>
      <td class="text-end">${escapeHtml(String(train.averageSpeed))}</td>
      <td>${escapeHtml(train.runningDays.join(', '))}</td>
    </tr>
    <tr class="detail-row collapse-row" id="${rowId}" hidden>
      <td colspan="12" class="detail-cell">
        <div class="detail-panel">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
                <span class="train-type-pill ${typeClass}">${escapeHtml(train.type)}</span>
                <span class="portal-pill">${escapeHtml(originDiv)}</span>
                <span class="portal-pill">${escapeHtml(train.status)}</span>
              </div>
              <h3 class="h5 mb-1">${escapeHtml(train.trainName)}</h3>
              <div class="portal-muted small">${escapeHtml(train.origin)} → ${escapeHtml(train.destination)}</div>
            </div>
            <button class="btn btn-outline-secondary btn-sm" type="button" data-collapse-close="${rowId}">Close</button>
          </div>
          <div class="detail-grid mb-3">
            <div class="detail-card"><span class="detail-label">Journey Time</span><span class="detail-value">${escapeHtml(train.journeyTime)}</span></div>
            <div class="detail-card"><span class="detail-label">Total Distance</span><span class="detail-value">${escapeHtml(String(train.distanceKm))} km</span></div>
            <div class="detail-card"><span class="detail-label">Running Days</span><span class="detail-value">${escapeHtml(train.runningDays.join(', '))}</span></div>
            <div class="detail-card"><span class="detail-label">Average Speed</span><span class="detail-value">${escapeHtml(String(train.averageSpeed))}</span></div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-lg-6">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Route Summary</h4></div>
                <p class="mb-2">${escapeHtml(train.route)}</p>
                <div class="d-flex flex-wrap gap-2">${divTransitions.map(div => `<span class="portal-pill">${escapeHtml(div)}</span>`).join('')}</div>
              </div>
            </div>
            <div class="col-12 col-lg-6">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Coach & Loco</h4></div>
                <p class="mb-2"><strong>Loco:</strong> ${escapeHtml(train.loco)}</p>
                <p class="mb-2"><strong>Coach summary:</strong> ${escapeHtml(train.coachSummary.join(', '))}</p>
                <div class="d-flex flex-wrap gap-2">${train.facilities.map(item => `<span class="portal-pill">${escapeHtml(item)}</span>`).join('')}</div>
              </div>
            </div>
          </div>
          <div class="row g-3">
            <div class="col-12 col-lg-7">
              <div class="table-responsive">
                <table class="table table-sm mini-table align-middle mb-0">
                  <thead><tr><th>#</th><th>Station</th><th>Arr</th><th>Dep</th><th>Halt</th><th>Platform</th><th>Day</th><th>Distance</th></tr></thead>
                  <tbody>
                    ${train.stops.map((stop, stopIndex) => `
                      <tr>
                        <td>${stopIndex + 1}</td>
                        <td><strong>${escapeHtml(stop.code)}</strong> - ${escapeHtml(stop.name)}</td>
                        <td class="mono-time">${escapeHtml(stop.arrival)}</td>
                        <td class="mono-time">${escapeHtml(stop.departure)}</td>
                        <td>${stop.departure === '-' || stop.arrival === '-' ? '—' : '2m'}</td>
                        <td>${escapeHtml(stop.platform)}</td>
                        <td>${escapeHtml(String(stop.day))}</td>
                        <td>${escapeHtml(String(stop.distanceKm))} km</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
            <div class="col-12 col-lg-5">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Important Halts</h4></div>
                <ul class="mb-3">${train.importantHalts.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
                <div class="small portal-muted"><strong>Railway Division Transitions:</strong> ${escapeHtml(divTransitions.join(' → '))}</div>
              </div>
            </div>
          </div>
        </div>
      </td>
    </tr>
  `;
}

function renderResults(results) {
  const total = results.length;
  const pages = Math.max(1, Math.ceil(total / state.perPage));
  if (state.page > pages) state.page = pages;
  const start = (state.page - 1) * state.perPage;
  const pageItems = results.slice(start, start + state.perPage);

  updateAnalytics(results);
  document.getElementById('resultsCount').textContent = `${total} train${total === 1 ? '' : 's'} found`;
  document.getElementById('resultsMeta').textContent = total ? 'Click a train number or name to open Train Details. Click a row to expand inline details.' : 'No matching records were found.';
  document.getElementById('paginationSummary').textContent = total ? `Showing ${Math.min(start + 1, total)} to ${Math.min(start + state.perPage, total)} of ${total}` : 'No results to paginate';

  if (!total) {
    if (state.filters && state.filters.mode === 'between') {
      const fromStation = stations.find(s => s.code.toLowerCase() === state.filters.origin.toLowerCase() || s.name.toLowerCase() === state.filters.origin.toLowerCase());
      const toStation = stations.find(s => s.code.toLowerCase() === state.filters.destination.toLowerCase() || s.name.toLowerCase() === state.filters.destination.toLowerCase());

      const fromLabel = fromStation ? `${fromStation.name} (${fromStation.code})` : (state.filters.origin || 'Unknown Origin');
      const toLabel = toStation ? `${toStation.name} (${toStation.code})` : (state.filters.destination || 'Unknown Destination');

      document.getElementById('resultsTableBody').innerHTML = `
        <tr>
          <td colspan="12">
            <div class="empty-state p-4 text-center">
              <div class="border rounded p-3 mb-4 mx-auto text-start bg-light" style="max-width: 500px;">
                <div class="row text-center align-items-center">
                  <div class="col-5">
                    <div class="text-muted small">From Station</div>
                    <strong>${escapeHtml(fromLabel)}</strong>
                  </div>
                  <div class="col-2 fs-4">➔</div>
                  <div class="col-5">
                    <div class="text-muted small">To Station</div>
                    <strong>${escapeHtml(toLabel)}</strong>
                  </div>
                </div>
              </div>
              <div class="empty-illustration fs-1 mb-2">🚆</div>
              <h4 class="mb-2">No trains are currently available between the selected stations.</h4>
              <p class="portal-muted mb-4">The station information has been loaded successfully, but there are no train services available in the database yet.</p>
              <div class="d-flex flex-wrap justify-content-center gap-2">
                <button type="button" class="btn btn-primary" id="btnSearchAgain">Search Again</button>
                <button type="button" class="btn btn-secondary" id="btnChangeStations">Change Stations</button>
                <a href="index.html" class="btn btn-outline-secondary">Return Home</a>
              </div>
            </div>
          </td>
        </tr>
      `;
      document.getElementById('btnSearchAgain')?.addEventListener('click', () => { runSearch(false); });
      document.getElementById('btnChangeStations')?.addEventListener('click', () => {
        document.getElementById('originStationInput').focus();
      });
      renderPagination(1, 1);
      return;
    }

    document.getElementById('resultsTableBody').innerHTML = `
      <tr>
        <td colspan="12">
          <div class="empty-state p-4 text-center">
            <div class="empty-illustration fs-1 mb-2">🚆</div>
            <h4 class="mb-2">No trains found.</h4>
            <p class="portal-muted mb-4">Train services have not yet been added to the database.</p>
            <div class="d-flex flex-wrap justify-content-center gap-2">
              <button type="button" class="btn btn-primary" id="emptyResetBtn">Clear filters</button>
              <a href="index.html" class="btn btn-outline-secondary">Return Home</a>
            </div>
          </div>
        </td>
      </tr>
    `;
    document.getElementById('emptyResetBtn')?.addEventListener('click', resetFilters);
    renderPagination(1, 1);
    return;
  }

  document.getElementById('resultsTableBody').innerHTML = pageItems.map((train, index) => buildRow(train, start + index, state.filters || {})).join('');
  wireExpanders();
  renderPagination(state.page, pages);
}

function renderPagination(page, totalPages) {
  if (totalPages <= 1) {
    document.getElementById('paginationList').innerHTML = '';
    return;
  }
  const pages = [];
  const push = (label, target, disabled = false, active = false) => pages.push(`<li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}"><button class="page-link" type="button" data-page="${target}" ${disabled ? 'disabled' : ''}>${label}</button></li>`);
  push('«', Math.max(1, page - 1), page === 1);
  for (let i = 1; i <= totalPages; i += 1) push(String(i), i, false, i === page);
  push('»', Math.min(totalPages, page + 1), page === totalPages);
  document.getElementById('paginationList').innerHTML = pages.join('');
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
    state.page = Number(button.dataset.page);
    renderResults(state.filtered);
  }));
}

function wireExpanders() {
  document.querySelectorAll('.result-row').forEach(row => {
    row.addEventListener('click', event => {
      if (event.target.closest('a, button')) return;
      const next = row.nextElementSibling;
      if (!next || !next.classList.contains('detail-row')) return;
      next.hidden = !next.hidden;
    });
  });
  document.querySelectorAll('[data-collapse-close]').forEach(button => {
    button.addEventListener('click', () => {
      const detailRow = document.getElementById(button.dataset.collapseClose);
      if (detailRow) detailRow.hidden = true;
    });
  });
}

function disableControls(disabled) {
  document.querySelectorAll('#searchForm input, #searchForm select, #searchForm button, #searchForm textarea').forEach(control => {
    control.disabled = disabled;
    control.classList.toggle('disabled', disabled);
  });
  ['exportCsvBtn', 'printBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.disabled = disabled;
    el.classList.toggle('disabled', disabled);
  });
}

function showLoading() {
  document.getElementById('resultsTableBody').innerHTML = Array.from({ length: 5 }).map(() => '<tr class="skeleton-row"><td colspan="12">&nbsp;</td></tr>').join('');
}

function updateRecent(filters, results) {
  // History disabled
}

function runSearch(pushHistory = true) {
  state.mode = document.getElementById('searchMode').value;
  const filters = readFilters();
  state.filters = filters;

  const tableHead = document.querySelector('.results-table thead');

  if (filters.mode === 'line') {
    if (tableHead) {
      tableHead.innerHTML = `
        <tr>
          <th>Line Code</th>
          <th>Line Name</th>
          <th>Origin</th>
          <th>Destination</th>
          <th class="text-end">Stations</th>
          <th class="text-end">Distance</th>
          <th>Gauge</th>
          <th>Status</th>
        </tr>
      `;
    }
    
    state.loading = true;
    disableControls(true);
    showLoading();

    const query = filters.line || '';
    fetch(`/lines/search?q=${encodeURIComponent(query)}`)
      .then(res => {
        if (!res.ok) throw new Error("Search request failed");
        return res.json();
      })
      .then(lines => {
        state.results = lines;
        state.filtered = lines;
        state.page = 1;
        state.loading = false;
        disableControls(false);
        renderLineResults(lines);
      })
      .catch(err => {
        console.error("Failed to search lines:", err);
        state.loading = false;
        disableControls(false);
        const body = document.getElementById('resultsTableBody');
        if (body) {
          body.innerHTML = `
            <tr>
              <td colspan="12">
                <div class="empty-state p-4 text-center">
                  <h4 class="mb-2 text-danger">Search failed</h4>
                  <p class="portal-muted">Could not connect to the backend server to fetch railway lines.</p>
                </div>
              </td>
            </tr>
          `;
        }
      });
    return;
  }

  // Restore train headers
  if (tableHead) {
    tableHead.innerHTML = `
      <tr>
        <th>Train No</th>
        <th>Train Name</th>
        <th>Train Type</th>
        <th>Origin</th>
        <th>Destination</th>
        <th class="text-center">Departure</th>
        <th class="text-center">Arrival</th>
        <th class="text-end">Journey Time</th>
        <th class="text-end">Distance</th>
        <th class="text-end">Stops</th>
        <th class="text-end">Average Speed</th>
        <th>Running Days</th>
      </tr>
    `;
  }

  if (filters.mode === 'between' && filters.origin && filters.destination && normalize(filters.origin) === normalize(filters.destination)) {
    document.getElementById('resultsCount').textContent = 'Origin and destination must differ';
    document.getElementById('resultsMeta').textContent = 'Choose two different stations before searching.';
    return;
  }

  if (filters.mode === 'number' && filters.number && (!/^[0-9]{4,6}$/.test(filters.number))) {
    document.getElementById('resultsCount').textContent = 'Enter a 4 to 6 digit train number';
    document.getElementById('resultsMeta').textContent = 'Train numbers accept only numeric values.';
    return;
  }

  state.loading = true;
  disableControls(true);

  // Setup a deferred loading indicator: only show skeleton if query takes > 150ms
  const loadingTimer = setTimeout(() => {
    if (state.loading) {
      showLoading();
    }
  }, 150);

  const run = () => {
    let matches = filterTrains(filters);
    matches = [...matches].sort((left, right) => {
      const a = compareValue(left, filters.sortBy);
      const b = compareValue(right, filters.sortBy);
      const dir = filters.sortDirection === 'desc' ? -1 : 1;
      if (typeof a === 'string') return a.localeCompare(b) * dir;
      return (a - b) * dir;
    });

    clearTimeout(loadingTimer);
    state.results = matches;
    state.filtered = matches;
    state.page = 1;
    state.loading = false;
    disableControls(false);
    renderResults(matches);
    if (pushHistory) updateRecent(filters, matches);
  };

  // Run the search query immediately inside animation frame
  requestAnimationFrame(run);
}

function renderLineResults(results) {
  const total = results.length;
  const pages = Math.max(1, Math.ceil(total / state.perPage));
  if (state.page > pages) state.page = pages;
  const start = (state.page - 1) * state.perPage;
  const pageItems = results.slice(start, start + state.perPage);

  document.getElementById('resultsCount').textContent = `${total} line${total === 1 ? '' : 's'} found`;
  document.getElementById('resultsMeta').textContent = total ? 'Click a line code or name to open Line Details.' : 'No matching records were found.';
  document.getElementById('paginationSummary').textContent = total ? `Showing ${Math.min(start + 1, total)} to ${Math.min(start + state.perPage, total)} of ${total}` : 'No results to paginate';

  const body = document.getElementById('resultsTableBody');
  if (!body) return;

  if (!total) {
    body.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="empty-state p-4 text-center">
            <div class="empty-illustration fs-1 mb-2">🚆</div>
            <h4 class="mb-2">No railway lines found.</h4>
            <p class="portal-muted mb-4">No lines in the database match your search query.</p>
          </div>
        </td>
      </tr>
    `;
    renderPagination(1, 1);
    return;
  }

  body.innerHTML = pageItems.map((line, index) => {
    return `
      <tr class="result-row" style="cursor: pointer;" onclick="window.location.href='line-details.html?line=${line.line_code}'">
        <td><code>${escapeHtml(line.line_code)}</code></td>
        <td><strong>${escapeHtml(line.line_name)}</strong></td>
        <td>${escapeHtml(line.origin_station_code)}</td>
        <td>${escapeHtml(line.destination_station_code)}</td>
        <td class="text-end">${line.total_stations}</td>
        <td class="text-end">${line.total_distance.toFixed(1)} km</td>
        <td><span class="badge text-bg-secondary font-size-11">${escapeHtml(line.gauge)}</span></td>
        <td><span class="badge ${line.status === 'Active' ? 'bg-success' : 'bg-warning text-dark'}">${escapeHtml(line.status)}</span></td>
      </tr>
    `;
  }).join('');

  renderLinePagination(state.page, pages);
}

function renderLinePagination(page, totalPages) {
  if (totalPages <= 1) {
    document.getElementById('paginationList').innerHTML = '';
    return;
  }
  const pages = [];
  const push = (label, target, disabled = false, active = false) => pages.push(`<li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}"><button class="page-link" type="button" data-line-page="${target}" ${disabled ? 'disabled' : ''}>${label}</button></li>`);
  push('«', Math.max(1, page - 1), page === 1);
  for (let i = 1; i <= totalPages; i += 1) push(String(i), i, false, i === page);
  push('»', Math.min(totalPages, page + 1), page === totalPages);
  document.getElementById('paginationList').innerHTML = pages.join('');
  document.querySelectorAll('[data-line-page]').forEach(button => button.addEventListener('click', () => {
    state.page = Number(button.dataset.linePage);
    renderLineResults(state.filtered);
  }));
}

function resetFilters() {
  document.getElementById('searchForm').reset();
  document.getElementById('searchMode').value = 'number';
  state.mode = 'number';
  state.advancedZones = [];
  document.querySelectorAll('[data-type-check]').forEach(check => { check.checked = false; });
  document.querySelectorAll('.running-day-checkbox').forEach(c => { c.checked = true; });
  updateRunningDaysButtonText();
  renderAdvancedZoneChips();
  switchMode();
  runSearch(false);
}

function switchMode() {
  document.getElementById('searchForm').dataset.mode = document.getElementById('searchMode').value;
}

function runPopular(trainNo) {
  document.getElementById('searchMode').value = 'number';
  document.getElementById('trainNumberInput').value = trainNo;
  switchMode();
  runSearch();
}

function exportCsv() {
  const headers = ['Train No', 'Train Name', 'Train Type', 'Origin', 'Destination', 'Departure', 'Arrival', 'Journey Time', 'Distance', 'Stops', 'Average Speed', 'Running Days'];
  const rows = [headers.join(',')].concat(state.filtered.map(train => [
    train.trainNo,
    `"${train.trainName.replace(/"/g, '""')}"`,
    train.type,
    train.origin,
    train.destination,
    train.departure,
    train.arrival,
    train.journeyTime,
    train.distanceKm,
    train.stops.length,
    train.averageSpeed,
    `"${train.runningDays.join(' | ')}"`,
  ].join(',')));
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'mrrts-search-results.csv';
  link.click();
}

function bindEvents() {
  const form = document.getElementById('searchForm');
  if (form) form.addEventListener('submit', event => { event.preventDefault(); runSearch(); });

  const numInput = document.getElementById('trainNumberInput');
  const numSuggestions = document.getElementById('trainNumberSuggestions');
  numInput?.addEventListener('input', () => {
    const val = numInput.value.trim();
    if (val.length < 1) {
      if (numSuggestions) numSuggestions.innerHTML = '';
      return;
    }
    const matches = trains.filter(t => t.trainNo.startsWith(val)).slice(0, 10);
    if (numSuggestions) numSuggestions.innerHTML = matches.map(t => `<option value="${escapeHtml(t.trainNo)}">${escapeHtml(t.trainName)}</option>`).join('');
  });

  const nameInput = document.getElementById('trainNameInput');
  const nameSuggestions = document.getElementById('trainNameSuggestions');
  nameInput?.addEventListener('input', () => {
    const val = nameInput.value.trim().toLowerCase();
    if (val.length < 1) {
      if (nameSuggestions) nameSuggestions.innerHTML = '';
      return;
    }
    const matches = trains.filter(t => t.trainName.toLowerCase().includes(val)).slice(0, 10);
    if (nameSuggestions) nameSuggestions.innerHTML = matches.map(t => `<option value="${escapeHtml(t.trainName)}">${escapeHtml(t.trainNo)}</option>`).join('');
  });

  ['trainNumberInput', 'trainNameInput', 'originStationInput', 'destinationStationInput', 'stationSearchInput', 'routeKeywordInput', 'lineQueryInput', 'zoneInput', 'depStart', 'depEnd', 'arrStart', 'arrEnd', 'journeyMin', 'journeyMax', 'distanceMin', 'distanceMax', 'maxStops'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', debounce(() => runSearch(), 250));
  });

  document.getElementById('searchMode').addEventListener('change', () => { switchMode(); runSearch(false); });
  document.getElementById('sortBy').addEventListener('change', () => runSearch());
  document.getElementById('sortDirection').addEventListener('change', () => runSearch());
  document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
  document.getElementById('printBtn').addEventListener('click', () => window.print());
  document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);
  document.getElementById('clearTypeSelection').addEventListener('click', () => { document.querySelectorAll('[data-type-check]').forEach(check => { check.checked = false; }); runSearch(); });
  document.getElementById('clearDaySelection').addEventListener('click', () => {
    document.querySelectorAll('.running-day-checkbox').forEach(c => { c.checked = false; });
    updateRunningDaysButtonText();
    runSearch();
  });
  document.getElementById('themeToggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-bs-theme') || 'light';
    document.documentElement.setAttribute('data-bs-theme', current === 'light' ? 'dark' : 'light');
    document.getElementById('themeToggle').textContent = current === 'light' ? '☀️' : '🌙';
  });
  document.getElementById('typeCheckboxGrid').addEventListener('change', () => runSearch());
  document.querySelectorAll('.running-day-checkbox').forEach(c => {
    c.addEventListener('change', () => {
      updateRunningDaysButtonText();
      runSearch();
    });
  });
  document.getElementById('advancedZoneInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const value = document.getElementById('advancedZoneInput').value.trim();
      if (value && !state.advancedZones.includes(value)) {
        state.advancedZones.push(value);
        renderAdvancedZoneChips();
        document.getElementById('advancedZoneInput').value = '';
        runSearch();
      }
    }
  });
  document.getElementById('advancedZoneChips').addEventListener('click', event => {
    const chip = event.target.closest('[data-zone-chip]');
    if (!chip) return;
    state.advancedZones = state.advancedZones.filter(zone => zone !== chip.dataset.zoneChip);
    renderAdvancedZoneChips();
    runSearch();
  });
  ['recentSearchList', 'recentSearchListMobile'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', event => {
      const button = event.target.closest('[data-recent]');
      if (!button) return;
      handleRecentClick(JSON.parse(button.dataset.recent));
    });
  });
  document.getElementById('popularSearchGrid').addEventListener('click', event => {
    const card = event.target.closest('[data-popular-train]');
    if (!card) return;
    runPopular(card.dataset.popularTrain);
  });
}

function handleRecentClick(filters) {
  document.getElementById('searchMode').value = filters.mode || 'number';
  document.getElementById('trainNumberInput').value = filters.number || '';
  document.getElementById('trainNameInput').value = filters.name || '';
  document.getElementById('originStationInput').value = filters.origin || '';
  document.getElementById('destinationStationInput').value = filters.destination || '';
  document.getElementById('stationSearchInput').value = filters.station || '';
  document.getElementById('routeKeywordInput').value = filters.route || '';
  document.getElementById('zoneInput').value = filters.zone || '';
  document.getElementById('depStart').value = filters.depStart || '';
  document.getElementById('depEnd').value = filters.depEnd || '';
  document.getElementById('arrStart').value = filters.arrStart || '';
  document.getElementById('arrEnd').value = filters.arrEnd || '';
  document.getElementById('journeyMin').value = filters.journeyMin || '';
  document.getElementById('journeyMax').value = filters.journeyMax || '';
  document.getElementById('distanceMin').value = filters.distanceMin || '';
  document.getElementById('distanceMax').value = filters.distanceMax || '';
  document.getElementById('maxStops').value = filters.maxStops || '';
  document.getElementById('sortBy').value = filters.sortBy || 'trainNo';
  document.getElementById('sortDirection').value = filters.sortDirection || 'asc';
  document.querySelectorAll('[data-type-check]').forEach(check => { check.checked = (filters.types || []).includes(check.value); });
  document.querySelectorAll('[data-day-chip]').forEach(button => {
    const active = (filters.days || []).includes(button.dataset.value);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  state.advancedZones = filters.advancedZones || [];
  renderAdvancedZoneChips();
  switchMode();
  runSearch(false);
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function initSearchPage() {
  localStorage.removeItem('mrrts-recent-searches');
  renderSuggestions();
  renderTypes();
  renderDays();
  renderPopular();
  renderRecent();
  renderQuickFilters();
  renderAdvancedZoneChips();
  bindEvents();

  new StationAutocomplete(document.getElementById('originStationInput'));
  new StationAutocomplete(document.getElementById('destinationStationInput'));
  new StationAutocomplete(document.getElementById('stationSearchInput'));

  switchMode();
  runSearch(false);
}

export { initSearchPage };