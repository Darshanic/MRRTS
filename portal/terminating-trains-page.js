import { stations, trains, days } from './data-module.js';
import { escapeHtml } from './utils.js';

export function initTerminatingTrainsPage() {
  const params = new URLSearchParams(window.location.search);
  const stationCode = params.get('station') || stations[0]?.code;
  const station = stations.find(s => s.code === stationCode) || stations[0];

  // Filters State
  let searchQuery = '';
  let activeTimeRange = 'all';
  let activeOriginQuery = '';
  let activePlatform = 'all';
  let activeSort = 'schTime';
  let activeHourFilter = null; // timeline selector
  let selectedCategories = new Set();
  let expandedRows = new Set();

  if (!station) {
    document.getElementById('terminatingMain').innerHTML = `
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
        renderTerminatingGrid();
      });
    });
  }

  // Find trains terminating at this station (sequence_number == maximum sequence)
  // In data.js dataset, stops[stops.length-1] defines the destination station.
  function getTerminatingDataset() {
    const list = [];
    trains.forEach(t => {
      const lastStop = t.stops[t.stops.length - 1];
      if (lastStop && lastStop.code === station.code) {
        // Enforce simulated platform and delayed variables
        const seed = Number(t.trainNo) % 100;
        let delayMin = 0;
        let status = 'On Time';
        let arrivalStatus = 'Arrived';

        if (seed < 4) {
          status = 'Cancelled';
          arrivalStatus = 'Cancelled';
        } else if (seed < 12) {
          status = 'Delayed';
          delayMin = 15 + (seed % 3) * 15;
          arrivalStatus = 'Delayed';
        } else if (seed < 25) {
          arrivalStatus = 'Approaching';
        }

        // Post-Arrival statuses (simulated operations)
        let cleaningStatus = 'Completed';
        let rakeStatus = 'Rake Sent to Yard';
        if (arrivalStatus === 'Approaching') {
          cleaningStatus = 'Pending';
          rakeStatus = 'Awaiting Platform Arrival';
        } else if (seed % 3 === 0) {
          cleaningStatus = 'Active';
          rakeStatus = 'Rake Sent to Yard';
        } else if (seed % 4 === 0) {
          cleaningStatus = 'Completed';
          rakeStatus = 'Next Service: 12007 (Shatabdi)';
        }

        list.push({
          trainNo: t.trainNo,
          trainName: t.trainName,
          type: t.type,
          origin: t.origin,
          originCode: t.originCode,
          destination: t.destination,
          destinationCode: t.destinationCode,
          arrival: lastStop.arrival,
          platform: (Number(t.trainNo) % platformCount) + 1,
          distanceKm: t.distanceKm || 139,
          journeyTime: t.journeyTime || '2h 15m',
          journeyMinutes: t.journeyMinutes || 135,
          averageSpeed: t.averageSpeed || 62,
          runningDays: 'Daily',
          status,
          delayMin,
          arrivalStatus,
          cleaningStatus,
          rakeStatus,
          stops: t.stops,
          coachSummary: t.coachSummary || ['GS', 'GS'],
          facilities: t.facilities || []
        });
      }
    });
    return list;
  }

  const dataset = getTerminatingDataset();

  // Render Daily Arrival Timeline List
  function renderTimelineList() {
    const timelineEl = document.getElementById('timelineHourGrid');
    if (!timelineEl) return;

    // Group arrivals by hour
    const hourGroups = {};
    dataset.forEach(train => {
      const [h] = train.arrival.split(':').map(Number);
      if (!hourGroups[h]) hourGroups[h] = [];
      hourGroups[h].push(train);
    });

    const sortedHours = Object.keys(hourGroups).map(Number).sort((a, b) => a - b);

    let html = '';
    sortedHours.forEach(h => {
      const trainsList = hourGroups[h];
      const activeClass = activeHourFilter === h ? 'active-hour' : '';
      const hourStr = `${String(h).padStart(2, '0')}:00`;
      html += `
        <div class="timeline-hour-block ${activeClass}" data-hour="${h}">
          <div class="timeline-hour-badge">${hourStr}</div>
          <div class="small fw-semibold text-truncate">
            ${trainsList.map(t => escapeHtml(t.trainNo)).join(', ')} (${trainsList.length})
          </div>
        </div>
      `;
    });

    timelineEl.innerHTML = html || '<div class="text-muted text-center py-2">No timeline arrivals scheduled</div>';

    // Timeline block filter trigger
    timelineEl.querySelectorAll('.timeline-hour-block').forEach(block => {
      block.addEventListener('click', () => {
        const hour = Number(block.dataset.hour);
        if (activeHourFilter === hour) {
          activeHourFilter = null;
          document.getElementById('timelineFilterResetBadge').style.display = 'none';
        } else {
          activeHourFilter = hour;
          document.getElementById('timelineFilterResetBadge').style.display = 'inline-block';
        }
        renderTimelineList();
        renderTerminatingGrid();
      });
    });
  }

  document.getElementById('timelineFilterResetBadge')?.addEventListener('click', () => {
    activeHourFilter = null;
    document.getElementById('timelineFilterResetBadge').style.display = 'none';
    renderTimelineList();
    renderTerminatingGrid();
  });

  // Filter and sort the main grid
  function renderTerminatingGrid() {
    let list = [...dataset];

    // Search query
    if (searchQuery) {
      list = list.filter(item => 
        item.trainNo.toLowerCase().includes(searchQuery) ||
        item.trainName.toLowerCase().includes(searchQuery) ||
        item.origin.toLowerCase().includes(searchQuery)
      );
    }

    // Arrival time window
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

    // Origin filter query
    if (activeOriginQuery) {
      list = list.filter(item => item.origin.toLowerCase().includes(activeOriginQuery) || item.originCode.toLowerCase().includes(activeOriginQuery));
    }

    // Platform filter
    if (activePlatform !== 'all') {
      list = list.filter(item => String(item.platform) === activePlatform);
    }

    // Hour bar selector filter
    if (activeHourFilter !== null) {
      list = list.filter(item => {
        const [h] = item.arrival.split(':').map(Number);
        return h === activeHourFilter;
      });
    }

    // Category filter checklist
    if (selectedCategories.size > 0) {
      list = list.filter(item => selectedCategories.has(item.type));
    }

    // Sorting
    list.sort((a, b) => {
      if (activeSort === 'schTime') return a.arrival.localeCompare(b.arrival);
      if (activeSort === 'trainNo') return a.trainNo.localeCompare(b.trainNo);
      if (activeSort === 'trainName') return a.trainName.localeCompare(b.trainName);
      if (activeSort === 'distanceKm') return b.distanceKm - a.distanceKm;
      if (activeSort === 'journeyMinutes') return a.journeyMinutes - b.journeyMinutes;
      return 0;
    });

    // Render Table Rows
    const tbody = document.getElementById('boardTableBody');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="11" class="text-center text-muted py-5">
            <strong class="text-secondary d-block mb-1">No terminating trains.</strong>
            <div class="small text-muted">No train services have been created yet.</div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.flatMap(train => {
      const isExpanded = expandedRows.has(train.trainNo);
      const statusBadge = train.status === 'On Time' ? 
        '<span class="badge bg-success text-white">On Time</span>' : 
        '<span class="badge bg-danger text-white">Delayed</span>';

      const mainRow = `
        <tr class="board-main-row" style="cursor:pointer;" data-train-no="${escapeHtml(train.trainNo)}">
          <td><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainNo)}</a></td>
          <td><strong><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainName)}</a></strong></td>
          <td><span class="badge text-bg-light border">${escapeHtml(train.type)}</span></td>
          <td><a href="station-details.html?station=${train.originCode}" class="station-highlight">${escapeHtml(train.origin)}</a></td>
          <td class="text-center fw-bold text-success">${escapeHtml(train.arrival)}</td>
          <td class="text-end text-primary fw-bold">PF ${train.platform}</td>
          <td class="text-end">${train.distanceKm} km</td>
          <td class="text-end">${escapeHtml(train.journeyTime)}</td>
          <td class="text-end">${train.averageSpeed} km/h</td>
          <td>${escapeHtml(train.runningDays)}</td>
          <td>${statusBadge}</td>
        </tr>
      `;

      if (!isExpanded) return [mainRow];

      // Expanded inline row details
      const cleanLabel = getOpsStatusClass(train.cleaningStatus);
      const expandedRow = `
        <tr class="table-light">
          <td colspan="11">
            <div class="expandable-details-card">
              <div class="row g-3">
                <div class="col-12 col-md-4">
                  <h4 class="h6 mb-2">Post-Arrival Operations</h4>
                  <div class="small">
                    <div><strong>Arrival Status:</strong> <span class="badge bg-primary text-white">${escapeHtml(train.arrivalStatus)}</span></div>
                    <div><strong>Yard Cleaning:</strong> <span class="ops-badge ${cleanLabel}">${escapeHtml(train.cleaningStatus)}</span></div>
                    <div><strong>Rake Movement:</strong> ${escapeHtml(train.rakeStatus)}</div>
                  </div>
                </div>
                <div class="col-12 col-md-4">
                  <h4 class="h6 mb-2">Locomotive Decoupling</h4>
                  <div class="small">
                    <div><strong>Loco Traction:</strong> WAP-7 (Electric)</div>
                    <div><strong>Loco Shed:</strong> Erode (ED) / Royapuram (RPM)</div>
                    <div><strong>Max Speed:</strong> 130 km/h</div>
                  </div>
                </div>
                <div class="col-12 col-md-4 text-md-end">
                  <h4 class="h6 mb-2">Coach Layout Outline</h4>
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

    // Row expansion click listener
    tbody.querySelectorAll('.board-main-row').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.tagName === 'A') return;
        const no = row.dataset.trainNo;
        if (expandedRows.has(no)) {
          expandedRows.delete(no);
        } else {
          expandedRows.add(no);
        }
        renderTerminatingGrid();
      });
    });

    // Populate Platform yard table
    const yardBody = document.getElementById('platformYardBody');
    if (yardBody) {
      yardBody.innerHTML = list.slice(0, 5).map(train => {
        const cleanLabel = getOpsStatusClass(train.cleaningStatus);
        return `
          <tr>
            <td><strong>Platform ${train.platform}</strong></td>
            <td><strong>${escapeHtml(train.trainNo)}</strong> · ${escapeHtml(train.trainName)}</td>
            <td class="mono-time">${escapeHtml(train.arrival)}</td>
            <td><span class="ops-badge ${cleanLabel}">${escapeHtml(train.cleaningStatus)}</span></td>
            <td><strong>${escapeHtml(train.rakeStatus)}</strong></td>
          </tr>
        `;
      }).join('') || '<tr><td colspan="5" class="text-center text-muted">No yard movements stabled</td></tr>';
    }
  }

  function getOpsStatusClass(status) {
    if (status === 'Completed') return 'ops-completed';
    if (status === 'Active') return 'ops-active';
    return 'ops-pending';
  }

  // Calculate Overview Stats Card
  function calculateOverviewStats() {
    const grid = document.getElementById('terminatingOverviewGrid');
    if (!grid) return;

    const totalCount = dataset.length;
    const weeklyCount = totalCount * 7;
    const superfast = dataset.filter(t => t.type === 'Superfast').length;
    const express = dataset.filter(t => t.type === 'Express').length;
    const local = dataset.filter(t => t.type === 'Local').length;

    // Earliest and latest arrivals
    let earliest = '—', latest = '—';
    if (totalCount > 0) {
      const sorted = [...dataset].sort((a, b) => a.arrival.localeCompare(b.arrival));
      earliest = sorted[0].arrival;
      latest = sorted[sorted.length - 1].arrival;
    }

    const stats = [
      ['Total Terminating', totalCount],
      ['Weekly Services', weeklyCount],
      ['Superfast Express', superfast],
      ['Express / Mail', express],
      ['Local / Passenger', local],
      ['Earliest Arrival', earliest],
      ['Latest Arrival', latest]
    ];

    grid.innerHTML = stats.map(([lbl, val]) => `
      <div class="col-6 col-md-3 col-xl-2">
        <div class="overview-card text-center p-2 h-100">
          <div class="overview-value" style="font-size:1.15rem;">${escapeHtml(String(val))}</div>
          <div class="overview-label" style="font-size:0.68rem;">${escapeHtml(lbl)}</div>
        </div>
      </div>
    `).join('');

    // Arrival Statistics List
    const arrList = document.getElementById('arrivalStatsList');
    if (arrList) {
      let maxDist = 0, minDist = 9999, avgDist = 0;
      dataset.forEach(t => {
        if (t.distanceKm > maxDist) maxDist = t.distanceKm;
        if (t.distanceKm < minDist) minDist = t.distanceKm;
        avgDist += t.distanceKm;
      });
      avgDist = totalCount ? Math.round(avgDist / totalCount) : 0;
      arrList.innerHTML = `
        <div class="d-flex justify-content-between mb-1"><strong>Longest Route:</strong><span>${maxDist} km</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Shortest Route:</strong><span>${minDist === 9999 ? 0 : minDist} km</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Average Distance:</strong><span>${avgDist} km</span></div>
      `;
    }
  }

  // CSV Exporter
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Train No,Train Name,Category,Origin,Arrival,Platform,Distance\n';
    
    dataset.forEach(item => {
      csvContent += `"${item.trainNo}","${item.trainName}","${item.type}","${item.origin}","${item.arrival}","Platform ${item.platform}","${item.distanceKm} km"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MRRTS_Terminating_Trains_${station.code}.csv`);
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
    document.getElementById('terminatingFilterForm').reset();
    searchQuery = '';
    activeTimeRange = 'all';
    activeOriginQuery = '';
    activePlatform = 'all';
    activeSort = 'schTime';
    activeHourFilter = null;
    selectedCategories.clear();
    document.querySelectorAll('.filter-cat-chk').forEach(c => { c.checked = false; });
    document.getElementById('timelineFilterResetBadge').style.display = 'none';
    renderTimelineList();
    renderTerminatingGrid();
  });

  // Form input listeners
  document.getElementById('terminatingSearchInput')?.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase();
    renderTerminatingGrid();
  });

  document.getElementById('timeRangeSelect')?.addEventListener('change', (e) => {
    activeTimeRange = e.target.value;
    renderTerminatingGrid();
  });

  document.getElementById('originFilterInput')?.addEventListener('input', (e) => {
    activeOriginQuery = e.target.value.toLowerCase();
    renderTerminatingGrid();
  });

  document.getElementById('platformSelect')?.addEventListener('change', (e) => {
    activePlatform = e.target.value;
    renderTerminatingGrid();
  });

  document.getElementById('sortSelect')?.addEventListener('change', (e) => {
    activeSort = e.target.value;
    renderTerminatingGrid();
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

  // Initialize
  calculateOverviewStats();
  renderTimelineList();
  renderTerminatingGrid();
}
