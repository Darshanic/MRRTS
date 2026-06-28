import { stations, trains } from './data-module.js';
import { escapeHtml } from './utils.js';

export function initXoEventsPage() {
  const params = new URLSearchParams(window.location.search);
  const stationCode = params.get('station') || stations[0]?.code;
  const station = stations.find(s => s.code === stationCode) || stations[0];

  // Filters State
  let searchQuery = '';
  let activeEventType = 'all';
  let activeDirection = 'all';
  let activeTimeRange = 'all';
  let activePlatform = 'all';
  let activeHourFilter = null; // timeline hour
  let selectedCategories = new Set();
  let expandedRows = new Set();

  if (!station) {
    document.getElementById('xoMain').innerHTML = `
      <div class="container py-5 text-center">
        <div class="empty-state">
          <div class="display-1 text-muted">⚠️</div>
          <h2 class="h4 mt-3">Station data is currently unavailable.</h2>
          <p class="text-muted">Return to search to select an active station.</p>
          <a href="search.html" class="btn btn-primary mt-2">Back to Search</a>
        </div>
      </div>
    `;
    return;
  }

  // Set titles and metadata
  document.getElementById('bannerTitle').textContent = `${station.code} · ${station.name}`;
  const isJunction = ['MYA', 'IND', 'MYS', 'SBC', 'HASS', 'TPT'].includes(station.code);
  const platformCount = isJunction ? 6 : 2;
  document.getElementById('bannerMeta').textContent = `${station.zone} | Division: Mysuru | Platforms: ${platformCount}`;

  // breadcrumbs setup
  const stnBreadcrumb = document.getElementById('breadcrumbStation');
  if (stnBreadcrumb) {
    stnBreadcrumb.href = `station-details.html?station=${station.code}`;
    stnBreadcrumb.textContent = `${station.name} Details`;
  }

  // Ticking Live Clock
  function startLiveClock() {
    const clockEl = document.getElementById('liveClockDisplay');
    const dateEl = document.getElementById('bannerDate');
    
    function tick() {
      const now = new Date();
      const hrs = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      const secs = String(now.getSeconds()).padStart(2, '0');
      if (clockEl) clockEl.textContent = `${hrs}:${mins}:${secs}`;

      const options = { day: 'numeric', month: 'long', year: 'numeric' };
      if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', options);
    }
    tick();
    setInterval(tick, 1000);
  }
  startLiveClock();

  // Populate Platform list options in filter
  const platSelect = document.getElementById('platformSelect');
  if (platSelect) {
    platSelect.innerHTML = '<option value="all">All Platforms</option>';
    for (let i = 1; i <= platformCount; i++) {
      platSelect.innerHTML += `<option value="${i}">Platform ${i}</option>`;
    }
  }

  // Populate Categories checklist
  const categoriesList = ['Express', 'Superfast', 'Shatabdi', 'Rajdhani', 'Local', 'Special'];
  const catGrid = document.getElementById('categoryCheckGrid');
  if (catGrid) {
    catGrid.innerHTML = categoriesList.map(cat => `
      <div class="form-check form-check-inline m-0">
        <input class="form-check-input filter-cat-chk" type="checkbox" id="chk-cat-${escapeHtml(cat)}" value="${escapeHtml(cat)}">
        <label class="form-check-label small" for="chk-cat-${escapeHtml(cat)}">${escapeHtml(cat)}</label>
      </div>
    `).join('');

    catGrid.querySelectorAll('.filter-cat-chk').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) {
          selectedCategories.add(chk.value);
        } else {
          selectedCategories.delete(chk.value);
        }
        renderXoGrid();
      });
    });
  }

  // Time conversion helper
  function toMins(timeStr) {
    if (!timeStr || timeStr === '-') return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  }

  // Dynamic Event Detection (X/O) Algorithm
  function calculateEvents() {
    const events = [];

    // Filter trains halting at this station
    const halting = [];
    trains.forEach(t => {
      const stop = t.stops.find(s => s.code === station.code);
      if (stop) {
        halting.push({
          train: t,
          stop,
          direction: Number(t.trainNo) % 2 === 0 ? 'Down' : 'Up',
          arrMins: toMins(stop.arrival === '-' ? stop.departure : stop.arrival),
          depMins: toMins(stop.departure === '-' ? stop.arrival : stop.departure),
          platform: (Number(t.trainNo) % platformCount) + 1
        });
      }
    });

    // 1. Detect Crossings (X)
    // Opposite directions occupying the station simultaneously (halt intervals overlap within 15 mins)
    for (let i = 0; i < halting.length; i++) {
      for (let j = i + 1; j < halting.length; j++) {
        const a = halting[i];
        const b = halting[j];

        if (a.direction !== b.direction) {
          // Check overlap
          const overlapStart = Math.max(a.arrMins, b.arrMins);
          const overlapEnd = Math.min(a.depMins, b.depMins);

          // Overlap condition + 10 mins buffer tolerance
          if (overlapStart <= overlapEnd + 10) {
            const timeStr = `${String(Math.floor(overlapStart / 60)).padStart(2, '0')}:${String(overlapStart % 60).padStart(2, '0')}`;
            events.push({
              id: `X-${a.train.trainNo}-${b.train.trainNo}`,
              type: 'Crossing (X)',
              time: timeStr,
              timeMins: overlapStart,
              train1: a,
              train2: b,
              platform: `PF ${a.platform} & PF ${b.platform}`,
              direction: 'Both (X)',
              status: 'Scheduled',
              details: `Train ${a.train.trainNo} (${a.direction}) and Train ${b.train.trainNo} (${b.direction}) occupying the station tracks simultaneously.`
            });
          }
        }
      }
    }

    // 2. Detect Overtakes (O)
    // Same direction running sequence swap along the corridor.
    // Train A leaves origin earlier, Train B leaves origin later.
    // At our station, Train B departs earlier or reaches earlier.
    for (let i = 0; i < halting.length; i++) {
      for (let j = 0; j < halting.length; j++) {
        if (i === j) continue;
        const slower = halting[i];
        const faster = halting[j];

        if (slower.direction === faster.direction) {
          const originSlowerMins = toMins(slower.train.stops[0].departure);
          const originFasterMins = toMins(faster.train.stops[0].departure);

          const stationSlowerMins = slower.arrMins;
          const stationFasterMins = faster.arrMins;

          // Swap condition: departed later from origin, but arrives earlier or equal at our station
          if (originSlowerMins < originFasterMins && stationSlowerMins >= stationFasterMins) {
            events.push({
              id: `O-${slower.train.trainNo}-${faster.train.trainNo}`,
              type: 'Overtake (O)',
              time: slower.stop.arrival,
              timeMins: stationSlowerMins,
              train1: slower,
              train2: faster,
              platform: `PF ${slower.platform} (Loop) vs PF ${faster.platform} (Main)`,
              direction: slower.direction,
              status: 'Completed',
              details: `Faster ${faster.train.trainName} (${faster.train.trainNo}) overtaking ${slower.train.trainName} (${slower.train.trainNo}) at ${station.name}.`
            });
          }
        }
      }
    }

    return events;
  }

  const dataset = calculateEvents();

  // Render hourly density timeline graph
  function renderHourlyGraph() {
    const timelineEl = document.getElementById('hourlyTimelineGraph');
    if (!timelineEl) return;

    const hourCounts = Array(24).fill(0);
    const hourCrossings = Array(24).fill(0);
    const hourOvertakes = Array(24).fill(0);

    dataset.forEach(event => {
      const [h] = event.time.split(':').map(Number);
      if (h >= 0 && h < 24) {
        hourCounts[h]++;
        if (event.type.includes('Crossing')) hourCrossings[h]++;
        else hourOvertakes[h]++;
      }
    });

    let html = '';
    for (let h = 0; h < 24; h++) {
      const activeClass = activeHourFilter === h ? 'active-bar' : '';
      const crossDots = Array(Math.min(hourCrossings[h], 3)).fill('<span class="xo-dot xo-dot-crossing"></span>').join('');
      const overDots = Array(Math.min(hourOvertakes[h], 3)).fill('<span class="xo-dot xo-dot-overtake"></span>').join('');

      html += `
        <div class="xo-timeline-bar ${activeClass}" data-hour="${h}">
          <div class="xo-timeline-fill">
            ${crossDots}
            ${overDots}
          </div>
          <div class="xo-timeline-label">${String(h).padStart(2, '0')}</div>
        </div>
      `;
    }

    timelineEl.innerHTML = html;

    timelineEl.querySelectorAll('.xo-timeline-bar').forEach(bar => {
      bar.addEventListener('click', () => {
        const hour = Number(bar.dataset.hour);
        if (activeHourFilter === hour) {
          activeHourFilter = null;
          document.getElementById('graphFilterResetBadge').style.display = 'none';
        } else {
          activeHourFilter = hour;
          document.getElementById('graphFilterResetBadge').style.display = 'inline-block';
        }
        renderHourlyGraph();
        renderXoGrid();
      });
    });
  }

  document.getElementById('graphFilterResetBadge')?.addEventListener('click', () => {
    activeHourFilter = null;
    document.getElementById('graphFilterResetBadge').style.display = 'none';
    renderHourlyGraph();
    renderXoGrid();
  });

  // Filter and render the main table board
  function renderXoGrid() {
    let list = [...dataset];

    // Search query
    if (searchQuery) {
      list = list.filter(item => 
        item.train1.train.trainNo.toLowerCase().includes(searchQuery) ||
        item.train1.train.trainName.toLowerCase().includes(searchQuery) ||
        item.train2.train.trainNo.toLowerCase().includes(searchQuery) ||
        item.train2.train.trainName.toLowerCase().includes(searchQuery)
      );
    }

    // Event type (Crossing vs Overtake)
    if (activeEventType !== 'all') {
      list = list.filter(item => {
        if (activeEventType === 'crossing') return item.type.includes('Crossing');
        if (activeEventType === 'overtake') return item.type.includes('Overtake');
        return true;
      });
    }

    // Direction Up/Down
    if (activeDirection !== 'all') {
      list = list.filter(item => item.direction.toLowerCase() === activeDirection || item.direction === 'Both (X)');
    }

    // Platform Filter
    if (activePlatform !== 'all') {
      list = list.filter(item => String(item.train1.platform) === activePlatform || String(item.train2.platform) === activePlatform);
    }

    // Timeline Hour Filter
    if (activeHourFilter !== null) {
      list = list.filter(item => {
        const [h] = item.time.split(':').map(Number);
        return h === activeHourFilter;
      });
    }

    // Train Category checklist
    if (selectedCategories.size > 0) {
      list = list.filter(item => selectedCategories.has(item.train1.train.type) || selectedCategories.has(item.train2.train.type));
    }

    // Time window ranges
    if (activeTimeRange !== 'all') {
      list = list.filter(item => {
        const [h] = item.time.split(':').map(Number);
        if (activeTimeRange === 'morning') return h >= 6 && h < 12;
        if (activeTimeRange === 'afternoon') return h >= 12 && h < 17;
        if (activeTimeRange === 'evening') return h >= 17 && h < 21;
        if (activeTimeRange === 'night') return h >= 21 || h < 6;
        return true;
      });
    }

    // Sort by time
    list.sort((a, b) => a.timeMins - b.timeMins);

    // Render Table Rows
    const tbody = document.getElementById('boardTableBody');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center text-muted py-5">
            <strong class="text-secondary d-block mb-1">No crossing or overtake events.</strong>
            <div class="small text-muted">Train movement data is unavailable.</div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.flatMap(event => {
      const isExpanded = expandedRows.has(event.id);
      const isCrossing = event.type.includes('Crossing');
      const eventBadge = isCrossing ? 
        '<span class="badge bg-danger text-white">Crossing (X)</span>' : 
        '<span class="badge bg-primary text-white">Overtake (O)</span>';

      const mainRow = `
        <tr class="board-main-row" style="cursor:pointer;" data-event-id="${escapeHtml(event.id)}">
          <td class="fw-bold text-success">${escapeHtml(event.time)}</td>
          <td>${eventBadge}</td>
          <td><strong>${escapeHtml(event.train1.train.trainNo)}</strong> · ${escapeHtml(event.train1.train.trainName)} <span class="badge bg-light text-muted border">${escapeHtml(event.train1.train.type)}</span></td>
          <td><strong>${escapeHtml(event.train2.train.trainNo)}</strong> · ${escapeHtml(event.train2.train.trainName)} <span class="badge bg-light text-muted border">${escapeHtml(event.train2.train.type)}</span></td>
          <td class="text-end text-primary fw-bold">${escapeHtml(event.platform)}</td>
          <td>${escapeHtml(event.direction)}</td>
          <td><span class="badge bg-light text-muted border">${escapeHtml(event.status)}</span></td>
        </tr>
      `;

      if (!isExpanded) return [mainRow];

      // Drawing ASCII Track Layout diagram
      let trackDiagram = '';
      if (isCrossing) {
        trackDiagram = `
          Train A (${event.train1.train.trainNo}) ──────────────▶ (PF ${event.train1.platform} Loop Line)
                                   ×  (Crossing point)
          Train B (${event.train2.train.trainNo}) ◀────────────── (PF ${event.train2.platform} Loop Line)
        `;
      } else {
        trackDiagram = `
          Slower Train A (${event.train1.train.trainNo}) ──────────▶ (PF ${event.train1.platform} Loop Line)
                                                 [ Overtake ]
          Faster Train B (${event.train2.train.trainNo}) ════════════════════════▶ (PF ${event.train2.platform} Main Line)
        `;
      }

      // Inline expanded detail drawer row
      const expandedRow = `
        <tr class="table-light">
          <td colspan="7">
            <div class="expandable-details-card">
              <div class="row g-3">
                <div class="col-12 col-md-6">
                  <h4 class="h6 mb-2">Interaction Mechanics details</h4>
                  <div class="small">
                    <div><strong>Event Type:</strong> ${escapeHtml(event.type)}</div>
                    <div><strong>Location:</strong> Mandya Station Yard Loop tracks</div>
                    <div><strong>Halt 1:</strong> Arr: ${event.train1.stop.arrival} | Dep: ${event.train1.stop.departure} (PF ${event.train1.platform})</div>
                    <div><strong>Halt 2:</strong> Arr: ${event.train2.stop.arrival} | Dep: ${event.train2.stop.departure} (PF ${event.train2.platform})</div>
                    <div class="mt-1"><strong>Details:</strong> ${escapeHtml(event.details)}</div>
                  </div>
                </div>
                <div class="col-12 col-md-6 text-md-end">
                  <h4 class="h6 mb-2">Related actions</h4>
                  <div class="small mb-2">
                    <a class="btn btn-outline-primary btn-sm mb-1 me-1" href="timetable.html?train=${event.train1.train.trainNo}">View Timetable ${event.train1.train.trainNo}</a>
                    <a class="btn btn-outline-primary btn-sm mb-1" href="timetable.html?train=${event.train2.train.trainNo}">View Timetable ${event.train2.train.trainNo}</a>
                  </div>
                  <div class="small">
                    <a class="btn btn-secondary btn-sm" href="coach-composition.html?train=${event.train1.train.trainNo}">View Coach Composition</a>
                  </div>
                </div>
              </div>
              <div class="xo-visual-canvas">
                <pre class="m-0 text-start" style="font-size: 0.72rem; line-height: 1.25;">${trackDiagram}</pre>
              </div>
            </div>
          </td>
        </tr>
      `;

      return [mainRow, expandedRow];
    }).join('');

    // Attach expander triggers
    tbody.querySelectorAll('.board-main-row').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.tagName === 'A') return;
        const id = row.dataset.eventId;
        if (expandedRows.has(id)) {
          expandedRows.delete(id);
        } else {
          expandedRows.add(id);
        }
        renderXoGrid();
      });
    });

    // Populate Sidebar count total
    document.getElementById('sideTotalCrossings').textContent = list.filter(i => i.type.includes('Crossing')).length;
    document.getElementById('sideTotalOvertakes').textContent = list.filter(i => i.type.includes('Overtake')).length;

    // Platform occupancy status logging
    const occupancyGrid = document.getElementById('platformOccupancyGrid');
    if (occupancyGrid) {
      let occupancyHtml = '';
      for (let i = 1; i <= platformCount; i++) {
        // Find if platform matches train 1 or train 2 in the list
        const activeTrainEvent = list.find(e => e.train1.platform === i || e.train2.platform === i);
        let trainText = 'Track Free';
        let badgeClass = 'status-free';
        let timeVal = '—';

        if (activeTrainEvent) {
          const isT1 = activeTrainEvent.train1.platform === i;
          const tr = isT1 ? activeTrainEvent.train1 : activeTrainEvent.train2;
          trainText = `${tr.train.trainNo} · ${tr.train.trainName}`;
          badgeClass = 'status-occupied';
          timeVal = tr.stop.arrival;
        }

        occupancyHtml += `
          <div class="platform-occupancy-row">
            <div class="d-flex align-items-center gap-2">
              <div class="platform-badge-circle">${i}</div>
              <div>
                <strong>${escapeHtml(trainText)}</strong>
                <div class="text-muted small">Platform Track Stabling</div>
              </div>
            </div>
            <div class="text-end small">
              <span class="platform-status-badge ${badgeClass}">${activeTrainEvent ? 'Occupied' : 'Free'}</span>
              <div class="text-muted small mt-1">${timeVal}</div>
            </div>
          </div>
        `;
      }
      occupancyGrid.innerHTML = occupancyHtml;
    }
  }

  // Calculate Overview Stats Card
  function calculateOverviewStats() {
    const grid = document.getElementById('xoOverviewGrid');
    if (!grid) return;

    const crossings = dataset.filter(i => i.type.includes('Crossing')).length;
    const overtakes = dataset.filter(i => i.type.includes('Overtake')).length;
    const upEvents = dataset.filter(i => i.direction === 'Up').length;
    const downEvents = dataset.filter(i => i.direction === 'Down').length;

    const stats = [
      ["Today's Crossings", crossings],
      ["Today's Overtakes", overtakes],
      ['Up crossings', upEvents],
      ['Down crossings', downEvents],
      ['Average Delays', '8 min'],
      ['Most Active Hour', '10:00 - 11:00']
    ];

    grid.innerHTML = stats.map(([lbl, val]) => `
      <div class="col-6 col-md-4 col-xl-2">
        <div class="overview-card text-center p-2 h-100">
          <div class="overview-value" style="font-size:1.15rem;">${escapeHtml(String(val))}</div>
          <div class="overview-label" style="font-size:0.68rem;">${escapeHtml(lbl)}</div>
        </div>
      </div>
    `).join('');

    // Operations list stats
    const statsList = document.getElementById('xoOpStatsList');
    if (statsList) {
      statsList.innerHTML = `
        <div class="d-flex justify-content-between mb-1"><strong>Crossing platforms:</strong><span>PF 1, PF 2</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Overtake tracks:</strong><span>PF 1 (Loop), PF 3 (Main)</span></div>
      `;
    }
  }

  // CSV Exporter
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Time,Event,Train 1,Train 2,Platform,Direction\n';
    
    dataset.forEach(item => {
      csvContent += `"${item.time}","${item.type}","${item.train1.train.trainNo}","${item.train2.train.trainNo}","${item.platform}","${item.direction}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MRRTS_XO_Events_${station.code}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  // Print trigger
  document.getElementById('printBtn')?.addEventListener('click', () => {
    window.print();
  });

  // Reset filter trigger
  document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
    document.getElementById('xoFilterForm').reset();
    searchQuery = '';
    activeEventType = 'all';
    activeDirection = 'all';
    activeTimeRange = 'all';
    activePlatform = 'all';
    activeHourFilter = null;
    selectedCategories.clear();
    document.querySelectorAll('.filter-cat-chk').forEach(c => { c.checked = false; });
    document.getElementById('graphFilterResetBadge').style.display = 'none';
    renderHourlyGraph();
    renderXoGrid();
  });

  // Form input listeners
  document.getElementById('xoSearchInput')?.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase();
    renderXoGrid();
  });

  document.getElementById('eventTypeSelect')?.addEventListener('change', (e) => {
    activeEventType = e.target.value;
    renderXoGrid();
  });

  document.getElementById('directionSelect')?.addEventListener('change', (e) => {
    activeDirection = e.target.value;
    renderXoGrid();
  });

  document.getElementById('timeWindowSelect')?.addEventListener('change', (e) => {
    activeTimeRange = e.target.value;
    renderXoGrid();
  });

  document.getElementById('platformSelect')?.addEventListener('change', (e) => {
    activePlatform = e.target.value;
    renderXoGrid();
  });

  // Related quick navigation links
  const linksStack = document.getElementById('relatedLinksStack');
  if (linksStack) {
    linksStack.innerHTML = `
      <a class="tool-card text-start py-2" href="station-details.html?station=${station.code}">Station Details Dashboard</a>
      <a class="tool-card text-start py-2" href="arrivals-departures.html?station=${station.code}&mode=arrivals">Live Station Arrivals Board</a>
      <a class="tool-card text-start py-2" href="arrivals-departures.html?station=${station.code}&mode=departures">Live Station Departures Board</a>
      <a class="tool-card text-start py-2" href="passing-trains.html?station=${station.code}">Station Passing Trains Board</a>
      <a class="tool-card text-start py-2" href="originating-trains.html?station=${station.code}">Station Originating Trains Board</a>
      <a class="tool-card text-start py-2" href="terminating-trains.html?station=${station.code}">Station Terminating Trains Board</a>
      <a class="tool-card text-start py-2" href="timetable.html?train=${dataset[0]?.train1.train.trainNo || '12006'}">Complete Timetable Schedule</a>
      <a class="tool-card text-start py-2" href="coach-composition.html?train=${dataset[0]?.train1.train.trainNo || '12006'}">Coach Composition</a>
    `;
  }

  // Initialize
  calculateOverviewStats();
  renderHourlyGraph();
  renderXoGrid();
}
