import { stations, trainTypes, trainTypeBadge, trainTypeShort, weekdays, zones, trains, minuteValue, durationLabel, normalize } from './data-module.js';
import { escapeHtml, normalizeStationQuery, stationLabel } from './utils.js';
import { StationAutocomplete } from './station-service.js';

const state = {
  from: '',
  to: '',
  journeyDate: '',
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  category: '',
  page: 1,
  perPage: 8,
  results: [],
  filtered: [],
  loading: false,
  filters: {},
  selected: new Set()
};

function renderOptions() {
  const stationOptions = stations.map(station => `
    <option value="${escapeHtml(station.code)}">${escapeHtml(stationLabel(station))}</option>
    <option value="${escapeHtml(station.name)}">${escapeHtml(station.code)} - ${escapeHtml(station.name)}</option>
  `).join('');
  
  const fromSuggestions = document.getElementById('fromStationSuggestions');
  if (fromSuggestions) fromSuggestions.innerHTML = stationOptions;
  
  const toSuggestions = document.getElementById('toStationSuggestions');
  if (toSuggestions) toSuggestions.innerHTML = stationOptions;
  
  const zoneSuggestions = document.getElementById('zoneSuggestions');
  if (zoneSuggestions) zoneSuggestions.innerHTML = zones.map(zone => `<option value="${escapeHtml(zone)}"></option>`).join('');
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

function readCategories() {
  const select = document.getElementById('categorySelect');
  const val = select ? select.value : '';
  return val ? [val] : [];
}

function readDays() {
  const checkboxes = document.querySelectorAll('.running-day-checkbox');
  return Array.from(checkboxes).filter(c => c.checked).map(c => c.value);
}

function compareValue(train, key) {
  switch (key) {
    case 'trainNo': return Number(train.trainNo);
    case 'trainName': return normalize(train.trainName);
    case 'departure': return minuteValue(train.departure) ?? 0;
    case 'arrival': return minuteValue(train.arrival) ?? 0;
    case 'journeyMinutes': return train.journeyMinutes ?? 0;
    case 'distanceKm': return train.distanceKm ?? 0;
    case 'averageSpeed': return train.averageSpeed === '—' ? 0 : Number(train.averageSpeed);
    default: return train.trainNo;
  }
}

function getStation(value) {
  return normalizeStationQuery(value, stations, normalize);
}

function routeTouches(train, fromStation, toStation) {
  if (!train.stops) return false;
  const fromIndex = train.stops.findIndex(stop => normalize(stop.code) === normalize(fromStation.code) || normalize(stop.name) === normalize(fromStation.name));
  const toIndex = train.stops.findIndex(stop => normalize(stop.code) === normalize(toStation.code) || normalize(stop.name) === normalize(toStation.name));
  return fromIndex >= 0 && toIndex >= 0 && fromIndex < toIndex;
}

function filterTrains(filters) {
  const fromStation = getStation(filters.from);
  const toStation = getStation(filters.to);
  return trains.filter(train => {
    if (!fromStation || !toStation) return false;
    if (fromStation.code === toStation.code) return false;
    if (!routeTouches(train, fromStation, toStation)) return false;

    if (filters.categories.length && !filters.categories.includes(train.type)) return false;
    if (filters.days.length && !filters.days.some(day => train.runningDays.includes(day))) return false;
    if (filters.zone && normalize(filters.zone) !== normalize(train.zone)) return false;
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

function sortResults(results, sortBy, sortDirection) {
  const dir = sortDirection === 'desc' ? -1 : 1;
  return [...results].sort((left, right) => {
    const a = compareValue(left, sortBy);
    const b = compareValue(right, sortBy);
    if (typeof a === 'string') return a.localeCompare(b) * dir;
    return (a - b) * dir;
  });
}

function getRouteSummary(train, fromStation, toStation) {
  const fromIndex = train.stops.findIndex(stop => normalize(stop.code) === normalize(fromStation.code) || normalize(stop.name) === normalize(fromStation.name));
  const toIndex = train.stops.findIndex(stop => normalize(stop.code) === normalize(toStation.code) || normalize(stop.name) === normalize(toStation.name));
  const stops = train.stops.slice(fromIndex, toIndex + 1);
  const fromStop = stops[0];
  const toStop = stops[stops.length - 1];
  return { fromIndex, toIndex, stops, fromStop, toStop };
}

function routeStats(train, fromStation, toStation) {
  const { stops } = getRouteSummary(train, fromStation, toStation);
  const stateNames = Array.from(new Set(stops.map(stop => stop.address?.split(',').pop()?.trim()).filter(Boolean)));
  const zoneNames = Array.from(new Set(stops.map(stop => stop.zone).filter(Boolean)));
  return {
    intermediateCount: Math.max(0, stops.length - 2),
    scheduledStops: Math.max(0, stops.length - 2),
    passingStations: Math.max(0, stops.length - 2),
    states: stateNames,
    zones: zoneNames,
  };
}

function updateAnalytics(results) {
  const cards = [
    ['Total Trains', results.length]
  ];
  const analyticsCards = document.getElementById('analyticsCards');
  if (analyticsCards) {
    analyticsCards.innerHTML = cards.map(([label, value]) => `<article class="analytics-card"><div class="analytics-value">${escapeHtml(value)}</div><div class="analytics-label">${escapeHtml(label)}</div></article>`).join('');
  }
}

function renderSummary(results, filters) {
  const fromStation = getStation(filters.from);
  const toStation = getStation(filters.to);
  const directTrains = results.length;
  const fastest = results.reduce((best, item) => (!best || (item.journeyMinutes ?? 999999) < (best.journeyMinutes ?? 999999) ? item : best), null);
  const earliestDeparture = results.reduce((best, item) => {
    const current = minuteValue(item.departure) ?? 9999;
    const previous = best == null ? 9999 : minuteValue(best.departure) ?? 9999;
    return current < previous ? item : best;
  }, null);
  const latestDeparture = results.reduce((best, item) => {
    const current = minuteValue(item.departure) ?? -1;
    const previous = best == null ? -1 : minuteValue(best.departure) ?? -1;
    return current > previous ? item : best;
  }, null);
  const el = document.getElementById('searchSummary');
  if (el) {
    el.innerHTML = `
      <div><span class="summary-label">From:</span><span class="summary-value">${escapeHtml(fromStation ? stationLabel(fromStation) : 'Select station')}</span></div>
      <div><span class="summary-label">To:</span><span class="summary-value">${escapeHtml(toStation ? stationLabel(toStation) : 'Select station')}</span></div>
      <div><span class="summary-label">Journey Date:</span><span class="summary-value">${escapeHtml(filters.journeyDate || 'Today')}</span></div>
      <div><span class="summary-label">Total Trains Found:</span><span class="summary-value">${escapeHtml(String(results.length))}</span></div>
      <div><span class="summary-label">Direct Trains:</span><span class="summary-value">${escapeHtml(String(directTrains))}</span></div>
      <div><span class="summary-label">Fastest Journey:</span><span class="summary-value">${escapeHtml(fastest ? fastest.journeyTime : '—')}</span></div>
      <div><span class="summary-label">Earliest Departure:</span><span class="summary-value">${escapeHtml(earliestDeparture ? earliestDeparture.departure : '—')}</span></div>
      <div><span class="summary-label">Latest Departure:</span><span class="summary-value">${escapeHtml(latestDeparture ? latestDeparture.departure : '—')}</span></div>
    `;
  }
}

function renderRunningDays(train) {
  return weekdays.map(day => `<span class="running-day ${train.runningDays.includes(day) ? 'active' : ''}">${escapeHtml(day.slice(0, 1))}</span>`).join('');
}

function renderDetails(train, fromStation, toStation, index) {
  const { stops } = getRouteSummary(train, fromStation, toStation);
  const stats = routeStats(train, fromStation, toStation);
  const rowId = `between-detail-${train.trainNo}-${index}`;
  
  // Safe fallbacks for missing properties
  const zoneNames = stats.zoneNames || [];
  const stateNames = stats.stateNames || [];
  const stopsCount = stats.stopsCount || stops.length;
  const intermediateCount = Math.max(0, stopsCount - 2);
  
  const importantHalts = train.importantHalts || stops.slice(1, -1).filter(s => s.name.toLowerCase().includes('jn') || s.name.toLowerCase().includes('junction')).map(s => s.name);
  const coachSummary = train.coachSummary || ['1A', '2A', '3A', 'SL', 'GEN'];
  const status = train.status || 'Active';
  const maxPermissibleSpeed = train.maxPermissibleSpeed || train.maxSpeed || (['Rajdhani', 'Shatabdi', 'Duronto'].includes(train.type) ? '130 km/h' : (['Passenger', 'MEMU', 'EMU'].includes(train.type) ? '80 km/h' : '110 km/h'));
  
  const loco = train.loco || 'WAP-7';
  const locoShed = train.locoShed || train.zone || 'Mysuru (MYS)';
  const tractionType = train.tractionType || 'Electric';
  const locoChange = train.locoChange || 'Not applicable';
  const eog = train.eog || train.endOnGenerator || 'As per rake';

  return `
    <tr class="result-row" data-train-no="${escapeHtml(train.trainNo)}">
      <td><a class="train-link" href="train-details.html?train=${escapeHtml(train.trainNo)}">${escapeHtml(train.trainNo)}</a></td>
      <td class="train-name-cell"><a class="train-link" href="train-details.html?train=${escapeHtml(train.trainNo)}">${escapeHtml(train.trainName)}</a></td>
      <td><span class="train-type-pill ${trainTypeBadge[train.type]}">${escapeHtml(train.type)}</span></td>
      <td class="text-center mono-time">${escapeHtml(train.departure)}</td>
      <td class="text-center mono-time">${escapeHtml(train.arrival)}</td>
      <td class="text-end mono-time">${escapeHtml(train.journeyTime)}</td>
      <td class="text-end">${escapeHtml(String(train.distanceKm))} km</td>
      <td class="text-end">${escapeHtml(String(train.stops.length))}</td>
      <td class="text-end">${escapeHtml(String(train.averageSpeed))}</td>
      <td class="running-days-cell">${renderRunningDays(train)}</td>
    </tr>
    <tr class="detail-row collapse-row" id="${rowId}" hidden>
      <td colspan="10" class="detail-cell">
        <div class="detail-panel">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
                <span class="train-type-pill ${trainTypeBadge[train.type]}">${escapeHtml(train.type)}</span>
                <span class="portal-pill">${escapeHtml(train.zone)}</span>
                <span class="portal-pill">${escapeHtml(status)}</span>
                <span class="portal-pill">${escapeHtml(fromStation.code)} → ${escapeHtml(toStation.code)}</span>
              </div>
              <h3 class="h5 mb-1">${escapeHtml(train.trainName)}</h3>
              <div class="portal-muted small">${escapeHtml(fromStation.name)} to ${escapeHtml(toStation.name)} · ${escapeHtml(train.origin)} → ${escapeHtml(train.destination)}</div>
            </div>
            <button class="btn btn-outline-secondary btn-sm" type="button" data-collapse-close="${rowId}">Close</button>
          </div>

          <div class="detail-grid mb-3">
            <div class="detail-card"><span class="detail-label">Total Distance</span><span class="detail-value">${escapeHtml(String(train.distanceKm))} km</span></div>
            <div class="detail-card"><span class="detail-label">Journey Duration</span><span class="detail-value">${escapeHtml(train.journeyTime)}</span></div>
            <div class="detail-card"><span class="detail-label">Average Speed</span><span class="detail-value">${escapeHtml(String(train.averageSpeed))}</span></div>
            <div class="detail-card"><span class="detail-label">Stops</span><span class="detail-value">${escapeHtml(String(train.stops.length))}</span></div>
            <div class="detail-card"><span class="detail-label">Maximum Permissible Speed</span><span class="detail-value">${escapeHtml(String(maxPermissibleSpeed))}</span></div>
            <div class="detail-card"><span class="detail-label">Railway Zones</span><span class="detail-value">${escapeHtml(zoneNames.join(', '))}</span></div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-12 col-lg-7">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Complete Route</h4><span class="portal-pill">${escapeHtml(String(stops.length))} stations</span></div>
                <div class="table-responsive mini-table-wrap">
                  <table class="table table-sm mini-table align-middle mb-0">
                    <thead><tr><th>Code</th><th>Station</th><th>Arrival</th><th>Departure</th><th>Halt</th><th>Distance</th></tr></thead>
                    <tbody>${stops.map((stop, stopIndex) => `<tr><td>${escapeHtml(stop.code)}</td><td>${escapeHtml(stop.name)}</td><td class="mono-time">${escapeHtml(stop.arrival)}</td><td class="mono-time">${escapeHtml(stop.departure)}</td><td>${stop.departure === '-' || stop.arrival === '-' ? '—' : '2m'}</td><td>${escapeHtml(String(stop.distanceKm))} km</td></tr>`).join('')}</tbody>
                  </table>
                </div>
              </div>
            </div>
            <div class="col-12 col-lg-5">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Important Halts</h4></div>
                <ul class="mb-3">${importantHalts.length > 0 ? importantHalts.map(item => `<li>${escapeHtml(item)}</li>`).join('') : '<li>No major halts</li>'}</ul>
                <div class="small portal-muted mb-2"><strong>Coach Summary:</strong> ${escapeHtml(coachSummary.join(', '))}</div>
                <div class="d-flex flex-wrap gap-2 mb-2">${coachSummary.map(item => `<span class="portal-pill">${escapeHtml(item)}</span>`).join('')}</div>
                <div class="small portal-muted"><strong>Route Statistics:</strong> ${escapeHtml(String(intermediateCount))} intermediate stations · ${escapeHtml(stateNames.join(', ') || '—')}</div>
              </div>
            </div>
          </div>

          <div class="row g-3">
            <div class="col-12 col-lg-6">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Coach Summary</h4></div>
                <p class="mb-2"><strong>Coach Composition:</strong> ${escapeHtml(coachSummary.join(' · '))}</p>
                <p class="mb-2"><strong>Number of Coaches:</strong> ${escapeHtml(String(coachSummary.length))}</p>
                <p class="mb-2"><strong>End-on Generator:</strong> ${escapeHtml(eog)}</p>
                <p class="mb-2"><strong>Reserved Coaches:</strong> ${escapeHtml(coachSummary.filter(coach => coach !== 'GEN').join(', ') || '—')}</p>
                <p class="mb-0"><strong>General Coaches:</strong> ${escapeHtml(coachSummary.filter(coach => coach === 'GEN').join(', ') || '—')}</p>
              </div>
            </div>
            <div class="col-12 col-lg-6">
              <div class="panel-block h-100">
                <div class="panel-title-row"><h4 class="panel-title">Loco Information</h4></div>
                <p class="mb-2"><strong>Loco Type:</strong> ${escapeHtml(loco)}</p>
                <p class="mb-2"><strong>Loco Shed:</strong> ${escapeHtml(locoShed)}</p>
                <p class="mb-2"><strong>Traction Type:</strong> ${escapeHtml(tractionType)}</p>
                <p class="mb-0"><strong>Loco Change:</strong> ${escapeHtml(locoChange)}</p>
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
  const fromStation = getStation(state.filters.from);
  const toStation = getStation(state.filters.to);

  updateAnalytics(results);
  renderSummary(results, state.filters);
  
  const countEl = document.getElementById('resultsCount');
  if (countEl) countEl.textContent = `${total} train${total === 1 ? '' : 's'} found`;
  
  const metaEl = document.getElementById('resultsMeta');
  if (metaEl) metaEl.textContent = total ? 'Click a train number or train name to open details.' : 'No direct trains found.';
  
  const pagSummaryEl = document.getElementById('paginationSummary');
  if (pagSummaryEl) pagSummaryEl.textContent = total ? `Showing ${Math.min(start + 1, total)} to ${Math.min(start + state.perPage, total)} of ${total}` : 'No results to paginate';

  updateSearchButtonState();

  if (!total) {
    document.getElementById('resultsTableBody').innerHTML = `
      <tr>
        <td colspan="10" class="text-center text-muted py-5">
          <div class="fs-1 mb-2">🚆</div>
          <h4 class="mb-2">No trains found between the selected stations.</h4>
          <p class="small text-muted">Train information will become available once train services are added to the system.</p>
        </td>
      </tr>
    `;
    renderPagination(1, 1);
    return;
  }

  document.getElementById('resultsTableBody').innerHTML = pageItems.map((train, index) => renderDetails(train, fromStation, toStation, start + index)).join('');
  wireRows(fromStation, toStation);
  renderPagination(state.page, pages);
}

function renderPagination(page, totalPages) {
  const pagList = document.getElementById('paginationList');
  if (!pagList) return;
  if (totalPages <= 1) {
    pagList.innerHTML = '';
    return;
  }
  const pages = [];
  const push = (label, target, disabled = false, active = false) => pages.push(`<li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}"><button class="page-link" type="button" data-page="${target}" ${disabled ? 'disabled' : ''}>${label}</button></li>`);
  push('«', Math.max(1, page - 1), page === 1);
  for (let i = 1; i <= totalPages; i += 1) push(String(i), i, false, i === page);
  push('»', Math.min(totalPages, page + 1), page === totalPages);
  pagList.innerHTML = pages.join('');
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
    state.page = Number(button.dataset.page);
    renderResults(state.filtered);
  }));
}

function wireRows(fromStation, toStation) {
  document.querySelectorAll('.result-row').forEach(row => {
    row.addEventListener('click', event => {
      if (event.target.closest('a, button, input')) return;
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

function showLoading() {
  const tableBody = document.getElementById('resultsTableBody');
  if (tableBody) {
    tableBody.innerHTML = Array.from({ length: 5 }).map(() => '<tr class="skeleton-row"><td colspan="10">&nbsp;</td></tr>').join('');
  }
}

function readFilters() {
  return {
    from: document.getElementById('fromStationInput')?.value.trim() || '',
    to: document.getElementById('toStationInput')?.value.trim() || '',
    journeyDate: document.getElementById('journeyDateInput')?.value || '',
    days: readDays(),
    categories: readCategories(),
    depStart: document.getElementById('depStart')?.value || '',
    depEnd: document.getElementById('depEnd')?.value || '',
    arrStart: document.getElementById('arrStart')?.value || '',
    arrEnd: document.getElementById('arrEnd')?.value || '',
    journeyMin: document.getElementById('journeyMin')?.value || '',
    journeyMax: document.getElementById('journeyMax')?.value || '',
    distanceMin: document.getElementById('distanceMin')?.value || '',
    distanceMax: document.getElementById('distanceMax')?.value || '',
    maxStops: document.getElementById('maxStops')?.value || '',
    zone: document.getElementById('zoneInput')?.value.trim() || '',
    sortBy: document.getElementById('sortBy')?.value || 'departure',
    sortDirection: document.getElementById('sortDirection')?.value || 'asc',
  };
}

let activeSearchTimeout = null;

function runSearch() {
  if (activeSearchTimeout) {
    clearTimeout(activeSearchTimeout);
    activeSearchTimeout = null;
  }

  const filters = readFilters();
  state.filters = filters;
  
  if (!filters.from || !filters.to) {
    const countEl = document.getElementById('resultsCount');
    if (countEl) countEl.textContent = 'Ready to search';
    const metaEl = document.getElementById('resultsMeta');
    if (metaEl) metaEl.textContent = 'Choose both stations to see trains operating between them.';
    updateSearchButtonState();
    return;
  }
  
  if (normalize(filters.from) === normalize(filters.to)) {
    const countEl = document.getElementById('resultsCount');
    if (countEl) countEl.textContent = 'Origin and destination must differ';
    const metaEl = document.getElementById('resultsMeta');
    if (metaEl) metaEl.textContent = 'Choose two different stations.';
    updateSearchButtonState();
    return;
  }
  
  state.loading = true;
  showLoading();
  updateSearchButtonState();

  // Diagnostic Logs
  console.log('[MRRTS SEARCH] Selected From Station:', filters.from);
  console.log('[MRRTS SEARCH] Selected To Station:', filters.to);
  console.log('[MRRTS SEARCH] Generated search query filters:', filters);

  // Set 10-second timeout protection
  activeSearchTimeout = setTimeout(() => {
    if (state.loading) {
      state.loading = false;
      updateSearchButtonState();
      
      const countEl = document.getElementById('resultsCount');
      if (countEl) countEl.textContent = 'Search request timed out';
      const metaEl = document.getElementById('resultsMeta');
      if (metaEl) metaEl.textContent = 'Please try again.';
      
      const tableBody = document.getElementById('resultsTableBody');
      if (tableBody) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="10" class="text-center text-danger py-5">
              <div class="fs-1 mb-2">⚠️</div>
              <h4 class="mb-2">Search request timed out.</h4>
              <p class="small text-muted">Please try again.</p>
            </td>
          </tr>
        `;
      }
      console.error('[MRRTS SEARCH] Search query timed out after 10 seconds.');
    }
  }, 10000);

  setTimeout(() => {
    try {
      if (!state.loading) return; // query was already aborted/timed out
      
      const matches = sortResults(filterTrains(filters), filters.sortBy, filters.sortDirection);
      
      if (activeSearchTimeout) {
        clearTimeout(activeSearchTimeout);
        activeSearchTimeout = null;
      }
      
      state.results = matches;
      state.filtered = matches;
      state.page = 1;
      state.loading = false;
      state.from = filters.from;
      state.to = filters.to;

      console.log('[MRRTS SEARCH] Search query succeeded. Number of trains found:', matches.length);
      renderResults(matches);
    } catch (error) {
      console.error('[MRRTS SEARCH] Search query encountered an error:', error);
      
      if (activeSearchTimeout) {
        clearTimeout(activeSearchTimeout);
        activeSearchTimeout = null;
      }
      
      state.loading = false;
      updateSearchButtonState();

      const countEl = document.getElementById('resultsCount');
      if (countEl) countEl.textContent = 'Unable to retrieve train information';
      const metaEl = document.getElementById('resultsMeta');
      if (metaEl) metaEl.textContent = 'Please try again later.';

      const tableBody = document.getElementById('resultsTableBody');
      if (tableBody) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="10" class="text-center text-danger py-5">
              <div class="fs-1 mb-2">⚠️</div>
              <h4 class="mb-2">Unable to retrieve train information.</h4>
              <p class="small text-muted">Please try again later.</p>
            </td>
          </tr>
        `;
      }
    }
  }, 100);
}

function resetFilters() {
  const form = document.getElementById('betweenSearchForm');
  if (form) form.reset();
  
  const fromEl = document.getElementById('fromStationInput');
  if (fromEl) fromEl.value = '';
  const toEl = document.getElementById('toStationInput');
  if (toEl) toEl.value = '';
  const dateEl = document.getElementById('journeyDateInput');
  if (dateEl) dateEl.value = '';
  
  const catSelect = document.getElementById('categorySelect');
  if (catSelect) catSelect.value = '';
  
  document.querySelectorAll('.running-day-checkbox').forEach(c => {
    c.checked = true;
  });
  updateRunningDaysButtonText();
  
  ['depStart', 'depEnd', 'arrStart', 'arrEnd', 'journeyMin', 'journeyMax', 'distanceMin', 'distanceMax', 'maxStops', 'zoneInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  
  state.from = '';
  state.to = '';
  state.journeyDate = '';
  state.days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  state.category = '';
  state.selected.clear();
  
  updateSearchButtonState();
  runSearch();
}

function swapStations() {
  const fromInput = document.getElementById('fromStationInput');
  const toInput = document.getElementById('toStationInput');
  if (fromInput && toInput) {
    [fromInput.value, toInput.value] = [toInput.value, fromInput.value];
    runSearch();
  }
}

function setJourneyDate(value) {
  const el = document.getElementById('journeyDateInput');
  if (el) el.value = value;
  runSearch();
}

function updateSearchButtonState() {
  const fromVal = document.getElementById('fromStationInput')?.value.trim() || '';
  const toVal = document.getElementById('toStationInput')?.value.trim() || '';
  const btn = document.getElementById('searchBtn');
  if (btn) {
    btn.disabled = !(fromVal && toVal);
  }
}

function bindEvents() {
  const form = document.getElementById('betweenSearchForm');
  if (form) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      runSearch();
    });
  }
  
  const swapBtn = document.getElementById('swapStationsBtn');
  if (swapBtn) swapBtn.addEventListener('click', swapStations);
  
  const searchBtn = document.getElementById('searchBtn');
  if (searchBtn) searchBtn.addEventListener('click', runSearch);
  
  const resetBtn = document.getElementById('resetBtn');
  if (resetBtn) resetBtn.addEventListener('click', resetFilters);
  
  const advToggleBtn = document.getElementById('advancedToggleBtn');
  if (advToggleBtn) {
    advToggleBtn.addEventListener('click', () => {
      const adv = document.getElementById('advancedFilters');
      if (adv) adv.classList.toggle('show');
    });
  }
  
  const exportBtn = document.getElementById('exportCsvBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const headers = ['Train No', 'Train Name', 'Type', 'Departure', 'Arrival', 'Duration', 'Distance', 'Stops', 'Avg Speed', 'Running Days'];
      const rows = [headers.join(',')].concat(state.filtered.map(train => [train.trainNo, `"${train.trainName.replace(/"/g, '""')}"`, train.type, train.departure, train.arrival, train.journeyTime, train.distanceKm, train.stops.length, train.averageSpeed, `"${train.runningDays.join(' | ')}"`].join(',')));
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'mrrts-trains-between-stations.csv';
      link.click();
    });
  }
  
  const printBtn = document.getElementById('printBtn');
  if (printBtn) printBtn.addEventListener('click', () => window.print());
  
  const themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-bs-theme') || 'light';
      document.documentElement.setAttribute('data-bs-theme', current === 'light' ? 'dark' : 'light');
      themeToggle.textContent = current === 'light' ? '☀️' : '🌙';
    });
  }
  
  const dateTodayBtn = document.getElementById('dateTodayBtn');
  if (dateTodayBtn) {
    dateTodayBtn.addEventListener('click', () => setJourneyDate(new Date().toISOString().slice(0, 10)));
  }
  
  const dateTomorrowBtn = document.getElementById('dateTomorrowBtn');
  if (dateTomorrowBtn) {
    dateTomorrowBtn.addEventListener('click', () => {
      const date = new Date();
      date.setDate(date.getDate() + 1);
      setJourneyDate(date.toISOString().slice(0, 10));
    });
  }
  
  ['fromStationInput', 'toStationInput', 'journeyDateInput', 'depStart', 'depEnd', 'arrStart', 'arrEnd', 'journeyMin', 'journeyMax', 'distanceMin', 'distanceMax', 'maxStops', 'zoneInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', debounce(() => {
        updateSearchButtonState();
        runSearch();
      }, 250));
    }
  });

  const catSelect = document.getElementById('categorySelect');
  if (catSelect) {
    catSelect.addEventListener('change', () => runSearch());
  }

  document.querySelectorAll('.running-day-checkbox').forEach(c => {
    c.addEventListener('change', () => {
      updateRunningDaysButtonText();
      runSearch();
    });
  });
  
  const fromEl = document.getElementById('fromStationInput');
  if (fromEl) fromEl.addEventListener('change', () => {
    updateSearchButtonState();
    runSearch();
  });
  
  const toEl = document.getElementById('toStationInput');
  if (toEl) toEl.addEventListener('change', () => {
    updateSearchButtonState();
    runSearch();
  });
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function initTrainsBetweenPage() {
  renderOptions();
  bindEvents();
  updateRunningDaysButtonText();
  updateSearchButtonState();
  
  const fromEl = document.getElementById('fromStationInput');
  if (fromEl) new StationAutocomplete(fromEl);
  
  const toEl = document.getElementById('toStationInput');
  if (toEl) new StationAutocomplete(toEl);

  // Check URL parameters for pre-filled stations
  const params = new URLSearchParams(window.location.search);
  const fromParam = params.get('from');
  const toParam = params.get('to');
  if (fromParam && fromEl) fromEl.value = fromParam;
  if (toParam && toEl) toEl.value = toParam;

  updateSearchButtonState();
  runSearch();
}