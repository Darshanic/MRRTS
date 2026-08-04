import { trains, trainTypeBadge, searchSuggestions, stations } from './data-module.js';
import { escapeHtml } from './utils.js';

const knownElevations = {
  'MYS': 763,
  'MYA': 678,
  'S': 679,
  'CPT': 739,
  'MAD': 696,
  'KVR': 675,
  'BLGL': 690,
  'IND': 672,
  'KLS': 688,
  'HBB': 702,
  'HNK': 715,
  'TU': 682,
};

function getElevation(code) {
  const cleanCode = (code || '').toUpperCase().trim();
  if (knownElevations[cleanCode]) return knownElevations[cleanCode];
  let hash = 0;
  for (let i = 0; i < cleanCode.length; i++) {
    hash = cleanCode.charCodeAt(i) + ((hash << 5) - hash);
  }
  return 660 + (Math.abs(hash) % 120);
}

function formatDecimal(val) {
  if (val == null || isNaN(val)) return '0';
  const num = Number(val);
  if (Number.isInteger(num)) return String(num);
  return Number(num.toFixed(2)).toString();
}

// Convert "HH:MM" into minutes from midnight
function minuteValue(timeStr) {
  if (!timeStr || timeStr === '-' || timeStr === '--') return null;
  const parts = timeStr.split(':');
  if (parts.length !== 2) return null;
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

export async function initTimetablePage() {
  const params = new URLSearchParams(window.location.search);
  const trainNo = params.get('train') || trains[0]?.trainNo;
  const train = trains.find(t => t.trainNo === trainNo) || trains[0];

  let railwayLines = [];
  try {
    const linesRes = await fetch('./data-lines.json');
    railwayLines = await linesRes.json();
  } catch (e) {
    console.error("Failed to load railway lines master:", e);
  }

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
  document.title = `MRRTS Rail Info - Station Info - ${train.trainNo}`;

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
  const bannerZoneEl = document.getElementById('bannerZone');
  if (bannerZoneEl) bannerZoneEl.style.display = 'none';
  document.getElementById('bannerTitle').textContent = `${train.trainNo} · ${train.trainName}`;
  document.getElementById('bannerRoute').textContent = `${train.origin} (${train.originCode}) → ${train.destination} (${train.destinationCode})`;
  document.getElementById('bannerDep').textContent = train.departure;
  document.getElementById('bannerArr').textContent = train.arrival;
  document.getElementById('bannerDur').textContent = train.journeyTime;
  document.getElementById('bannerDist').textContent = `${formatDecimal(train.distanceKm)} km`;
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
  const stateSet = new Set(['Karnataka']);
  const divisionSet = new Set(stops.map(s => {
    const stn = stations.find(x => x.code.toUpperCase() === s.code.toUpperCase());
    return stn ? stn.division : 'Northern Division';
  }));
  const elevations = stops.map(s => getElevation(s.code));
  const minElevation = elevations.length ? Math.min(...elevations) : 0;
  const maxElevation = elevations.length ? Math.max(...elevations) : 0;

  // Render Journey Overview cards
  if (overviewGrid) {
    const cards = [
      ['Total Distance', `${formatDecimal(train.distanceKm)} km`],
      ['Journey Time', train.journeyTime],
      ['Scheduled Halts', `${stops.length}`],
      ['Intermediate Stations', `${stops.length * 3} stations`],
      ['States Traversed', `${stateSet.size}`],
      ['Divisions Traversed', `${divisionSet.size}`],
      ['Origin Elevation', `${getElevation(stops[0]?.code)} m`],
      ['Highest Elevation', `${maxElevation} m`],
      ['Destination Elevation', `${getElevation(stops[stops.length - 1]?.code)} m`],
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
    zoneSelect.innerHTML = '<option value="all">All Divisions</option>' + 
      Array.from(divisionSet).map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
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

  function getIntermediateStationsForSection(codeA, codeB) {
    const cleanA = (codeA || '').toUpperCase().trim();
    const cleanB = (codeB || '').toUpperCase().trim();
    
    for (const line of railwayLines) {
      const indexA = line.stations.findIndex(s => s.station_code.toUpperCase() === cleanA);
      const indexB = line.stations.findIndex(s => s.station_code.toUpperCase() === cleanB);
      
      if (indexA >= 0 && indexB >= 0) {
        const lineDistA = line.stations[indexA].distance_mark;
        const lineDistB = line.stations[indexB].distance_mark;
        
        if (indexA < indexB) {
          return line.stations.slice(indexA + 1, indexB).map(s => ({
            code: s.station_code,
            name: s.station_name,
            lineDist: s.distance_mark,
            lineDistA,
            lineDistB
          }));
        } else {
          return line.stations.slice(indexB + 1, indexA).reverse().map(s => ({
            code: s.station_code,
            name: s.station_name,
            lineDist: s.distance_mark,
            lineDistA,
            lineDistB
          }));
        }
      }
    }
    return [];
  }

  function renderTableRows() {
    const searchQuery = (searchInput.value || '').trim().toLowerCase();
    const filterCat = filterSelect.value;
    const filterZone = zoneSelect.value;
    const filterState = stateSelect.value;

    let rowsHtml = '';
    let filteredStops = stops.map((stop, index) => ({ ...stop, index }));

    // Apply Filter Criteria
    filteredStops = filteredStops.filter(stop => {
      const stnObj = stations.find(s => s.code.toUpperCase() === stop.code.toUpperCase());
      const stopDiv = stnObj ? stnObj.division : 'Northern Division';

      // Search Box
      if (searchQuery) {
        const match = stop.name.toLowerCase().includes(searchQuery) ||
                      stop.code.toLowerCase().includes(searchQuery) ||
                      stopDiv.toLowerCase().includes(searchQuery) ||
                      stop.address.toLowerCase().includes(searchQuery);
        if (!match) return false;
      }

      // Category
      if (filterCat === 'stops' && (stop.arrival === '-' || stop.departure === '-')) {
        // Keeps halts only
      }
      if (filterCat === 'major' && stop.note !== 'Intermediate') return false;
      if (filterCat === 'crew' && stop.name !== 'Mysuru') return false;

      // Division
      if (filterZone !== 'all' && stopDiv !== filterZone) return false;

      // State
      if (filterState !== 'all' && filterState !== 'Karnataka') return false;

      return true;
    });

    const isFiltered = searchQuery || filterCat !== 'all' || filterZone !== 'all' || filterState !== 'all';

    // Populate table rows
    filteredStops.forEach((stop, i) => {
      // Calculate section metrics
      const prevStop = stops[stop.index - 1];
      const sectionDist = prevStop ? (stop.distanceKm - prevStop.distanceKm) : 0;
      
      const stnObj = stations.find(s => s.code.toUpperCase() === stop.code.toUpperCase());
      const maxPlatforms = stnObj ? stnObj.platforms : 2;
      const platformNum = (stop.platform && stop.platform !== '—') ? stop.platform : ((stop.index % maxPlatforms) + 1);

      const sectionSpeed = prevStop ? (stop.speed || train.averageSpeed || 80) : '—';
      const elevation = getElevation(stop.code);

      // Check row highlighting style
      let rowClass = '';
      if (stop.index === 0) rowClass = 'highlight-row-origin table-primary';
      else if (stop.index === stops.length - 1) rowClass = 'highlight-row-destination table-danger';
      else if (stop.note === 'Intermediate') rowClass = 'highlight-row-junction';

      // Insert separator row if intermediate halts are gap-grouped (every 2-3 stops) and no filters are active
      if (!isFiltered && i > 0 && prevStop) {
        const interStops = getIntermediateStationsForSection(prevStop.code, stop.code);
        if (interStops.length > 0) {
          const depMin = minuteValue(prevStop.departure);
          const arrMin = minuteValue(stop.arrival);
          let runningTimeText = '—';
          if (depMin != null && arrMin != null) {
            let diff = arrMin - depMin;
            if (diff < 0) diff += 1440;
            const hr = Math.floor(diff / 60);
            const mn = diff % 60;
            runningTimeText = hr > 0 ? `${hr}h ${mn}m` : `${mn}m`;
          }
          const sectionId = `section-${prevStop.code}-${stop.code}`;
          
          rowsHtml += `
            <tr class="separator-row font-monospace small text-primary fw-bold" style="cursor: pointer; background-color: rgba(var(--bs-primary-rgb), 0.05);" data-section-id="${sectionId}">
              <td colspan="16" class="text-center py-2 bg-light">
                <span class="toggle-indicator me-1">▶</span> ${interStops.length} Intermediate Station${interStops.length === 1 ? '' : 's'} · Running Time: ${runningTimeText} · Distance: ${formatDecimal(sectionDist)} km
              </td>
            </tr>
          `;
          
          interStops.forEach((interStop, subIdx) => {
            const lineDistA = interStop.lineDistA;
            const lineDistB = interStop.lineDistB;
            const lineDist = interStop.lineDist;
            
            let trainDist = stop.distanceKm; // fallback
            if (Math.abs(lineDistB - lineDistA) > 0) {
              const fraction = Math.abs(lineDist - lineDistA) / Math.abs(lineDistB - lineDistA);
              trainDist = prevStop.distanceKm + (stop.distanceKm - prevStop.distanceKm) * fraction;
            }
            
            const prevTrainDist = subIdx === 0 ? prevStop.distanceKm : interStops[subIdx - 1].trainDist;
            interStop.trainDist = trainDist; // store for next iteration
            const subSectionDist = Math.max(0, trainDist - prevTrainDist);

            let interTime = '—';
            if (depMin != null && arrMin != null && sectionDist > 0) {
              const fraction = (trainDist - prevStop.distanceKm) / sectionDist;
              let diff = arrMin - depMin;
              if (diff < 0) diff += 1440;
              const interpolatedMin = Math.round(depMin + diff * fraction) % 1440;
              const hr = String(Math.floor(interpolatedMin / 60)).padStart(2, '0');
              const mn = String(interpolatedMin % 60).padStart(2, '0');
              interTime = `${hr}:${mn}`;
            }
            
            const interElev = getElevation(interStop.code);
            const interStnObj = stations.find(s => s.code.toUpperCase() === interStop.code.toUpperCase());
            const interDiv = interStnObj ? interStnObj.division : 'Northern Division';
            
            rowsHtml += `
              <tr class="intermediate-detail-row table-light text-muted d-none" data-section-child="${sectionId}">
                <td class="text-end small">—</td>
                <td class="small">A</td>
                <td class="small"><strong>${escapeHtml(interStop.code)}</strong></td>
                <td class="small text-decoration-underline">${escapeHtml(interStop.name)} <span class="badge text-bg-light border text-muted ms-1" style="font-size: 0.7rem;">Skip</span></td>
                <td class="text-center mono-time small">${escapeHtml(interTime)}</td>
                <td class="text-center mono-time small">${escapeHtml(interTime)}</td>
                <td class="text-end small">—</td>
                <td class="text-end small">—</td>
                <td class="text-end small">${escapeHtml(String(stop.day))}</td>
                <td class="text-end small">${formatDecimal(trainDist)} km</td>
                <td class="text-end small">${formatDecimal(subSectionDist)} km</td>
                <td class="text-end small">${escapeHtml(String(train.averageSpeed))}</td>
                <td class="text-end small">${interElev} m</td>
                <td class="small">${escapeHtml(interDiv)}</td>
                <td class="small">Karnataka</td>
                <td class="small">${escapeHtml(interStop.name)} Station</td>
              </tr>
            `;
          });
        }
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
          <td class="text-end">${escapeHtml(String(platformNum))}</td>
          <td class="text-end">${escapeHtml(String(stop.day))}</td>
          <td class="text-end">${formatDecimal(stop.distanceKm)} km</td>
          <td class="text-end">${formatDecimal(sectionDist)} km</td>
          <td class="text-end">${escapeHtml(String(sectionSpeed))}</td>
          <td class="text-end">${elevation} m</td>
          <td>${escapeHtml(stnObj ? stnObj.division : 'Northern Division')}</td>
          <td>Karnataka</td>
          <td>${escapeHtml(stop.name)} Station</td>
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
    
    const elevation = getElevation(stop.code);
    const stnObj = stations.find(s => s.code.toUpperCase() === stop.code.toUpperCase());
    const maxPlatforms = stnObj ? stnObj.platforms : 2;
    const platformNum = (stop.platform && stop.platform !== '—') ? stop.platform : ((stop.index % maxPlatforms) + 1);

    modalTitle.textContent = `${stop.code} - ${stop.name} Station Profile`;
    modalBody.innerHTML = `
      <div class="row g-3">
        <div class="col-6"><strong>Station Code:</strong><p class="mb-0">${escapeHtml(stop.code)}</p></div>
        <div class="col-6"><strong>Full Name:</strong><p class="mb-0">${escapeHtml(stop.name)}</p></div>
        <div class="col-6"><strong>Elevation:</strong><p class="mb-0">${elevation} meters</p></div>
        <div class="col-6"><strong>Railway Zone:</strong><p class="mb-0">${escapeHtml(stop.zone)}</p></div>
        <div class="col-6"><strong>State:</strong><p class="mb-0">Karnataka</p></div>
        <div class="col-6"><strong>Division:</strong><p class="mb-0">${escapeHtml(stnObj ? stnObj.division : 'Northern Division')}</p></div>
        <div class="col-6"><strong>Total Platforms:</strong><p class="mb-0">${platformNum}</p></div>
        <div class="col-6"><strong>Connecting Lines:</strong><p class="mb-0">${escapeHtml(stnObj ? stnObj.type : 'Intermediate')}</p></div>
        <div class="col-12"><strong>Address:</strong><p class="mb-0">${escapeHtml(stop.name)} Station</p></div>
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
      const stateStops = stops;
      const entry = stateStops[0]?.name || '—';
      const exit = stateStops[stateStops.length - 1]?.name || '—';
      const dist = train.distanceKm;
      return `
        <tr>
          <td><strong>${escapeHtml(stateName)}</strong></td>
          <td>${escapeHtml(entry)}</td>
          <td>${escapeHtml(exit)}</td>
          <td>${formatDecimal(dist)} km</td>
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
          <td>${formatDecimal(dist)} km</td>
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

  // Attach separator row toggle event listener
  tbody.addEventListener('click', (e) => {
    const separatorRow = e.target.closest('.separator-row');
    if (separatorRow) {
      const sectionId = separatorRow.dataset.sectionId;
      const childRows = tbody.querySelectorAll(`[data-section-child="${sectionId}"]`);
      const indicator = separatorRow.querySelector('.toggle-indicator');
      
      let isCurrentlyHidden = true;
      childRows.forEach(row => {
        row.classList.toggle('d-none');
        if (!row.classList.contains('d-none')) {
          isCurrentlyHidden = false;
        }
      });
      
      if (indicator) {
        indicator.textContent = isCurrentlyHidden ? '▶' : '▼';
      }
    }
  });
}
