import { stations, trains, days } from './data-module.js';
import { escapeHtml } from './utils.js';

export function initArrivalsDeparturesPage() {
  const params = new URLSearchParams(window.location.search);
  const stationCode = params.get('station') || stations[0]?.code;
  const station = stations.find(s => s.code === stationCode) || stations[0];

  let activeMode = params.get('mode') === 'departures' ? 'departures' : 'arrivals';

  // Filters State
  let searchQuery = '';
  let activeTimeWindow = 'all';
  let activePlatform = 'all';
  let activeStatus = 'all';
  let activeDay = 'all';
  let selectedCategories = new Set();
  let expandedRows = new Set();

  if (!station) {
    document.getElementById('boardMain').innerHTML = `
      <div class="container py-5 text-center">
        <div class="empty-state">
          <div class="display-1 text-muted">⚠️</div>
          <h2 class="h4 mt-3">Station data is unavailable.</h2>
          <p class="text-muted">Return to search to select an active station.</p>
          <a href="search.html" class="btn btn-primary mt-2">Back to Search</a>
        </div>
      </div>
    `;
    return;
  }

  // Set initial titles and metadata
  document.getElementById('bannerTitle').textContent = `${station.code} · ${station.name}`;
  const isJunction = ['MYA', 'IND', 'MYS', 'SBC', 'HASS', 'TPT'].includes(station.code);
  const platformCount = isJunction ? 6 : 2;
  document.getElementById('bannerMeta').textContent = `Division: ${station.division} | Platforms: ${station.platforms}`;

  // breadcrumbs setup
  const stnBreadcrumb = document.getElementById('breadcrumbStation');
  if (stnBreadcrumb) {
    stnBreadcrumb.href = `station-details.html?station=${station.code}`;
    stnBreadcrumb.textContent = `${station.name} Details`;
  }

  // Live ticking clock
  function startLiveClock() {
    const clockEl = document.getElementById('liveClockDisplay');
    const dateEl = document.getElementById('bannerDate');
    
    function tick() {
      const now = new Date();
      // Format time
      const hrs = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      const secs = String(now.getSeconds()).padStart(2, '0');
      if (clockEl) clockEl.textContent = `${hrs}:${mins}:${secs}`;

      // Format date
      const options = { day: 'numeric', month: 'long', year: 'numeric' };
      if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', options);
    }
    tick();
    setInterval(tick, 1000);
  }
  startLiveClock();

  // Populate Platform list options in filter
  const platSelect = document.getElementById('platformFilterSelect');
  if (platSelect) {
    platSelect.innerHTML = '<option value="all">All Platforms</option>';
    for (let i = 1; i <= platformCount; i++) {
      platSelect.innerHTML += `<option value="${i}">Platform ${i}</option>`;
    }
  }

  // Populate Days options in filter
  const daySelect = document.getElementById('dayFilterSelect');
  if (daySelect) {
    daySelect.innerHTML = '<option value="all">All Days</option>';
    days.forEach(d => {
      daySelect.innerHTML += `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`;
    });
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
        renderLiveBoard();
      });
    });
  }

  // Simulated expected times and delays generator
  function enrichTrainStop(train, stop) {
    const isOrigin = train.stops[0]?.code === station.code;
    const isTerminus = train.stops[train.stops.length - 1]?.code === station.code;

    const schTimeStr = activeMode === 'arrivals' ? stop.arrival : stop.departure;
    
    // Fallbacks if first arrival or last departure is empty
    let timeStr = schTimeStr;
    if (activeMode === 'arrivals' && isOrigin) timeStr = stop.departure;
    if (activeMode === 'departures' && isTerminus) timeStr = stop.arrival;
    if (timeStr === '-') timeStr = '10:00'; // safe fallback

    // Delay calculation seed based on train number
    const seed = Number(train.trainNo) % 100;
    let delayMin = 0;
    let status = 'On Time';

    if (seed < 5) {
      status = 'Cancelled';
      delayMin = -1;
    } else if (seed < 12) {
      status = 'Rescheduled';
      delayMin = 45 + (seed % 10) * 15;
    } else if (seed < 35) {
      status = 'Delayed';
      delayMin = 10 + (seed % 60);
    }

    // Expected time helper
    let expTimeStr = timeStr;
    if (delayMin > 0 && status !== 'Cancelled') {
      const [h, m] = timeStr.split(':').map(Number);
      let totalMins = h * 60 + m + delayMin;
      let expH = Math.floor(totalMins / 60) % 24;
      let expM = totalMins % 60;
      expTimeStr = `${String(expH).padStart(2, '0')}:${String(expM).padStart(2, '0')}`;
    }

    // Platform mapping
    const platform = (Number(train.trainNo) % platformCount) + 1;

    return {
      trainNo: train.trainNo,
      trainName: train.trainName,
      type: train.type,
      origin: train.origin,
      originCode: train.originCode,
      destination: train.destination,
      destinationCode: train.destinationCode,
      stops: train.stops,
      coachSummary: train.coachSummary || ['EC', 'CC'],
      facilities: train.facilities || ['Food'],
      isOrigin,
      isTerminus,
      schTime: timeStr,
      expTime: expTimeStr,
      delayMin,
      status,
      platform
    };
  }

  // Filter and load board
  function renderLiveBoard() {
    const modeBreadcrumb = document.getElementById('breadcrumbMode');
    const schTimeHeader = document.getElementById('colHeaderSchTime');
    const expTimeHeader = document.getElementById('colHeaderExpTime');

    if (activeMode === 'arrivals') {
      if (modeBreadcrumb) modeBreadcrumb.textContent = 'Arrivals';
      if (schTimeHeader) schTimeHeader.textContent = 'Scheduled Arr';
      if (expTimeHeader) expTimeHeader.textContent = 'Expected Arr';
    } else {
      if (modeBreadcrumb) modeBreadcrumb.textContent = 'Departures';
      if (schTimeHeader) schTimeHeader.textContent = 'Scheduled Dep';
      if (expTimeHeader) expTimeHeader.textContent = 'Expected Dep';
    }

    // Filter trains that stop here
    let boardList = [];
    trains.forEach(t => {
      const stop = t.stops.find(s => s.code === station.code);
      if (stop) {
        // Enforce arrivals/departures mode bounds
        const isOrigin = t.stops[0]?.code === station.code;
        const isTerminus = t.stops[t.stops.length - 1]?.code === station.code;
        
        if (activeMode === 'arrivals' && isOrigin) return; // arrivals doesn't show originating
        if (activeMode === 'departures' && isTerminus) return; // departures doesn't show terminus

        boardList.push(enrichTrainStop(t, stop));
      }
    });

    // Apply Filters
    if (searchQuery) {
      boardList = boardList.filter(item => 
        item.trainNo.toLowerCase().includes(searchQuery) ||
        item.trainName.toLowerCase().includes(searchQuery) ||
        item.origin.toLowerCase().includes(searchQuery) ||
        item.destination.toLowerCase().includes(searchQuery)
      );
    }

    if (activePlatform !== 'all') {
      boardList = boardList.filter(item => String(item.platform) === activePlatform);
    }

    if (activeStatus !== 'all') {
      boardList = boardList.filter(item => item.status === activeStatus);
    }

    if (selectedCategories.size > 0) {
      boardList = boardList.filter(item => selectedCategories.has(item.type));
    }

    // Filter Time Window
    if (activeTimeWindow !== 'all') {
      boardList = boardList.filter(item => {
        const [h] = item.schTime.split(':').map(Number);
        if (activeTimeWindow === 'morning') return h >= 6 && h < 12;
        if (activeTimeWindow === 'afternoon') return h >= 12 && h < 17;
        if (activeTimeWindow === 'evening') return h >= 17 && h < 21;
        if (activeTimeWindow === 'night') return h >= 21 || h < 6;
        
        // simulated last/next hour window
        const nowHour = new Date().getHours();
        if (activeTimeWindow === 'lasthour') return h === (nowHour - 1 + 24) % 24;
        if (activeTimeWindow === 'nexthour') return h === (nowHour + 1) % 24;
        return true;
      });
    }

    // Sort by scheduled time
    boardList.sort((a, b) => a.schTime.localeCompare(b.schTime));

    // Render Table Rows
    const tbody = document.getElementById('boardTableBody');
    if (!tbody) return;

    if (boardList.length === 0) {
      if (activeMode === 'arrivals') {
        tbody.innerHTML = `
          <tr>
            <td colspan="10" class="text-center text-muted py-5">
              <strong class="text-secondary d-block mb-1">No arriving trains.</strong>
              <div class="small text-muted">Train schedules have not yet been added.</div>
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = `
          <tr>
            <td colspan="10" class="text-center text-muted py-5">
              <strong class="text-secondary d-block mb-1">No departing trains.</strong>
              <div class="small text-muted">Train schedules have not yet been been added.</div>
            </td>
          </tr>
        `;
      }
      return;
    }

    tbody.innerHTML = boardList.flatMap(train => {
      const isExpanded = expandedRows.has(train.trainNo);
      const statusBadge = getStatusBadge(train.status);
      const delayBadge = getDelayBadge(train.delayMin, train.status);

      const mainRow = `
        <tr class="board-main-row" style="cursor:pointer;" data-train-no="${escapeHtml(train.trainNo)}">
          <td><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainNo)}</a></td>
          <td><strong><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainName)}</a></strong></td>
          <td><a href="station-details.html?station=${train.originCode}" class="station-highlight">${escapeHtml(train.origin)}</a></td>
          <td><a href="station-details.html?station=${train.destinationCode}" class="station-highlight">${escapeHtml(train.destination)}</a></td>
          <td class="text-center fw-semibold">${escapeHtml(train.schTime)}</td>
          <td class="text-center mono-time fw-bold">${escapeHtml(train.expTime)}</td>
          <td class="text-end fw-bold text-primary">PF ${train.platform}</td>
          <td class="text-end">${delayBadge}</td>
          <td>${statusBadge}</td>
          <td><span class="badge bg-light text-muted border">${escapeHtml(train.type)}</span></td>
        </tr>
      `;

      if (!isExpanded) return [mainRow];

      // Inline expanded row details
      const expandedRow = `
        <tr class="table-light">
          <td colspan="10">
            <div class="expandable-details-card">
              <div class="row g-3">
                <div class="col-12 col-md-4">
                  <h4 class="h6 mb-2">Journey Details</h4>
                  <div class="small">
                    <div><strong>Origin:</strong> ${escapeHtml(train.origin)}</div>
                    <div><strong>Destination:</strong> ${escapeHtml(train.destination)}</div>
                    <div><strong>Train Type:</strong> ${escapeHtml(train.type)}</div>
                  </div>
                </div>
                <div class="col-12 col-md-4">
                  <h4 class="h6 mb-2">Platform Details</h4>
                  <div class="small">
                    <div><strong>Platform:</strong> Platform ${train.platform}</div>
                    <div class="mt-2"><strong>Coach composition preview:</strong></div>
                    <div class="d-flex flex-wrap gap-1 mt-1">
                      ${train.coachSummary.map(c => `<span class="badge bg-secondary text-white">${escapeHtml(c)}</span>`).join('')}
                    </div>
                  </div>
                </div>
                <div class="col-12 col-md-4 text-md-end">
                  <h4 class="h6 mb-2">Current Running Info</h4>
                  <div class="small mb-2">
                    <div><strong>Remaining Stops:</strong> 4 stations</div>
                    <div><strong>Electrification:</strong> Yes (Full track)</div>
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

    // Attach click listeners to trigger inline expansion
    tbody.querySelectorAll('.board-main-row').forEach(row => {
      row.addEventListener('click', (e) => {
        // Prevent expanding if clicked on hyperlink directly
        if (e.target.tagName === 'A') return;
        const no = row.dataset.trainNo;
        if (expandedRows.has(no)) {
          expandedRows.delete(no);
        } else {
          expandedRows.add(no);
        }
        renderLiveBoard();
      });
    });

    // Populate Sidebar Next 10 scheduled
    const nextList = document.getElementById('nextScheduledList');
    if (nextList) {
      const top10 = boardList.slice(0, 10);
      nextList.innerHTML = top10.map(item => `
        <div class="d-flex justify-content-between border-bottom pb-1 mb-1">
          <span><strong>${escapeHtml(item.schTime)}</strong> - ${escapeHtml(item.trainNo)}</span>
          <span class="text-primary font-weight-bold">PF ${item.platform}</span>
        </div>
      `).join('') || '<div class="text-muted text-center py-2">No upcoming services</div>';
    }

    // Populate Daily stats list
    const statsList = document.getElementById('boardOpStatsList');
    if (statsList) {
      const avgDelay = boardList.filter(i => i.delayMin > 0).reduce((sum, i) => sum + i.delayMin, 0);
      const onTimePct = boardList.length ? Math.round((boardList.filter(i => i.status === 'On Time').length / boardList.length) * 100) : 100;
      statsList.innerHTML = `
        <div class="d-flex justify-content-between mb-1"><strong>Avg Board Delay:</strong><span>${avgDelay ? Math.round(avgDelay / boardList.length) : 0} min</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>On-Time Pct:</strong><span>${onTimePct}%</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Cancelled Services:</strong><span>${boardList.filter(i => i.status === 'Cancelled').length}</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Busiest Time:</strong><span>09:00 - 11:00</span></div>
      `;
    }

    // Render Board overview cards
    const overviewGrid = document.getElementById('boardOverviewGrid');
    if (overviewGrid) {
      overviewGrid.innerHTML = `
        <div class="col-6 col-md-3">
          <div class="overview-card text-center p-2 h-100">
            <div class="overview-value">${boardList.length}</div>
            <div class="overview-label">Total Services Today</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="overview-card text-center p-2 h-100">
            <div class="overview-value text-danger">${boardList.filter(i => i.status === 'Delayed').length}</div>
            <div class="overview-label">Delayed Trains</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="overview-card text-center p-2 h-100">
            <div class="overview-value text-success">${boardList.filter(i => i.status === 'On Time').length}</div>
            <div class="overview-label">On-Time Trains</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="overview-card text-center p-2 h-100">
            <div class="overview-value text-muted">${boardList.filter(i => i.status === 'Cancelled').length}</div>
            <div class="overview-label">Cancelled Trains</div>
          </div>
        </div>
      `;
    }

    // Render Platform Occupancy tracks
    const occupancyGrid = document.getElementById('platformOccupancyGrid');
    if (occupancyGrid) {
      let occupancyHtml = '';
      for (let i = 1; i <= platformCount; i++) {
        // Find train mapped to platform
        const trainOnPlat = boardList.find(t => t.platform === i);
        occupancyHtml += `
          <div class="platform-occupancy-row">
            <div class="d-flex align-items-center gap-2">
              <div class="platform-badge-circle">${i}</div>
              <div>
                <strong>${trainOnPlat ? escapeHtml(trainOnPlat.trainName) : 'Track Clear / Empty'}</strong>
                <div class="text-muted small">${trainOnPlat ? `Service No: ${trainOnPlat.trainNo} (${trainOnPlat.type})` : 'No active stabling'}</div>
              </div>
            </div>
            <div class="text-end small">
              ${trainOnPlat ? `<span class="badge bg-primary text-white">${escapeHtml(trainOnPlat.schTime)}</span>` : '—'}
            </div>
          </div>
        `;
      }
      occupancyGrid.innerHTML = occupancyHtml;
    }
  }

  function getStatusBadge(status) {
    if (status === 'On Time') return '<span class="badge bg-success text-white">On Time</span>';
    if (status === 'Delayed') return '<span class="badge bg-danger text-white">Delayed</span>';
    if (status === 'Cancelled') return '<span class="badge bg-secondary text-white">Cancelled</span>';
    return '<span class="badge bg-warning text-dark">Rescheduled</span>';
  }

  function getDelayBadge(delay, status) {
    if (status === 'Cancelled') return '<span class="text-danger fw-bold">Cancelled</span>';
    if (delay > 0) return `<span class="text-danger fw-bold">+${delay} min</span>`;
    return '<span class="text-success fw-bold">On Time</span>';
  }

  // CSV Exporter hook
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    let boardList = [];
    trains.forEach(t => {
      const stop = t.stops.find(s => s.code === station.code);
      if (stop) boardList.push(enrichTrainStop(t, stop));
    });

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Train No,Train Name,Origin,Destination,Time,Platform,Status\n';
    
    boardList.forEach(item => {
      csvContent += `"${item.trainNo}","${item.trainName}","${item.origin}","${item.destination}","${item.schTime}","Platform ${item.platform}","${item.status}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MRRTS_Board_${station.code}_${activeMode}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  // Print function hook
  document.getElementById('printBtn')?.addEventListener('click', () => {
    window.print();
  });

  // Reset filter trigger
  document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
    document.getElementById('boardFilterForm').reset();
    searchQuery = '';
    activeTimeWindow = 'all';
    activePlatform = 'all';
    activeStatus = 'all';
    selectedCategories.clear();
    document.querySelectorAll('.filter-cat-chk').forEach(c => { c.checked = false; });
    renderLiveBoard();
  });

  // Setup form filter triggers
  document.getElementById('boardSearchInput')?.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase();
    renderLiveBoard();
  });

  document.getElementById('timeFilterSelect')?.addEventListener('change', (e) => {
    activeTimeWindow = e.target.value;
    renderLiveBoard();
  });

  document.getElementById('platformFilterSelect')?.addEventListener('change', (e) => {
    activePlatform = e.target.value;
    renderLiveBoard();
  });

  document.getElementById('statusFilterSelect')?.addEventListener('change', (e) => {
    activeStatus = e.target.value;
    renderLiveBoard();
  });

  // Mode button toggle triggers
  const arrBtn = document.getElementById('toggleArrivalsBtn');
  const depBtn = document.getElementById('toggleDeparturesBtn');

  arrBtn?.addEventListener('click', () => {
    activeMode = 'arrivals';
    arrBtn.classList.add('active');
    depBtn.classList.remove('active');
    expandedRows.clear();
    renderLiveBoard();
  });

  depBtn?.addEventListener('click', () => {
    activeMode = 'departures';
    depBtn.classList.add('active');
    arrBtn.classList.remove('active');
    expandedRows.clear();
    renderLiveBoard();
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
      <a class="tool-card text-start py-2" href="timetable.html?train=${dataset[0]?.trainNo || '12006'}" style="display:none;">Complete Timetable Schedule</a>
      <a class="tool-card text-start py-2" href="station-details.html?station=${station.code}">Station Info</a>
      <a class="tool-card text-start py-2" href="coach-composition.html?train=${dataset[0]?.trainNo || '12006'}">Coach Composition</a>
    `;
  }

  // Initialize page load
  renderLiveBoard();
}
