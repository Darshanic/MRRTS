(function () {
  const { trains, stations, trainTypes, trainTypeBadge, trainTypeShort, weekdays, zones, searchSuggestions, minuteValue, durationLabel, normalize } = window.MRRTS_PORTAL;

  const state = {
    mode: 'number',
    page: 1,
    perPage: 8,
    expanded: new Set(),
    results: [],
    filtered: [],
    loading: false,
    recent: loadRecent(),
    advancedZones: [],
  };

  const els = {
    form: document.getElementById('searchForm'),
    mode: document.getElementById('searchMode'),
    number: document.getElementById('trainNumberInput'),
    name: document.getElementById('trainNameInput'),
    origin: document.getElementById('originStationInput'),
    destination: document.getElementById('destinationStationInput'),
    station: document.getElementById('stationSearchInput'),
    route: document.getElementById('routeKeywordInput'),
    zone: document.getElementById('zoneInput'),
    advZone: document.getElementById('advancedZoneInput'),
    depStart: document.getElementById('depStart'),
    depEnd: document.getElementById('depEnd'),
    arrStart: document.getElementById('arrStart'),
    arrEnd: document.getElementById('arrEnd'),
    journeyMin: document.getElementById('journeyMin'),
    journeyMax: document.getElementById('journeyMax'),
    distanceMin: document.getElementById('distanceMin'),
    distanceMax: document.getElementById('distanceMax'),
    maxStops: document.getElementById('maxStops'),
    sortBy: document.getElementById('sortBy'),
    sortDirection: document.getElementById('sortDirection'),
    resultsBody: document.getElementById('resultsTableBody'),
    resultsCount: document.getElementById('resultsCount'),
    resultsMeta: document.getElementById('resultsMeta'),
    paginationSummary: document.getElementById('paginationSummary'),
    paginationList: document.getElementById('paginationList'),
    analyticsCards: document.getElementById('analyticsCards'),
    recent: document.getElementById('recentSearchList'),
    recentMobile: document.getElementById('recentSearchListMobile'),
    popular: document.getElementById('popularSearchGrid'),
    quickFilters: document.getElementById('quickFilterList'),
    typeGrid: document.getElementById('typeCheckboxGrid'),
    dayGrid: document.getElementById('dayChipGrid'),
    zoneSuggestions: document.getElementById('zoneSuggestions'),
    trainNumberSuggestions: document.getElementById('trainNumberSuggestions'),
    trainNameSuggestions: document.getElementById('trainNameSuggestions'),
    advancedZoneChips: document.getElementById('advancedZoneChips'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    printBtn: document.getElementById('printBtn'),
    resetBtn: document.getElementById('resetFiltersBtn'),
    clearType: document.getElementById('clearTypeSelection'),
    clearDays: document.getElementById('clearDaySelection'),
    searchBtn: document.getElementById('searchTrainsBtn'),
    themeToggle: document.getElementById('themeToggle'),
  };

  const popularSearches = [
    { trainNo: '12006', label: '12006 - Induvalu - Melukote Shatabdi' },
    { trainNo: '14009', label: '14009 - Induvalu - KR Pete Rajdhani' },
    { trainNo: '11001', label: '11001 - Mandya - Mysuru Duronto' },
    { trainNo: '12660', label: '12660 - Mandya - Bengaluru Superfast' },
    { trainNo: '20114', label: '20114 - Mandya - Mysuru MEMU' },
    { trainNo: '13005', label: '13005 - Srirangapatna - Mysuru Garib Rath' },
  ];

  function loadRecent() {
    try {
      return JSON.parse(localStorage.getItem('mrrts-recent-searches') || '[]');
    } catch {
      return [];
    }
  }

  function saveRecent(items) {
    localStorage.setItem('mrrts-recent-searches', JSON.stringify(items.slice(0, 8)));
  }

  function esc(text) {
    return String(text || '').replace(/[&<>"]+/g, value => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[value] || value));
  }

  function highlight(value, query) {
    if (!query) return esc(value);
    const safe = String(value || '');
    const index = safe.toLowerCase().indexOf(query.toLowerCase());
    if (index < 0) return esc(safe);
    const before = esc(safe.slice(0, index));
    const match = esc(safe.slice(index, index + query.length));
    const after = esc(safe.slice(index + query.length));
    return `${before}<span class="match">${match}</span>${after}`;
  }

  function stationLabel(station) {
    return `${station.code} - ${station.name}`;
  }

  function normalizeStationQuery(query) {
    const raw = normalize(query);
    return stations.find(station => normalize(station.code) === raw || normalize(station.name) === raw || normalize(stationLabel(station)) === raw) || null;
  }

  function renderSuggestions() {
    els.zoneSuggestions.innerHTML = zones.map(zone => `<option value="${esc(zone)}"></option>`).join('');
    els.trainNumberSuggestions.innerHTML = trains.map(train => `<option value="${train.trainNo}"></option>`).join('');
    els.trainNameSuggestions.innerHTML = trains.map(train => `<option value="${esc(train.trainName)}"></option>`).join('');
    const stationOptions = stations.map(station => `<option value="${esc(stationLabel(station))}"></option>`).join('');
    document.querySelectorAll('#stationSuggestions').forEach(el => { el.innerHTML = stationOptions; });
  }

  function renderTypes() {
    els.typeGrid.innerHTML = trainTypes.map(type => `
      <label class="train-type-option">
        <input class="form-check-input m-0" type="checkbox" value="${esc(type)}" data-type-check>
        <span class="train-type-pill ${trainTypeBadge[type]}">${trainTypeShort[type]}</span>
      </label>
    `).join('');
  }

  function renderDays() {
    els.dayGrid.innerHTML = weekdays.map(day => `
      <button type="button" class="day-chip" data-day-chip aria-pressed="false" data-value="${day}">${day.slice(0, 3)}</button>
    `).join('');
  }

  function renderPopular() {
    const html = popularSearches.map(item => `
      <a href="train-details.html?train=${item.trainNo}" class="popular-card" data-popular-train="${item.trainNo}">
        <div class="popular-top"><span class="popular-no">${item.trainNo}</span><span class="portal-pill">Open</span></div>
        <div>${esc(item.label.replace(`${item.trainNo} - `, ''))}</div>
      </a>
    `).join('');
    els.popular.innerHTML = html;
  }

  function renderRecent() {
    const list = state.recent.length ? state.recent : [{ empty: true, label: 'No recent searches yet' }];
    const html = list.map(item => item.empty ? `<div class="portal-muted small">${item.label}</div>` : `
      <button type="button" class="recent-link text-start" data-recent='${esc(JSON.stringify(item.filters))}'>
        <div class="recent-top"><span class="recent-no">${esc(item.label)}</span><span class="portal-pill">Recent</span></div>
        <div class="portal-muted small">${esc(item.summary)}</div>
      </button>
    `).join('');
    if (els.recent) els.recent.innerHTML = html;
    if (els.recentMobile) els.recentMobile.innerHTML = html;
  }

  function renderQuickFilters() {
    els.quickFilters.innerHTML = [
      { label: 'All Rajdhani', action: () => setMultiTypes(['Rajdhani']) },
      { label: 'All Superfast', action: () => setMultiTypes(['Superfast']) },
      { label: 'Daily Services', action: () => setDays(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) },
      { label: 'South Western Zone', action: () => { els.zone.value = 'South Western Railway'; runSearch(); } },
    ].map(item => `<button type="button" class="quick-filter-card text-start" data-quick-filter="${esc(item.label)}">${esc(item.label)}</button>`).join('');
    els.quickFilters.querySelectorAll('[data-quick-filter]').forEach((btn, index) => btn.addEventListener('click', () => {
      const config = [
        () => setMultiTypes(['Rajdhani']),
        () => setMultiTypes(['Superfast']),
        () => setDays(weekdays),
        () => { els.zone.value = 'South Western Railway'; runSearch(); },
      ][index];
      config();
    }));
  }

  function setMultiTypes(types) {
    document.querySelectorAll('[data-type-check]').forEach(check => { check.checked = types.includes(check.value); });
    runSearch();
  }

  function setDays(days) {
    document.querySelectorAll('[data-day-chip]').forEach(button => {
      const active = days.includes(button.dataset.value);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    runSearch();
  }

  function renderAdvancedZoneChips() {
    els.advancedZoneChips.innerHTML = state.advancedZones.map(zone => `
      <span class="selection-chip" data-zone-chip="${esc(zone)}">${esc(zone)} <button type="button" aria-label="Remove ${esc(zone)}">×</button></span>
    `).join('');
  }

  function readTypes() {
    return Array.from(document.querySelectorAll('[data-type-check]')).filter(check => check.checked).map(check => check.value);
  }

  function readDays() {
    return Array.from(document.querySelectorAll('[data-day-chip].active')).map(button => button.dataset.value);
  }

  function readFilters() {
    return {
      mode: els.mode.value,
      number: els.number.value.trim(),
      name: els.name.value.trim(),
      origin: els.origin.value.trim(),
      destination: els.destination.value.trim(),
      station: els.station.value.trim(),
      route: els.route.value.trim(),
      zone: els.zone.value.trim(),
      types: readTypes(),
      days: readDays(),
      depStart: els.depStart.value,
      depEnd: els.depEnd.value,
      arrStart: els.arrStart.value,
      arrEnd: els.arrEnd.value,
      journeyMin: els.journeyMin.value,
      journeyMax: els.journeyMax.value,
      distanceMin: els.distanceMin.value,
      distanceMax: els.distanceMax.value,
      maxStops: els.maxStops.value,
      advancedZones: [...state.advancedZones],
      sortBy: els.sortBy.value,
      sortDirection: els.sortDirection.value,
    };
  }

  function matchesStation(train, stationValue) {
    if (!stationValue) return true;
    const station = normalizeStationQuery(stationValue);
    if (!station) return false;
    return train.routeStations.includes(normalize(station.code)) || train.routeStations.includes(normalize(station.name));
  }

  function matchesBetweenStations(train, originValue, destinationValue) {
    if (originValue && destinationValue) {
      const origin = normalizeStationQuery(originValue);
      const destination = normalizeStationQuery(destinationValue);
      if (!origin || !destination) return false;
      if (origin.code === destination.code) return false;
      const originIndex = train.stops.findIndex(stop => normalize(stop.code) === normalize(origin.code) || normalize(stop.name) === normalize(origin.name));
      const destinationIndex = train.stops.findIndex(stop => normalize(stop.code) === normalize(destination.code) || normalize(stop.name) === normalize(destination.name));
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
    const routeQuery = normalize(filters.route);
    const allowedZones = filters.advancedZones.length ? filters.advancedZones : (filters.zone ? [filters.zone] : []);

    return trains.filter(train => {
      if (filters.mode === 'number') {
        if (!numberQuery || numberQuery.length < 4 || numberQuery.length > 6) return false;
        if (!normalize(train.trainNo).includes(numberQuery)) return false;
      }

      if (filters.mode === 'name' && nameQuery && !normalize(train.trainName).includes(nameQuery)) return false;
      if (filters.mode === 'station' && !matchesStation(train, filters.station)) return false;
      if (filters.mode === 'route' && routeQuery && !normalize(`${train.route} ${train.origin} ${train.destination}`).includes(routeQuery)) return false;
      if (filters.mode === 'between' && !matchesBetweenStations(train, filters.origin, filters.destination)) return false;

      if (allowedZones.length && !allowedZones.some(zone => normalize(zone) === normalize(train.zone))) return false;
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
    const fastest = results.reduce((best, item) => (!best || (item.journeyMinutes ?? 999999) < (best.journeyMinutes ?? 999999) ? item : best), null);
    const longest = results.reduce((best, item) => (!best || item.distanceKm > best.distanceKm ? item : best), null);
    const shortest = results.reduce((best, item) => (!best || (item.journeyMinutes ?? 999999) < (best.journeyMinutes ?? 999999) ? item : best), null);
    const totalJourney = results.reduce((sum, item) => sum + (item.journeyMinutes ?? 0), 0);
    const totalDistance = results.reduce((sum, item) => sum + (item.distanceKm ?? 0), 0);
    const avgJourney = results.length ? durationLabel(Math.round(totalJourney / results.length)) : '—';
    const avgDistance = results.length ? `${Math.round(totalDistance / results.length)} km` : '—';

    const cards = [
      ['Total Trains Found', results.length],
      ['Fastest Train', fastest ? fastest.trainNo : '—'],
      ['Longest Distance', longest ? `${longest.distanceKm} km` : '—'],
      ['Shortest Journey', shortest ? shortest.journeyTime : '—'],
      ['Average Journey Time', avgJourney],
      ['Average Distance', avgDistance],
    ];

    els.analyticsCards.innerHTML = cards.map(([label, value]) => `
      <article class="analytics-card">
        <div class="analytics-value">${esc(value)}</div>
        <div class="analytics-label">${esc(label)}</div>
      </article>
    `).join('');
  }

  function updateRecent(filters, results) {
    const summary = `${filters.mode} search${filters.zone ? ` · ${filters.zone}` : ''}${filters.types.length ? ` · ${filters.types.join(', ')}` : ''}`;
    const label = filters.number || filters.name || filters.station || filters.origin || filters.route || 'Filtered search';
    const entry = { label, summary, filters };
    state.recent = [entry, ...state.recent.filter(item => JSON.stringify(item.filters) !== JSON.stringify(filters))].slice(0, 8);
    saveRecent(state.recent);
    renderRecent();
  }

  function buildRow(train, index, filters) {
    const typeClass = trainTypeBadge[train.type] || 'badge-mail';
    const rowId = `detail-${train.trainNo}-${index}`;
    const nameQuery = filters.name || filters.route || '';
    const originStation = stations.find(station => normalize(station.name) === normalize(train.origin) || normalize(station.code) === normalize(train.originCode));
    const destinationStation = stations.find(station => normalize(station.name) === normalize(train.destination) || normalize(station.code) === normalize(train.destinationCode));

    return `
      <tr class="result-row" data-train-no="${train.trainNo}">
        <td><a class="train-link" href="train-details.html?train=${train.trainNo}">${train.trainNo}</a></td>
        <td class="train-name-cell"><a class="train-link" href="train-details.html?train=${train.trainNo}">${highlight(train.trainName, nameQuery)}</a></td>
        <td><span class="train-type-pill ${typeClass}">${train.type}</span></td>
        <td>${originStation ? `${originStation.code} - ${originStation.name}` : train.origin}</td>
        <td>${destinationStation ? `${destinationStation.code} - ${destinationStation.name}` : train.destination}</td>
        <td class="text-center mono-time">${train.departure}</td>
        <td class="text-center mono-time">${train.arrival}</td>
        <td class="text-end mono-time">${train.journeyTime}</td>
        <td class="text-end">${train.distanceKm} km</td>
        <td class="text-end">${train.stops.length}</td>
        <td class="text-end">${train.averageSpeed}</td>
        <td>${train.runningDays.join(', ')}</td>
      </tr>
      <tr class="detail-row collapse-row" id="${rowId}" hidden>
        <td colspan="12" class="detail-cell">
          <div class="detail-panel">
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <div>
                <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
                  <span class="train-type-pill ${typeClass}">${train.type}</span>
                  <span class="portal-pill">${train.zone}</span>
                  <span class="portal-pill">${train.status}</span>
                </div>
                <h3 class="h5 mb-1">${train.trainName}</h3>
                <div class="portal-muted small">${train.origin} → ${train.destination}</div>
              </div>
              <button class="btn btn-outline-secondary btn-sm" type="button" data-collapse-close="${rowId}">Close</button>
            </div>

            <div class="detail-grid mb-3">
              <div class="detail-card"><span class="detail-label">Journey Time</span><span class="detail-value">${train.journeyTime}</span></div>
              <div class="detail-card"><span class="detail-label">Total Distance</span><span class="detail-value">${train.distanceKm} km</span></div>
              <div class="detail-card"><span class="detail-label">Running Days</span><span class="detail-value">${train.runningDays.join(', ')}</span></div>
              <div class="detail-card"><span class="detail-label">Average Speed</span><span class="detail-value">${train.averageSpeed}</span></div>
            </div>

            <div class="row g-3 mb-3">
              <div class="col-12 col-lg-6">
                <div class="panel-block h-100">
                  <div class="panel-title-row"><h4 class="panel-title">Route Summary</h4></div>
                  <p class="mb-2">${train.route}</p>
                  <div class="d-flex flex-wrap gap-2">${train.zoneTransitions.map(zone => `<span class="portal-pill">${zone}</span>`).join('')}</div>
                </div>
              </div>
              <div class="col-12 col-lg-6">
                <div class="panel-block h-100">
                  <div class="panel-title-row"><h4 class="panel-title">Coach & Loco</h4></div>
                  <p class="mb-2"><strong>Loco:</strong> ${train.loco}</p>
                  <p class="mb-2"><strong>Coach summary:</strong> ${train.coachSummary.join(', ')}</p>
                  <div class="d-flex flex-wrap gap-2">${train.facilities.map(item => `<span class="portal-pill">${item}</span>`).join('')}</div>
                </div>
              </div>
            </div>

            <div class="row g-3">
              <div class="col-12 col-lg-7">
                <div class="table-responsive">
                  <table class="table table-sm mini-table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>#</th><th>Station</th><th>Arr</th><th>Dep</th><th>Halt</th><th>Platform</th><th>Day</th><th>Distance</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${train.stops.map((stop, stopIndex) => `
                        <tr>
                          <td>${stopIndex + 1}</td>
                          <td><strong>${stop.code}</strong> - ${stop.name}</td>
                          <td class="mono-time">${stop.arrival}</td>
                          <td class="mono-time">${stop.departure}</td>
                          <td>${stop.departure === '-' || stop.arrival === '-' ? '—' : '2m'}</td>
                          <td>${stop.platform}</td>
                          <td>${stop.day}</td>
                          <td>${stop.distanceKm} km</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="col-12 col-lg-5">
                <div class="panel-block h-100">
                  <div class="panel-title-row"><h4 class="panel-title">Important Halts</h4></div>
                  <ul class="mb-3">
                    ${train.importantHalts.map(item => `<li>${item}</li>`).join('')}
                  </ul>
                  <div class="small portal-muted"><strong>Railway Zone Transitions:</strong> ${train.zoneTransitions.join(' → ')}</div>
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
    els.resultsCount.textContent = `${total} train${total === 1 ? '' : 's'} found`;
    els.resultsMeta.textContent = total ? 'Click a train number or name to open Train Details. Click a row to expand inline details.' : 'No matching records were found.';
    els.paginationSummary.textContent = total ? `Showing ${Math.min(start + 1, total)} to ${Math.min(start + state.perPage, total)} of ${total}` : 'No results to paginate';

    if (!total) {
      els.resultsBody.innerHTML = `
        <tr>
          <td colspan="12">
            <div class="empty-state">
              <div class="empty-illustration" aria-hidden="true">🚆</div>
              <h3 class="h4 mb-0">No trains found</h3>
              <p class="portal-muted mb-0">Try widening the zone, changing the day filter, or removing the time and distance limits.</p>
              <div class="d-flex flex-wrap justify-content-center gap-2">
                <button type="button" class="btn btn-primary" id="emptyResetBtn">Clear filters</button>
                <a href="index.html" class="btn btn-outline-secondary">Home</a>
              </div>
              <div class="d-flex flex-wrap justify-content-center gap-2 mt-2">${popularSearches.slice(0, 3).map(item => `<button type="button" class="btn btn-outline-secondary btn-sm" data-popular-search="${item.trainNo}">${item.trainNo}</button>`).join('')}</div>
            </div>
          </td>
        </tr>
      `;
      document.getElementById('emptyResetBtn')?.addEventListener('click', resetFilters);
      els.resultsBody.querySelectorAll('[data-popular-search]').forEach(button => button.addEventListener('click', () => runPopular(button.dataset.popularSearch)));
      renderPagination(1, 1);
      return;
    }

    els.resultsBody.innerHTML = pageItems.map((train, index) => buildRow(train, start + index, state.filters || {})).join('');
    wireExpanders();
    renderPagination(state.page, pages);
  }

  function renderPagination(page, totalPages) {
    if (totalPages <= 1) {
      els.paginationList.innerHTML = '';
      return;
    }
    const pages = [];
    const push = (label, target, disabled = false, active = false) => pages.push(`<li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}"><button class="page-link" type="button" data-page="${target}" ${disabled ? 'disabled' : ''}>${label}</button></li>`);
    push('«', Math.max(1, page - 1), page === 1);
    for (let i = 1; i <= totalPages; i += 1) push(String(i), i, false, i === page);
    push('»', Math.min(totalPages, page + 1), page === totalPages);
    els.paginationList.innerHTML = pages.join('');
    els.paginationList.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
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
    [els.exportCsvBtn, els.printBtn].forEach(el => {
      if (!el) return;
      el.disabled = disabled;
      el.classList.toggle('disabled', disabled);
    });
  }

  function showLoading() {
    els.resultsBody.innerHTML = `
      ${Array.from({ length: 5 }).map(() => `
        <tr class="skeleton-row">
          <td colspan="12">&nbsp;</td>
        </tr>
      `).join('')}
    `;
  }

  async function runSearch(pushHistory = true) {
    state.mode = els.mode.value;
    const filters = readFilters();
    state.filters = filters;

    if (filters.mode === 'between' && filters.origin && filters.destination && normalize(filters.origin) === normalize(filters.destination)) {
      els.resultsCount.textContent = 'Origin and destination must differ';
      els.resultsMeta.textContent = 'Choose two different stations before searching.';
      return;
    }

    if (filters.mode === 'number' && filters.number && (!/^[0-9]{4,6}$/.test(filters.number))) {
      els.resultsCount.textContent = 'Enter a 4 to 6 digit train number';
      els.resultsMeta.textContent = 'Train numbers accept only numeric values.';
      return;
    }

    state.loading = true;
    disableControls(true);
    showLoading();

    await new Promise(resolve => setTimeout(resolve, 180));

    let matches = filterTrains(filters);
    matches = sortResults(matches, filters.sortBy, filters.sortDirection);
    state.results = matches;
    state.filtered = matches;
    state.page = 1;
    state.loading = false;
    disableControls(false);
    renderResults(matches);
    if (pushHistory) updateRecent(filters, matches);
  }

  function resetFilters() {
    els.form.reset();
    els.mode.value = 'number';
    state.mode = 'number';
    state.advancedZones = [];
    document.querySelectorAll('[data-type-check]').forEach(check => { check.checked = false; });
    document.querySelectorAll('[data-day-chip]').forEach(button => { button.classList.remove('active'); button.setAttribute('aria-pressed', 'false'); });
    renderAdvancedZoneChips();
    switchMode();
    runSearch(false);
  }

  function switchMode() {
    els.form.dataset.mode = els.mode.value;
  }

  function handleRecentClick(filters) {
    els.mode.value = filters.mode || 'number';
    els.number.value = filters.number || '';
    els.name.value = filters.name || '';
    els.origin.value = filters.origin || '';
    els.destination.value = filters.destination || '';
    els.station.value = filters.station || '';
    els.route.value = filters.route || '';
    els.zone.value = filters.zone || '';
    els.depStart.value = filters.depStart || '';
    els.depEnd.value = filters.depEnd || '';
    els.arrStart.value = filters.arrStart || '';
    els.arrEnd.value = filters.arrEnd || '';
    els.journeyMin.value = filters.journeyMin || '';
    els.journeyMax.value = filters.journeyMax || '';
    els.distanceMin.value = filters.distanceMin || '';
    els.distanceMax.value = filters.distanceMax || '';
    els.maxStops.value = filters.maxStops || '';
    els.sortBy.value = filters.sortBy || 'trainNo';
    els.sortDirection.value = filters.sortDirection || 'asc';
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

  function runPopular(trainNo) {
    els.mode.value = 'number';
    els.number.value = trainNo;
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
    els.form.addEventListener('submit', event => { event.preventDefault(); runSearch(); });
    [els.number, els.name, els.origin, els.destination, els.station, els.route, els.zone, els.depStart, els.depEnd, els.arrStart, els.arrEnd, els.journeyMin, els.journeyMax, els.distanceMin, els.distanceMax, els.maxStops].forEach(input => {
      input?.addEventListener('input', debounce(() => runSearch(), 250));
    });
    els.mode.addEventListener('change', () => { switchMode(); runSearch(false); });
    els.sortBy.addEventListener('change', () => runSearch());
    els.sortDirection.addEventListener('change', () => runSearch());
    els.exportCsvBtn.addEventListener('click', exportCsv);
    els.printBtn.addEventListener('click', () => window.print());
    els.resetBtn.addEventListener('click', resetFilters);
    els.clearType.addEventListener('click', () => { document.querySelectorAll('[data-type-check]').forEach(check => { check.checked = false; }); runSearch(); });
    els.clearDays.addEventListener('click', () => { document.querySelectorAll('[data-day-chip]').forEach(button => { button.classList.remove('active'); button.setAttribute('aria-pressed', 'false'); }); runSearch(); });
    els.themeToggle?.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-bs-theme') || 'light';
      document.documentElement.setAttribute('data-bs-theme', current === 'light' ? 'dark' : 'light');
      els.themeToggle.textContent = current === 'light' ? '☀️' : '🌙';
    });
    els.typeGrid.addEventListener('change', () => runSearch());
    els.dayGrid.addEventListener('click', event => {
      const button = event.target.closest('[data-day-chip]');
      if (!button) return;
      button.classList.toggle('active');
      button.setAttribute('aria-pressed', String(button.classList.contains('active')));
      runSearch();
    });
    els.advancedZoneInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const value = els.advancedZoneInput.value.trim();
        if (value && !state.advancedZones.includes(value)) {
          state.advancedZones.push(value);
          renderAdvancedZoneChips();
          els.advancedZoneInput.value = '';
          runSearch();
        }
      }
    });
    els.advancedZoneChips.addEventListener('click', event => {
      const chip = event.target.closest('[data-zone-chip]');
      if (!chip) return;
      state.advancedZones = state.advancedZones.filter(zone => zone !== chip.dataset.zoneChip);
      renderAdvancedZoneChips();
      runSearch();
    });
    [els.recent, els.recentMobile].forEach(container => {
      container?.addEventListener('click', event => {
        const button = event.target.closest('[data-recent]');
        if (!button) return;
        handleRecentClick(JSON.parse(button.dataset.recent));
      });
    });
    els.popular.addEventListener('click', event => {
      const card = event.target.closest('[data-popular-train]');
      if (!card) return;
      runPopular(card.dataset.popularTrain);
    });
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function init() {
    renderSuggestions();
    renderTypes();
    renderDays();
    renderPopular();
    renderRecent();
    renderQuickFilters();
    renderAdvancedZoneChips();
    bindEvents();
    switchMode();
    runSearch(false);
  }

  init();
}());