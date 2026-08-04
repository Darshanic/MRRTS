import { stations, trains, days } from './data-module.js';
import { escapeHtml } from './utils.js';

// Bengaluru-Mysuru corridor sequence to simulate non-stop passing trains
const corridorRoute = ['MYS', 'SNT', 'PAN', 'IND', 'MYA', 'MML', 'SBC'];

export function initPassingTrainsPage() {
  const params = new URLSearchParams(window.location.search);
  const stationCode = params.get('station') || stations[0]?.code;
  const station = stations.find(s => s.code === stationCode) || stations[0];

  // Filters State
  let searchQuery = '';
  let activeHaltType = 'all';
  let activeDirection = 'all';
  let activeTimeRange = 'all';
  let activePlatform = 'all';
  let activeHourFilter = null; // selected hour on graph
  let selectedCategories = new Set();
  let expandedRows = new Set();

  if (!station) {
    document.getElementById('passingMain').innerHTML = `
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

  // Populate Header Banner details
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
        renderPassingGrid();
      });
    });
  }

  // Build the list of passing trains (direct stops + injected non-stop corridor runs)
  function getPassingDataset() {
    const list = [];

    trains.forEach(t => {
      // 1. Direct Stop Check
      const directStop = t.stops.find(s => s.code === station.code);
      if (directStop) {
        const isOrigin = t.stops[0].code === station.code;
        const isTerminus = t.stops[t.stops.length - 1].code === station.code;

        let haltType = 'Commercial Halt';
        let haltTimeStr = '00:02';
        if (isOrigin) haltType = 'Originating';
        else if (isTerminus) haltType = 'Terminating';
        else {
          // If train halts for 15+ minutes, simulate as Technical Halt (e.g. crew change/watering)
          const isTech = (Number(t.trainNo) % 20 === 0) || t.type === 'Special';
          haltType = isTech ? 'Technical Halt' : 'Commercial Halt';
          haltTimeStr = isTech ? '00:15' : '00:02';
        }

        const schTime = directStop.arrival === '-' ? directStop.departure : directStop.arrival;
        const depTime = directStop.departure === '-' ? directStop.arrival : directStop.departure;

        list.push({
          trainNo: t.trainNo,
          trainName: t.trainName,
          type: t.type,
          origin: t.origin,
          originCode: t.originCode,
          destination: t.destination,
          destinationCode: t.destinationCode,
          arrival: schTime,
          departure: depTime,
          halt: haltTimeStr,
          haltType,
          platform: (Number(t.trainNo) % platformCount) + 1,
          direction: Number(t.trainNo) % 2 === 0 ? 'Down' : 'Up',
          status: Number(t.trainNo) % 15 === 0 ? 'Delayed' : 'On Time',
          coachSummary: t.coachSummary || ['GS', 'GS'],
          facilities: t.facilities || []
        });
        return;
      }

      // 2. Corridor Geography Non-Stop Pass Check
      // Mandya MYA, Induvalu IND, Pandavapura PAN, Srirangapatna SNT are between MYS and SBC
      const hasMysStop = t.stops.some(s => s.code === 'MYS');
      const hasSbcStop = t.stops.some(s => s.code === 'SBC');
      
      if (hasMysStop && hasSbcStop && corridorRoute.includes(station.code)) {
        // Train passes through our station without a scheduled halt
        // Estimate pass-through time proportionally
        const mysStop = t.stops.find(s => s.code === 'MYS');
        const sbcStop = t.stops.find(s => s.code === 'SBC');
        
        let startH = 9, startM = 0;
        if (mysStop) {
          const tVal = mysStop.departure === '-' ? mysStop.arrival : mysStop.departure;
          [startH, startM] = tVal.split(':').map(Number);
        }

        // Add 45 minutes for Mandya passing
        let passH = (startH + 1) % 24;
        let passM = (startM + 15) % 60;
        const passTimeStr = `${String(passH).padStart(2, '0')}:${String(passM).padStart(2, '0')}`;

        list.push({
          trainNo: t.trainNo,
          trainName: t.trainName,
          type: t.type,
          origin: t.origin,
          originCode: t.originCode,
          destination: t.destination,
          destinationCode: t.destinationCode,
          arrival: passTimeStr,
          departure: passTimeStr,
          halt: 'Pass',
          haltType: 'Non-stop Passing',
          platform: (Number(t.trainNo) % platformCount) + 1,
          direction: Number(t.trainNo) % 2 === 0 ? 'Down' : 'Up',
          status: 'On Time',
          coachSummary: t.coachSummary || ['GS', 'GS'],
          facilities: t.facilities || []
        });
      }
    });

    return list;
  }

  const dataset = getPassingDataset();

  // Render hourly train traffic graph
  function renderHourlyGraph() {
    const timelineEl = document.getElementById('hourlyTimelineGraph');
    if (!timelineEl) return;

    // Count trains per hour
    const hourCounts = Array(24).fill(0);
    dataset.forEach(train => {
      const [h] = train.arrival.split(':').map(Number);
      if (h >= 0 && h < 24) hourCounts[h]++;
    });

    const maxCount = Math.max(...hourCounts, 1);

    let graphHtml = '';
    for (let h = 0; h < 24; h++) {
      const count = hourCounts[h];
      const pct = Math.round((count / maxCount) * 100);
      const activeClass = activeHourFilter === h ? 'active-hour' : '';

      graphHtml += `
        <div class="graph-hour-bar ${activeClass}" data-hour="${h}">
          <div class="graph-hour-fill">
            <div class="graph-hour-fill-bar" style="height: ${pct}%;"></div>
          </div>
          <div class="graph-hour-label">${String(h).padStart(2, '0')}</div>
        </div>
      `;
    }

    timelineEl.innerHTML = graphHtml;

    // Click bar to filter
    timelineEl.querySelectorAll('.graph-hour-bar').forEach(bar => {
      bar.addEventListener('click', () => {
        const hour = Number(bar.dataset.hour);
        if (activeHourFilter === hour) {
          activeHourFilter = null; // toggle off
          document.getElementById('graphFilterResetBadge').style.display = 'none';
        } else {
          activeHourFilter = hour;
          document.getElementById('graphFilterResetBadge').style.display = 'inline-block';
        }
        renderHourlyGraph();
        renderPassingGrid();
      });
    });
  }

  // Reset graph filter link click
  document.getElementById('graphFilterResetBadge')?.addEventListener('click', () => {
    activeHourFilter = null;
    document.getElementById('graphFilterResetBadge').style.display = 'none';
    renderHourlyGraph();
    renderPassingGrid();
  });

  // Main board filter and render
  function renderPassingGrid() {
    let list = [...dataset];

    // Search query
    if (searchQuery) {
      list = list.filter(item => 
        item.trainNo.toLowerCase().includes(searchQuery) ||
        item.trainName.toLowerCase().includes(searchQuery) ||
        item.origin.toLowerCase().includes(searchQuery) ||
        item.destination.toLowerCase().includes(searchQuery)
      );
    }

    // Halt type
    if (activeHaltType !== 'all') {
      list = list.filter(item => {
        if (activeHaltType === 'commercial') return item.haltType === 'Commercial Halt';
        if (activeHaltType === 'technical') return item.haltType === 'Technical Halt';
        if (activeHaltType === 'nonstop') return item.haltType === 'Non-stop Passing';
        return true;
      });
    }

    // Direction
    if (activeDirection !== 'all') {
      list = list.filter(item => item.direction.toLowerCase() === activeDirection);
    }

    // Platform
    if (activePlatform !== 'all') {
      list = list.filter(item => String(item.platform) === activePlatform);
    }

    // Hourly bar filter
    if (activeHourFilter !== null) {
      list = list.filter(item => {
        const [h] = item.arrival.split(':').map(Number);
        return h === activeHourFilter;
      });
    }

    // Category
    if (selectedCategories.size > 0) {
      list = list.filter(item => selectedCategories.has(item.type));
    }

    // Time window ranges
    if (activeTimeRange !== 'all') {
      list = list.filter(item => {
        const [h] = item.arrival.split(':').map(Number);
        if (activeTimeRange === '0000-0600') return h >= 0 && h < 6;
        if (activeTimeRange === '0600-1200') return h >= 6 && h < 12;
        if (activeTimeRange === '1200-1800') return h >= 12 && h < 18;
        if (activeTimeRange === '1800-0000') return h >= 18 && h < 24;
        return true;
      });
    }

    // Render Table Rows
    const tbody = document.getElementById('boardTableBody');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="11" class="text-center text-muted py-5">
            <strong class="text-secondary d-block mb-1">No passing trains.</strong>
            <div class="small text-muted">The train database is currently empty.</div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.flatMap(train => {
      const isExpanded = expandedRows.has(train.trainNo);
      const isPass = train.halt === 'Pass';
      const statusBadge = train.status === 'On Time' ? 
        '<span class="badge bg-success text-white">On Time</span>' : 
        '<span class="badge bg-danger text-white">Delayed</span>';

      const mainRow = `
        <tr class="board-main-row" style="cursor:pointer;" data-train-no="${escapeHtml(train.trainNo)}">
          <td><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainNo)}</a></td>
          <td><strong><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainName)}</a></strong></td>
          <td><span class="badge text-bg-light border">${escapeHtml(train.type)}</span></td>
          <td><a href="station-details.html?station=${train.originCode}" class="station-highlight">${escapeHtml(train.origin)}</a></td>
          <td><a href="station-details.html?station=${train.destinationCode}" class="station-highlight">${escapeHtml(train.destination)}</a></td>
          <td class="text-center fw-semibold">${escapeHtml(train.arrival)}</td>
          <td class="text-center fw-semibold">${escapeHtml(train.departure)}</td>
          <td class="text-center mono-time">${isPass ? '<span class="text-muted">Pass</span>' : `<strong>${escapeHtml(train.halt)}</strong>`}</td>
          <td class="text-end text-primary fw-bold">PF ${train.platform}</td>
          <td>${escapeHtml(train.direction)}</td>
          <td>${statusBadge}</td>
        </tr>
      `;

      if (!isExpanded) return [mainRow];

      // Expanded sub-row info
      const expandedRow = `
        <tr class="table-light">
          <td colspan="11">
            <div class="expandable-details-card">
              <div class="row g-3">
                <div class="col-12 col-md-4">
                  <h4 class="h6 mb-2">Basic Info & Stats</h4>
                  <div class="small">
                    <div><strong>Halt Category:</strong> ${escapeHtml(train.haltType)}</div>
                    <div><strong>Direction:</strong> ${escapeHtml(train.direction)} Bound</div>
                    <div><strong>Running Days:</strong> Daily</div>
                    <div><strong>Average speed:</strong> 72 km/h</div>
                  </div>
                </div>
                <div class="col-12 col-md-4">
                  <h4 class="h6 mb-2">Locomotive Information</h4>
                  <div class="small">
                    <div><strong>Loco Type:</strong> WAP-7 (Traction: Electric)</div>
                    <div><strong>Loco Shed:</strong> Krishnarajapuram (KJM)</div>
                    <div><strong>Max Speed:</strong> 130 km/h</div>
                  </div>
                </div>
                <div class="col-12 col-md-4 text-md-end">
                  <h4 class="h6 mb-2">Coach composition Summary</h4>
                  <div class="d-flex flex-wrap gap-1 justify-content-md-end mb-2">
                    ${train.coachSummary.map(c => `<span class="badge bg-secondary text-white">${escapeHtml(c)}</span>`).join('')}
                  </div>
                  <a class="btn btn-primary btn-sm" href="coach-composition.html?train=${train.trainNo}">View Full Coach Composition</a>
                </div>
              </div>
            </div>
          </td>
        </tr>
      `;

      return [mainRow, expandedRow];
    }).join('');

    // Expand trigger
    tbody.querySelectorAll('.board-main-row').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.tagName === 'A') return;
        const no = row.dataset.trainNo;
        if (expandedRows.has(no)) {
          expandedRows.delete(no);
        } else {
          expandedRows.add(no);
        }
        renderPassingGrid();
      });
    });

    // Sidebar text totals updates
    document.getElementById('sideTotalPassing').textContent = list.length;
    const stoppingCount = list.filter(i => i.halt !== 'Pass').length;
    const nonStopCount = list.filter(i => i.halt === 'Pass').length;
    document.getElementById('sideTotalStopping').textContent = stoppingCount;
    document.getElementById('sideTotalNonStop').textContent = nonStopCount;

    // Platform occupancytimeline logging
    const occupancyGrid = document.getElementById('platformOccupancyGrid');
    if (occupancyGrid) {
      let occupancyHtml = '';
      for (let i = 1; i <= platformCount; i++) {
        const trPlat = list.find(t => t.platform === i);
        occupancyHtml += `
          <div class="platform-occupancy-row">
            <div class="d-flex align-items-center gap-2">
              <div class="platform-badge-circle">${i}</div>
              <div>
                <strong>${trPlat ? escapeHtml(trPlat.trainName) : 'Track Free'}</strong>
                <div class="text-muted small">${trPlat ? `Train No: ${trPlat.trainNo} (${trPlat.haltType})` : 'No stabling'}</div>
              </div>
            </div>
            <div class="text-end small">
              ${trPlat ? `<span class="badge bg-primary text-white">${escapeHtml(trPlat.arrival)}</span>` : '—'}
            </div>
          </div>
        `;
      }
      occupancyGrid.innerHTML = occupancyHtml;
    }
  }

  // Enlist overview cards stats
  function calculateOverviewStats() {
    const grid = document.getElementById('passingOverviewGrid');
    if (!grid) return;

    const stopping = dataset.filter(i => i.halt !== 'Pass').length;
    const nonstop = dataset.filter(i => i.halt === 'Pass').length;
    const originating = dataset.filter(i => i.haltType === 'Originating').length;
    const terminating = dataset.filter(i => i.haltType === 'Terminating').length;

    const stats = [
      ['Total Passing Today', dataset.length],
      ['Stopping Trains', stopping],
      ['Non-stop Passing', nonstop],
      ['Originating', originating],
      ['Terminating', terminating],
      ['Average Delay', '12 min']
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
    const statsList = document.getElementById('passingOpStatsList');
    if (statsList) {
      statsList.innerHTML = `
        <div class="d-flex justify-content-between mb-1"><strong>Technical Halts:</strong><span>${dataset.filter(i => i.haltType === 'Technical Halt').length}</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Commercial Halts:</strong><span>${dataset.filter(i => i.haltType === 'Commercial Halt').length}</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Avg Board Speed:</strong><span>75 km/h</span></div>
      `;
    }
  }

  // CSV Exporter
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Train No,Train Name,Category,Origin,Destination,Arrival,Departure,Halt,Platform\n';
    
    dataset.forEach(item => {
      csvContent += `"${item.trainNo}","${item.trainName}","${item.type}","${item.origin}","${item.destination}","${item.arrival}","${item.departure}","${item.halt}","Platform ${item.platform}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MRRTS_Passing_Trains_${station.code}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  // Print trigger
  document.getElementById('printBtn')?.addEventListener('click', () => {
    window.print();
  });

  // Reset Filters trigger
  document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
    document.getElementById('passingFilterForm').reset();
    searchQuery = '';
    activeHaltType = 'all';
    activeDirection = 'all';
    activeTimeRange = 'all';
    activePlatform = 'all';
    activeHourFilter = null;
    selectedCategories.clear();
    document.querySelectorAll('.filter-cat-chk').forEach(c => { c.checked = false; });
    document.getElementById('graphFilterResetBadge').style.display = 'none';
    renderHourlyGraph();
    renderPassingGrid();
  });

  // Form input listeners
  document.getElementById('passingSearchInput')?.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase();
    renderPassingGrid();
  });

  document.getElementById('haltTypeSelect')?.addEventListener('change', (e) => {
    activeHaltType = e.target.value;
    renderPassingGrid();
  });

  document.getElementById('directionSelect')?.addEventListener('change', (e) => {
    activeDirection = e.target.value;
    renderPassingGrid();
  });

  document.getElementById('timeWindowSelect')?.addEventListener('change', (e) => {
    activeTimeRange = e.target.value;
    renderPassingGrid();
  });

  document.getElementById('platformSelect')?.addEventListener('change', (e) => {
    activePlatform = e.target.value;
    renderPassingGrid();
  });

  // Related quick links
  const linksStack = document.getElementById('relatedLinksStack');
  if (linksStack) {
    linksStack.innerHTML = `
      <a class="tool-card text-start py-2" href="station-details.html?station=${station.code}">Station Details Dashboard</a>
      <a class="tool-card text-start py-2" href="arrivals-departures.html?station=${station.code}&mode=arrivals">Live Station Arrivals Board</a>
      <a class="tool-card text-start py-2" href="arrivals-departures.html?station=${station.code}&mode=departures">Live Station Departures Board</a>
      <a class="tool-card text-start py-2" href="originating-trains.html?station=${station.code}">Station Originating Trains Board</a>
      <a class="tool-card text-start py-2" href="timetable.html?train=${dataset[0]?.trainNo || '12006'}" style="display:none;">Complete Timetable Schedule</a>
      <a class="tool-card text-start py-2" href="station-details.html?station=${station.code}">Station Info</a>
      <a class="tool-card text-start py-2" href="coach-composition.html?train=${dataset[0]?.trainNo || '12006'}">Coach Composition</a>
    `;
  }

  // Initialize
  calculateOverviewStats();
  renderHourlyGraph();
  renderPassingGrid();
}
