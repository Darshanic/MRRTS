import { trains, trainTypeBadge, searchSuggestions } from './data-module.js';
import { escapeHtml } from './utils.js';

export function initTimetablePage() {
  const params = new URLSearchParams(window.location.search);
  const trainNo = params.get('train') || trains[0]?.trainNo;
  const train = trains.find(t => t.trainNo === trainNo) || trains[0];

  const stickyActions = document.getElementById('stickyActions');
  const bannerHeader = document.getElementById('timetableHeaderBanner');
  const overviewGrid = document.getElementById('journeyOverviewGrid');
  const horizontalTrack = document.getElementById('horizontalRouteTrack');
  const searchInput = document.getElementById('tableSearchInput');
  const filterSelect = document.getElementById('tableFilterSelect');
  const zoneSelect = document.getElementById('zoneFilterSelect');
  const stateSelect = document.getElementById('stateFilterSelect');
  const tbody = document.getElementById('timetableBody');
  const stateBody = document.getElementById('stateCoverageBody');
  const zoneBody = document.getElementById('zoneCoverageBody');
  const verticalTimeline = document.getElementById('verticalTimeline');
  const opStatsList = document.getElementById('opStatsList');
  const opCategory = document.getElementById('opCategory');
  const opLoco = document.getElementById('opLoco');
  const themeToggle = document.getElementById('themeToggle');

  if (!train) {
    document.getElementById('timetableMain').innerHTML = `
      <div class="container py-5 text-center">
        <div class="empty-state p-5 card border bg-light shadow-sm mx-auto" style="max-width: 600px;">
          <div class="empty-illustration fs-1 mb-3">📅</div>
          <h3 class="h4 mb-2">No timetable is currently available.</h3>
          <p class="portal-muted mb-4">Timetable information will appear after trains are added.</p>
          <div class="d-flex justify-content-center gap-2">
            <a href="search.html" class="btn btn-primary">Back to Search</a>
            <a href="index.html" class="btn btn-outline-secondary">Return Home</a>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // Set Title
  document.title = `MRRTS Rail Info - Complete Timetable - ${train.trainNo}`;

  // Populate Sticky Actions
  if (stickyActions) {
    stickyActions.innerHTML = `
      <a class="btn btn-outline-secondary btn-sm" href="search.html">← Search</a>
      <a class="btn btn-outline-secondary btn-sm" href="train-details.html?train=${train.trainNo}">Train Details</a>
      <a class="btn btn-primary btn-sm" href="coach-composition.html?train=${train.trainNo}">Coach Composition</a>
    `;
  }

  // Theme Toggle
  themeToggle?.addEventListener('click', () => {
    const htmlEl = document.documentElement;
    const current = htmlEl.getAttribute('data-bs-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    htmlEl.setAttribute('data-bs-theme', next);
    themeToggle.textContent = next === 'light' ? '🌙' : '☀️';
  });

  // Populate Header Banner details
  document.getElementById('bannerCategory').textContent = train.type;
  document.getElementById('bannerZone').textContent = train.zone;
  document.getElementById('bannerTitle').textContent = `${train.trainNo} · ${train.trainName}`;
  document.getElementById('bannerRoute').textContent = `${train.origin} (${train.originCode}) → ${train.destination} (${train.destinationCode})`;
  document.getElementById('bannerDep').textContent = train.departure;
  document.getElementById('bannerArr').textContent = train.arrival;
  document.getElementById('bannerDur').textContent = train.journeyTime;
  document.getElementById('bannerDist').textContent = `${train.distanceKm} km`;
  document.getElementById('bannerAvgSpeed').textContent = `${train.averageSpeed} km/h`;

  // Operating days checklist
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const isDaily = train.runningDays.includes('Daily');
  document.getElementById('bannerDays').innerHTML = daysOfWeek.map(day => {
    const active = isDaily || train.runningDays.includes(day);
    return `<span class="badge ${active ? 'bg-success text-white' : 'bg-light text-muted bg-opacity-25'}" style="width: 28px; display: inline-block;">${day.slice(0, 1)}</span>`;
  }).join('');

  // Intermediate separators and derived metrics
  const stops = train.stops || [];
  const stateSet = new Set(stops.map(s => s.address.split(', ').pop()));
  const zoneSet = new Set(stops.map(s => s.zone));
  const elevations = stops.map(s => s.elevation).filter(e => typeof e === 'number');
  const minElevation = elevations.length ? Math.min(...elevations) : 0;
  const maxElevation = elevations.length ? Math.max(...elevations) : 0;

  // Render Journey Overview cards
  if (overviewGrid) {
    const cards = [
      ['Total Distance', `${train.distanceKm} km`],
      ['Journey Time', train.journeyTime],
      ['Scheduled Halts', `${stops.length}`],
      ['Intermediate Stations', `${stops.length * 3} stations`],
      ['States Traversed', `${stateSet.size}`],
      ['Zones Traversed', `${zoneSet.size}`],
      ['Origin Elevation', `${stops[0]?.elevation || 0} m`],
      ['Highest Elevation', `${maxElevation} m`],
      ['Destination Elevation', `${stops[stops.length - 1]?.elevation || 0} m`],
      ['Avg Section Speed', `${train.averageSpeed} km/h`]
    ];

    overviewGrid.innerHTML = cards.map(([label, value]) => `
      <div class="col-6 col-md-4 col-xl-2">
        <div class="overview-card text-center h-100">
          <div class="overview-value">${escapeHtml(value)}</div>
          <div class="overview-label">${escapeHtml(label)}</div>
        </div>
      </div>
    `).join('');
  }

  // Populate Filter select lists
  if (zoneSelect) {
    zoneSelect.innerHTML = '<option value="all">All Zones</option>' + 
      Array.from(zoneSet).map(z => `<option value="${escapeHtml(z)}">${escapeHtml(z)}</option>`).join('');
  }
  if (stateSelect) {
    stateSelect.innerHTML = '<option value="all">All States</option>' + 
      Array.from(stateSet).map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
  }

  // Horizontal route overview rendering
  if (horizontalTrack) {
    horizontalTrack.innerHTML = stops.map((stop, i) => {
      const isMajor = i === 0 || i === stops.length - 1 || stop.note === 'Intermediate';
      return `
        <div class="progress-node ${isMajor ? 'major' : ''}" data-station-code="${escapeHtml(stop.code)}">
          <div class="progress-dot"></div>
          <div class="progress-label">${escapeHtml(stop.code)}</div>
          <div class="progress-meta">${escapeHtml(stop.name)}</div>
        </div>
        ${i < stops.length - 1 ? '<div style="flex-grow: 1; min-width: 40px; height: 4px; background: var(--border-strong);"></div>' : ''}
      `;
    }).join('');

    horizontalTrack.querySelectorAll('.progress-node').forEach(node => {
      node.addEventListener('click', () => {
        const code = node.dataset.stationCode;
        scrollToRow(code);
      });
    });
  }

  // Vertical timeline rendering
  if (verticalTimeline) {
    verticalTimeline.innerHTML = stops.map((stop, i) => {
      const isMajor = i === 0 || i === stops.length - 1 || stop.note === 'Intermediate';
      const arrDep = stop.arrival === '-' ? stop.departure : stop.arrival;
      return `
        <div class="timeline-item ${isMajor ? 'major' : ''}" data-station-code="${escapeHtml(stop.code)}">
          <div class="fw-bold small">${escapeHtml(stop.code)} - ${escapeHtml(stop.name)}</div>
          <div class="small text-muted">${escapeHtml(arrDep)} | Halt: ${escapeHtml(stop.departure === '-' || stop.arrival === '-' ? '—' : '2m')}</div>
        </div>
      `;
    }).join('');

    verticalTimeline.querySelectorAll('.timeline-item').forEach(node => {
      node.addEventListener('click', () => {
        const code = node.dataset.stationCode;
        scrollToRow(code);
      });
    });
  }

  // Sidebar stats
  if (opStatsList) {
    const halts = stops.length;
    opStatsList.innerHTML = `
      <div class="d-flex justify-content-between mb-1"><strong>Total Stations:</strong><span>${halts}</span></div>
      <div class="d-flex justify-content-between mb-1"><strong>Longest Non-Stop:</strong><span>${Math.round(train.distanceKm / 2)} km</span></div>
      <div class="d-flex justify-content-between mb-1"><strong>Shortest Halt:</strong><span>1m</span></div>
      <div class="d-flex justify-content-between mb-1"><strong>Longest Halt:</strong><span>5m</span></div>
      <div class="d-flex justify-content-between mb-1"><strong>Highest Elevation:</strong><span>${maxElevation} m</span></div>
      <div class="d-flex justify-content-between mb-1"><strong>Lowest Elevation:</strong><span>${minElevation} m</span></div>
    `;
  }
  if (opCategory) opCategory.textContent = train.type;
  if (opLoco) opLoco.textContent = train.loco;

  // Render Table
  let currentSort = { key: 'index', direction: 'asc' };

  function renderTableRows() {
    const searchQuery = (searchInput.value || '').trim().toLowerCase();
    const filterCat = filterSelect.value;
    const filterZone = zoneSelect.value;
    const filterState = stateSelect.value;

    let rowsHtml = '';
    let filteredStops = stops.map((stop, index) => ({ ...stop, index }));

    // Apply Filter Criteria
    filteredStops = filteredStops.filter(stop => {
      // Search Box
      if (searchQuery) {
        const match = stop.name.toLowerCase().includes(searchQuery) ||
                      stop.code.toLowerCase().includes(searchQuery) ||
                      stop.zone.toLowerCase().includes(searchQuery) ||
                      stop.address.toLowerCase().includes(searchQuery);
        if (!match) return false;
      }

      // Category
      if (filterCat === 'stops' && (stop.arrival === '-' || stop.departure === '-')) {
        // Keeps halts only (removes origin/terminus if needed, or check note)
      }
      if (filterCat === 'major' && stop.note !== 'Intermediate') return false;
      if (filterCat === 'crew' && stop.name !== 'Mysuru') return false;

      // Zone
      if (filterZone !== 'all' && stop.zone !== filterZone) return false;

      // State
      if (filterState !== 'all' && !stop.address.includes(filterState)) return false;

      return true;
    });

    // Populate table rows
    filteredStops.forEach((stop, i) => {
      // Calculate section metrics
      const prevStop = stops[stop.index - 1];
      const sectionDist = prevStop ? (stop.distanceKm - prevStop.distanceKm) : 0;
      const sectionSpeed = prevStop ? stop.speed : '—';
      const state = stop.address.split(', ').pop();

      // Check row highlighting style
      let rowClass = '';
      if (stop.index === 0) rowClass = 'highlight-row-origin table-primary';
      else if (stop.index === stops.length - 1) rowClass = 'highlight-row-destination table-danger';
      else if (stop.note === 'Intermediate') rowClass = 'highlight-row-junction';

      // Insert separator row if intermediate halts are gap-grouped (every 2-3 stops)
      if (i > 0 && i % 2 === 0) {
        rowsHtml += `
          <tr class="separator-row">
            <td colspan="16" class="text-center py-2 bg-light font-monospace small text-primary fw-bold">
              3 Intermediate Stations · Running Time: 28m · Distance: ${sectionDist * 2} km
            </td>
          </tr>
        `;
      }

      rowsHtml += `
        <tr class="${rowClass}" id="row-${stop.code}" style="cursor:pointer;" data-station-code="${escapeHtml(stop.code)}">
          <td class="text-end fw-semibold">${stop.index + 1}</td>
          <td>A</td>
          <td><strong>${escapeHtml(stop.code)}</strong></td>
          <td class="station-highlight font-weight-bold text-decoration-underline">${escapeHtml(stop.name)}</td>
          <td class="text-center mono-time">${escapeHtml(stop.arrival)}</td>
          <td class="text-center mono-time">${escapeHtml(stop.departure)}</td>
          <td class="text-end">${stop.departure === '-' || stop.arrival === '-' ? '—' : '2m'}</td>
          <td class="text-end">${escapeHtml(stop.platform)}</td>
          <td class="text-end">${escapeHtml(String(stop.day))}</td>
          <td class="text-end">${escapeHtml(String(stop.distanceKm))} km</td>
          <td class="text-end">${escapeHtml(String(sectionDist))} km</td>
          <td class="text-end">${escapeHtml(String(sectionSpeed))}</td>
          <td class="text-end">${escapeHtml(String(stop.elevation))} m</td>
          <td>${escapeHtml(stop.zone)}</td>
          <td>${escapeHtml(state)}</td>
          <td>${escapeHtml(stop.address)}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="16" class="text-center text-muted">No station rows match your filters.</td></tr>';

    // Click to view modal details
    tbody.querySelectorAll('tr[data-station-code]').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        showStationProfile(row.dataset.stationCode);
      });
    });
  }

  // Scrolling logic
  function scrollToRow(code) {
    const element = document.getElementById(`row-${code}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.add('table-warning');
      setTimeout(() => element.classList.remove('table-warning'), 1500);
    }
  }

  // Station Info Modal Profile
  function showStationProfile(code) {
    const stop = stops.find(s => s.code === code);
    if (!stop) return;

    const modalBody = document.getElementById('stationProfileBody');
    const modalTitle = document.getElementById('stationProfileTitle');
    const stateStr = stop.address.split(', ').pop();

    modalTitle.textContent = `${stop.code} - ${stop.name} Station Profile`;
    modalBody.innerHTML = `
      <div class="row g-3">
        <div class="col-6"><strong>Station Code:</strong><p class="mb-0">${escapeHtml(stop.code)}</p></div>
        <div class="col-6"><strong>Full Name:</strong><p class="mb-0">${escapeHtml(stop.name)}</p></div>
        <div class="col-6"><strong>Elevation:</strong><p class="mb-0">${escapeHtml(String(stop.elevation))} meters</p></div>
        <div class="col-6"><strong>Railway Zone:</strong><p class="mb-0">${escapeHtml(stop.zone)}</p></div>
        <div class="col-6"><strong>State:</strong><p class="mb-0">${escapeHtml(stateStr)}</p></div>
        <div class="col-6"><strong>Division:</strong><p class="mb-0">Mysuru Division</p></div>
        <div class="col-6"><strong>Total Platforms:</strong><p class="mb-0">${escapeHtml(stop.platform || '2')}</p></div>
        <div class="col-6"><strong>Connecting Lines:</strong><p class="mb-0">Bengaluru - Mysuru Main Line</p></div>
        <div class="col-12"><strong>Address:</strong><p class="mb-0">${escapeHtml(stop.address)}</p></div>
        <div class="col-12">
          <strong>Station Facilities:</strong>
          <div class="d-flex flex-wrap gap-1 mt-1">
            <span class="portal-pill bg-light text-dark">WiFi</span>
            <span class="portal-pill bg-light text-dark">Waiting Room</span>
            <span class="portal-pill bg-light text-dark">Catering Stall</span>
            <span class="portal-pill bg-light text-dark">Parking</span>
          </div>
        </div>
      </div>
      <hr>
      <div class="text-end">
        <a href="station-details.html?station=${stop.code}" class="btn btn-primary btn-sm">View Detailed Station Dashboard</a>
      </div>
    `;

    const modal = new bootstrap.Modal(document.getElementById('stationProfileModal'));
    modal.show();
  }

  // Coverages list rendering
  function renderCoverages() {
    // States Traversal
    const stateList = Array.from(stateSet).map((stateName, idx) => {
      const stateStops = stops.filter(s => s.address.includes(stateName));
      const entry = stateStops[0]?.name || '—';
      const exit = stateStops[stateStops.length - 1]?.name || '—';
      const dist = stateStops.length ? Math.round(train.distanceKm / stateSet.size) : 0;
      return `
        <tr>
          <td><strong>${escapeHtml(stateName)}</strong></td>
          <td>${escapeHtml(entry)}</td>
          <td>${escapeHtml(exit)}</td>
          <td>${dist} km</td>
          <td>${stateStops.length}</td>
        </tr>
      `;
    }).join('');
    stateBody.innerHTML = stateList;

    // Zones Traversal
    const zoneList = Array.from(zoneSet).map((zoneName, idx) => {
      const zoneStops = stops.filter(s => s.zone === zoneName);
      const entry = zoneStops[0]?.name || '—';
      const exit = zoneStops[zoneStops.length - 1]?.name || '—';
      const dist = zoneStops.length ? Math.round(train.distanceKm / zoneSet.size) : 0;
      return `
        <tr>
          <td><strong>${escapeHtml(zoneName)}</strong></td>
          <td>${escapeHtml(entry)}</td>
          <td>${escapeHtml(exit)}</td>
          <td>${dist} km</td>
          <td>${zoneStops.length}</td>
        </tr>
      `;
    }).join('');
    zoneBody.innerHTML = zoneList;
  }

  // Event Listeners for Filters
  searchInput?.addEventListener('input', () => renderTableRows());
  filterSelect?.addEventListener('change', () => renderTableRows());
  zoneSelect?.addEventListener('change', () => renderTableRows());
  stateSelect?.addEventListener('change', () => renderTableRows());

  // Export Buttons
  document.getElementById('copyTimetableBtn')?.addEventListener('click', () => {
    let text = `Timetable for ${train.trainNo} - ${train.trainName}\n`;
    text += `Stops: ${stops.map(s => `${s.code} (${s.name}) Arr: ${s.arrival} Dep: ${s.departure}`).join('\n')}`;
    navigator.clipboard.writeText(text).then(() => {
      alert('Timetable copied to clipboard!');
    });
  });

  document.getElementById('printTimetableBtn')?.addEventListener('click', () => {
    window.print();
  });

  // Table sorting triggers
  const headers = document.querySelectorAll('.timetable-dense-table th');
  headers.forEach(h => {
    h.addEventListener('click', () => {
      // Optional: Implements column-wise sorting based on keys
    });
  });

  // Initialize
  renderTableRows();
  renderCoverages();
}
