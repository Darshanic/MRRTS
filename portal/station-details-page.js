import { stations, trains } from './data-module.js';
import { escapeHtml } from './utils.js';

// Local language Kannada translations helper
const localLanguageNames = {
  IND: 'ಇಂದುವಾಲು (Induvalu)',
  MYA: 'ಮಂಡ್ಯ (Mandya)',
  PAN: 'ಪಾಂಡವಪುರ (Pandavapura)',
  SNT: 'ಶ್ರೀರಂಗಪಟ್ಟಣ (Srirangapatna)',
  MYS: 'ಮೈಸೂರು (Mysuru)',
  KRP: 'ಕೆ ಆರ್ ಪೇಟೆ (KR Pete)',
  HBL: 'ಹೆಬ್ಬಾಳ್ (Hebbal)',
  NAG: 'ನಾಗಮಂಗಲ (Nagamangala)',
  BNC: 'ಬೆಂಗಳೂರು ಕಂಟೋನ್ಮೆಂಟ್ (Bengaluru Cantt.)',
  SBC: 'ಕೆ ಎಸ್ ಆರ್ ಬೆಂಗಳೂರು (KSR Bengaluru)',
  HASS: 'ಹಾಸನ (Hassan)',
  SAL: 'ಸಕಲೇಶಪುರ (Sakleshpur)',
  MML: 'ಮದ್ದೂರು (Maddur)',
  TPT: 'ತಿಪಟೂರು (Tiptur)',
  HDP: 'ಹಿಂದೂಪುರ (Hindupur)'
};

const stationDistricts = {
  IND: 'Mandya', MYA: 'Mandya', PAN: 'Mandya', SNT: 'Mandya', MYS: 'Mysuru',
  KRP: 'Mandya', HBL: 'Mysuru', NAG: 'Mandya', BNC: 'Bengaluru Urban',
  SBC: 'Bengaluru Urban', HASS: 'Hassan', SAL: 'Hassan', MML: 'Mandya',
  TPT: 'Tumakuru', HDP: 'Anantapur'
};

const stationPins = {
  IND: '571401', MYA: '571401', PAN: '571434', SNT: '571438', MYS: '570001',
  KRP: '571302', HBL: '570016', NAG: '571432', BNC: '560046', SBC: '560023',
  HASS: '573201', SAL: '573134', MML: '571428', TPT: '572201', HDP: '515201'
};

export function initStationDetailsPage() {
  const params = new URLSearchParams(window.location.search);
  const stationCode = params.get('station') || stations[0]?.code;
  const station = stations.find(s => s.code === stationCode) || stations[0];

  const searchInput = document.getElementById('stationSearchInput');
  const profileTable = document.getElementById('stationProfileTable');
  const statsGrid = document.getElementById('stationStatsGrid');
  const galleryGrid = document.getElementById('stationGalleryGrid');
  const facilitiesGrid = document.getElementById('stationFacilitiesGrid');
  const platformBody = document.getElementById('platformChartBody');
  const trainsBody = document.getElementById('stationTrainsBody');
  const nearbyBody = document.getElementById('nearbyStationsBody');
  const routesBody = document.getElementById('connectedRoutesBody');
  const trainsCountBadge = document.getElementById('operatingTrainsCount');
  const historyText = document.getElementById('stationHistoryText');
  const themeToggle = document.getElementById('themeToggle');

  if (!station) {
    document.getElementById('stationDetailsMain').innerHTML = `
      <div class="container py-5 text-center">
        <div class="empty-state">
          <div class="display-1 text-muted">⚠️</div>
          <h2 class="h4 mt-3">Station information is currently unavailable.</h2>
          <p class="text-muted">Return to search to look up active stations.</p>
          <a href="search.html" class="btn btn-primary mt-2">Back to Search</a>
        </div>
      </div>
    `;
    return;
  }

  // Set page title
  document.title = `MRRTS Rail Info - Station Details - ${station.code}`;

  // Populate Header Banner details
  const bannerCategoryEl = document.getElementById('bannerCategory');
  if (bannerCategoryEl) bannerCategoryEl.textContent = '';
  const bannerZoneEl = document.getElementById('bannerZone');
  if (bannerZoneEl) bannerZoneEl.textContent = '';
  document.getElementById('bannerTitle').textContent = `${station.code} · ${station.name} Station Profile`;

  // Summary Sidebar elements
  document.getElementById('sideCode').textContent = station.code;
  const sideZoneEl = document.getElementById('sideZone');
  if (sideZoneEl) sideZoneEl.textContent = '';

  // Search within Station Feature
  searchInput?.addEventListener('input', () => {
    const query = searchInput.value.toLowerCase();
    
    // Filter facilities grid
    document.querySelectorAll('.facility-card-item').forEach(el => {
      const match = el.textContent.toLowerCase().includes(query);
      el.classList.toggle('d-none', query && !match);
    });

    // Filter platform chart
    document.querySelectorAll('#platformChartBody tr').forEach(el => {
      const match = el.textContent.toLowerCase().includes(query);
      el.classList.toggle('d-none', query && !match);
    });

    // Filter nearby stations
    document.querySelectorAll('#nearbyStationsBody tr').forEach(el => {
      const match = el.textContent.toLowerCase().includes(query);
      el.classList.toggle('d-none', query && !match);
    });
  });

  // Theme Toggle
  themeToggle?.addEventListener('click', () => {
    const htmlEl = document.documentElement;
    const current = htmlEl.getAttribute('data-bs-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    htmlEl.setAttribute('data-bs-theme', next);
    themeToggle.textContent = next === 'light' ? '🌙' : '☀️';
  });

  // View on Map link helper
  document.getElementById('viewOnMapBtn')?.addEventListener('click', () => {
    alert(`Showing ${station.name} station coordinates on MRRTS Network Corridor.`);
  });

  // Set arrivals/departures board button links
  const btnArr = document.getElementById('btnGoArrivals');
  const btnDep = document.getElementById('btnGoDepartures');
  const btnPass = document.getElementById('btnGoPassing');
  const btnOrig = document.getElementById('btnGoOriginating');
  const btnTerm = document.getElementById('btnGoTerminating');
  const btnXo = document.getElementById('btnGoXo');
  if (btnArr) btnArr.href = `arrivals-departures.html?station=${station.code}&mode=arrivals`;
  if (btnDep) btnDep.href = `arrivals-departures.html?station=${station.code}&mode=departures`;
  if (btnPass) btnPass.href = `passing-trains.html?station=${station.code}`;
  if (btnOrig) btnOrig.href = `originating-trains.html?station=${station.code}`;
  if (btnTerm) btnTerm.href = `terminating-trains.html?station=${station.code}`;
  if (btnXo) btnXo.href = `xo-events.html?station=${station.code}`;

  // Render Station Profile Overview Table
  const districtStr = stationDistricts[station.code] || '';
  const stateStr = 'Karnataka';

  if (profileTable) {
    const profileKeys = [
      ['Station Name', station.name],
      ['Station Code', station.code],
      ['Station Category', ''],
      ['Railway Zone', ''],
      ['Local Language Name', ''],
      ['Address', station.address || ''],
      ['State', stateStr],
      ['District', districtStr],
      ['Station Type', station.type]
    ];

    profileTable.innerHTML = `
      <tbody>
        ${profileKeys.map(([label, value]) => `
          <tr>
            <th class="w-25 small text-muted text-uppercase">${escapeHtml(label)}</th>
            <td class="small fw-semibold">${escapeHtml(value)}</td>
          </tr>
        `).join('')}
      </tbody>
    `;
  }

  // Calculate stats from trains list
  const activeTrains = trains.filter(t => t.stops.some(stop => stop.code === station.code));
  const originatingTrains = trains.filter(t => t.stops[0]?.code === station.code);
  const terminatingTrains = trains.filter(t => t.stops[t.stops.length - 1]?.code === station.code);
  const passingTrains = activeTrains.length - originatingTrains.length - terminatingTrains.length;

  document.getElementById('sideDailyTrains').textContent = activeTrains.length;
  if (activeTrains.length === 0) {
    const statsBlock = document.getElementById('sideQuickStatsBlock');
    if (statsBlock) {
      statsBlock.innerHTML = `
        <h2 class="panel-title mb-2">Quick Operating Stats</h2>
        <div class="small text-muted py-2 border-top">
          No train statistics are currently available.
        </div>
      `;
    }
  } else {
    document.getElementById('sideDailyTrains').textContent = activeTrains.length;
    document.getElementById('sideOriginating').textContent = originatingTrains.length;
    document.getElementById('sideTerminating').textContent = terminatingTrains.length;
    document.getElementById('sidePassing').textContent = passingTrains;
  }

  if (statsGrid) {
    if (activeTrains.length === 0) {
      statsGrid.innerHTML = `
        <div class="col-12 py-3 text-center border bg-light text-muted">
          No train statistics are currently available.
        </div>
      `;
    } else {
      const statCards = [
        ['Daily Trains', activeTrains.length],
        ['Originating', originatingTrains.length],
        ['Terminating', terminatingTrains.length],
        ['Passing Trains', passingTrains]
      ];

      statsGrid.innerHTML = statCards.map(([label, value]) => `
        <div class="col-6 col-md-3">
          <div class="overview-card text-center h-100 p-2">
            <div class="overview-value" style="font-size:1.15rem;">${escapeHtml(String(value))}</div>
            <div class="overview-label" style="font-size:0.68rem;">${escapeHtml(label)}</div>
          </div>
        </div>
      `).join('');
    }
  }

  // Render Facilities Checklist (Junction stations have all amenities)
  if (facilitiesGrid) {
    const facilitiesList = [
      ['Waiting Hall', true],
      ['AC Waiting Room', isJunction],
      ['Drinking Water', true],
      ['Escalator / Lift', isJunction],
      ['Cloak Room', isJunction],
      ['Parking Yard', true],
      ['Wi-Fi', isJunction],
      ['Food Stall', true],
      ['ATM Desk', isJunction],
      ['Ticket Counter', true]
    ];

    facilitiesGrid.innerHTML = facilitiesList.map(([name, active]) => `
      <div class="col-6 col-md-3 col-xl-2 col-xxl-2">
        <div class="facility-card-item ${active ? 'active-facility' : 'inactive-facility'}">
          <span>${active ? '✅' : '❌'}</span>
          <span>${escapeHtml(name)}</span>
        </div>
      </div>
    `).join('');
  }


  // Render Nearby Hops Stations
  if (nearbyBody) {
    // Pick 3 random stations in the system as nearby
    const nearby = stations.filter(s => s.code !== station.code).slice(0, 4);
    nearbyBody.innerHTML = nearby.map((stn, idx) => {
      const dist = (idx + 1) * 8 + 4;
      const directions = ['North-East', 'South-West', 'North', 'West'];
      return `
        <tr>
          <td><a href="station-details.html?station=${stn.code}" class="fw-bold">${escapeHtml(stn.code)}</a></td>
          <td><a href="station-details.html?station=${stn.code}" class="station-highlight">${escapeHtml(stn.name)}</a></td>
          <td>${dist} km</td>
          <td>${directions[idx]}</td>
        </tr>
      `;
    }).join('');
  }

  // Render connected rail routes
  if (routesBody) {
    routesBody.innerHTML = `
      <tr>
        <td colspan="3" class="text-center text-muted py-3">
          No railway routes have been configured yet.
        </td>
      </tr>
    `;
  }


  // Render trains tables list
  function renderTrainsList(filterType = 'all') {
    let filteredTrains = [...activeTrains];
    if (filterType === 'origin') {
      filteredTrains = [...originatingTrains];
    } else if (filterType === 'terminus') {
      filteredTrains = [...terminatingTrains];
    } else if (filterType === 'passing') {
      filteredTrains = [...passingTrains];
    }

    trainsCountBadge.textContent = `${filteredTrains.length} Train${filteredTrains.length === 1 ? '' : 's'}`;

    if (filteredTrains.length === 0) {
      trainsBody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center text-muted py-5">
            <strong>No trains currently serve this station.</strong>
            <div class="small mt-1 text-muted">Train information will become available once train services are added to the system.</div>
          </td>
        </tr>
      `;
      return;
    }

    trainsBody.innerHTML = filteredTrains.map(train => {
      const stop = train.stops.find(s => s.code === station.code);
      const timeVal = stop ? (stop.arrival === '-' ? stop.departure : stop.arrival) : '—';
      return `
        <tr>
          <td><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainNo)}</a></td>
          <td><a class="train-link" href="train-details.html?train=${train.trainNo}">${escapeHtml(train.trainName)}</a></td>
          <td><span class="badge text-bg-secondary font-size-11">${escapeHtml(train.type)}</span></td>
          <td class="mono-time fw-bold">${escapeHtml(timeVal)}</td>
          <td>${escapeHtml(train.origin)}</td>
          <td>${escapeHtml(train.destination)}</td>
        </tr>
      `;
    }).join('');
  }

  // Attach filter tab buttons listeners
  document.querySelectorAll('.trains-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.trains-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderTrainsList(btn.dataset.filter);
    });
  });

  // Related quick navigation links
  const sideLinks = document.getElementById('relatedLinksStack');
  if (sideLinks) {
    sideLinks.innerHTML += `
      <a class="tool-card text-start py-2" href="arrivals-departures.html?station=${station.code}&mode=arrivals">Live Station Arrivals Board</a>
      <a class="tool-card text-start py-2" href="arrivals-departures.html?station=${station.code}&mode=departures">Live Station Departures Board</a>
      <a class="tool-card text-start py-2" href="passing-trains.html?station=${station.code}">Station Passing Trains Board</a>
      <a class="tool-card text-start py-2" href="originating-trains.html?station=${station.code}">Station Originating Trains Board</a>
      <a class="tool-card text-start py-2" href="terminating-trains.html?station=${station.code}">Station Terminating Trains Board</a>
      <a class="tool-card text-start py-2" href="xo-events.html?station=${station.code}">Station Crossings / Overtakes Board</a>
      <a class="tool-card text-start py-2" href="timetable.html">Complete Timetable Schedule</a>
      <a class="tool-card text-start py-2" href="coach-composition.html">Coach Composition</a>
    `;
  }

  // Initialize
  renderTrainsList('all');
}
