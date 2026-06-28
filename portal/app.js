const themeToggle = document.getElementById('themeToggle');
const htmlEl = document.documentElement;

const sampleStatus = [
  { title: 'Train 12413 delayed by 18 min', meta: 'Mandya to Mysuru corridor', badge: 'Delayed' },
  { title: 'Train 12007 running on time', meta: 'Daily service', badge: 'On time' },
  { title: 'Special service added for holiday traffic', meta: 'Weekend operations', badge: 'Special' },
  { title: 'Train 14012 diverted via Pandavapura', meta: 'Operational advisory', badge: 'Diverted' },
];

const sampleNews = [
  { title: 'Railway station upgrading work to begin next week', meta: 'Infrastructure · 2026-06-28' },
  { title: 'New passenger amenity package announced', meta: 'Announcements · 2026-06-27' },
  { title: 'Timetable revision for festival specials', meta: 'Operations · 2026-06-26' },
];

const sampleCommunity = [
  { title: 'Best times to travel on the Mandya corridor', meta: 'Travel tip · 14 replies' },
  { title: 'Photo walk: station architecture and platform views', meta: 'Forum thread · 28 replies' },
  { title: 'How to read timetable X/O markers', meta: 'Guide · 9 replies' },
];

const featuredTrains = [
  { no: '12006', name: 'Induvalu - Melukote Shatabdi', origin: 'Induvalu', destination: 'Melukote', duration: '02h 18m', distance: '117 km', days: 'Daily', type: 'Shatabdi' },
  { no: '14009', name: 'Induvalu - KR Pete Rajdhani', origin: 'Induvalu', destination: 'KR Pete', duration: '01h 42m', distance: '83 km', days: 'Mon-Sat', type: 'Rajdhani' },
  { no: '11001', name: 'Mandya - Mysuru Duronto', origin: 'Mandya', destination: 'Mysuru', duration: '00h 54m', distance: '42 km', days: 'Daily', type: 'Express' },
  { no: '20114', name: 'Mandya Local', origin: 'Mandya', destination: 'Mysuru', duration: '01h 11m', distance: '31 km', days: 'Daily', type: 'Local' },
];

const popularStations = [
  { code: 'MYA', name: 'Mandya', city: 'Mandya', zone: 'South Western', trains: 124 },
  { code: 'MYS', name: 'Mysuru', city: 'Mysuru', zone: 'South Western', trains: 138 },
  { code: 'PDM', name: 'Pandavapura', city: 'Pandavapura', zone: 'South Western', trains: 72 },
  { code: 'SBC', name: 'Srirangapatna', city: 'Srirangapatna', zone: 'South Western', trains: 66 },
  { code: 'KRS', name: 'K R S', city: 'Mysuru', zone: 'South Western', trains: 44 },
];

const timetableRows = [
  { no: 1, track: 'A', code: 'MYA', station: 'Mandya', xo: 'O', note: 'Origin', arr: '-', dep: '06:10', halt: '-', platform: '1', day: 1, dist: 0, speed: '-', elev: 678, zone: 'SWR', addr: 'Mandya, Karnataka' },
  { separator: true, text: '12 Intermediate Stations · Running Time: 1h 28m' },
  { no: 2, track: 'A', code: 'PAN', station: 'Pandavapura', xo: 'X', note: 'Stop', arr: '06:31', dep: '06:33', halt: '02m', platform: '2', day: 1, dist: 18, speed: 52, elev: 701, zone: 'SWR', addr: 'Pandavapura, Karnataka' },
  { no: 3, track: 'B', code: 'SNT', station: 'Srirangapatna', xo: 'O', note: 'Short halt', arr: '06:51', dep: '06:53', halt: '02m', platform: '1', day: 1, dist: 34, speed: 58, elev: 680, zone: 'SWR', addr: 'Srirangapatna, Karnataka' },
  { separator: true, text: '7 Intermediate Stations · Running Time: 0h 36m' },
  { no: 4, track: 'B', code: 'MYS', station: 'Mysuru', xo: 'O', note: 'Destination', arr: '07:02', dep: '-', halt: '-', platform: '3', day: 1, dist: 42, speed: 42, elev: 763, zone: 'SWR', addr: 'Mysuru, Karnataka' },
];

const toolItems = [
  'Seat Availability',
  'Fare Calculator',
  'Coach Position',
  'Platform Information',
  'Train Composition',
  'PNR Lookup',
];

const helpItems = [
  'How to search trains between two stations',
  'How to read X/O marks in timetable rows',
  'How to check availability and fare details',
  'How to use live running status',
];

function renderList(containerId, items, template) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = items.map(template).join('');
}

function renderApp() {
  renderList('statusFeed', sampleStatus, item => `
    <article class="status-item">
      <div class="status-top">
        <div class="status-title">${item.title}</div>
        <span class="badge text-bg-primary status-badge">${item.badge}</span>
      </div>
      <div class="status-meta">${item.meta}</div>
    </article>
  `);

  renderList('newsList', sampleNews, item => `
    <article class="news-item">
      <div class="news-top">
        <div class="news-title">${item.title}</div>
      </div>
      <div class="news-meta">${item.meta}</div>
    </article>
  `);

  renderList('communityList', sampleCommunity, item => `
    <article class="community-item">
      <div class="community-top">
        <div class="community-title">${item.title}</div>
      </div>
      <div class="community-meta">${item.meta}</div>
    </article>
  `);

  const featuredEl = document.getElementById('featuredTrains');
  if (featuredEl) {
    featuredEl.innerHTML = featuredTrains.map(train => `
      <div class="col-12 col-md-6 col-xxl-3">
        <article class="panel-block h-100">
          <div class="d-flex justify-content-between gap-2 mb-2">
            <div>
              <div class="fw-bold">${train.no}</div>
              <div class="portal-muted small">${train.name}</div>
            </div>
            <span class="badge text-bg-secondary">${train.type}</span>
          </div>
          <div class="small mb-1"><strong>Origin:</strong> ${train.origin}</div>
          <div class="small mb-1"><strong>Destination:</strong> ${train.destination}</div>
          <div class="small mb-1"><strong>Duration:</strong> ${train.duration}</div>
          <div class="small mb-1"><strong>Distance:</strong> ${train.distance}</div>
          <div class="small mb-1"><strong>Running days:</strong> ${train.days}</div>
        </article>
      </div>
    `).join('');
  }

  const popularEl = document.getElementById('popularStations');
  if (popularEl) {
    popularEl.innerHTML = popularStations.map(stn => `
      <tr>
        <td>${stn.code}</td>
        <td class="station-highlight">${stn.name}</td>
        <td>${stn.city}</td>
        <td>${stn.zone}</td>
        <td class="text-end">${stn.trains}</td>
      </tr>
    `).join('');
  }

  const timetableEl = document.getElementById('timetableBody');
  if (timetableEl) {
    timetableEl.innerHTML = timetableRows.map(row => {
      if (row.separator) {
        return `<tr class="separator-row"><td colspan="16">${row.text}</td></tr>`;
      }
      return `
        <tr>
          <td class="text-end">${row.no}</td>
          <td>${row.track}</td>
          <td class="text-end">${row.code}</td>
          <td class="station-highlight">${row.station}</td>
          <td class="text-center">${row.xo}</td>
          <td>${row.note}</td>
          <td class="text-center mono-time">${row.arr}</td>
          <td class="text-center mono-time">${row.dep}</td>
          <td class="text-end">${row.halt}</td>
          <td class="text-end">${row.platform}</td>
          <td class="text-end">${row.day}</td>
          <td class="text-end">${row.dist}</td>
          <td class="text-end">${row.speed}</td>
          <td class="text-end">${row.elev}</td>
          <td>${row.zone}</td>
          <td>${row.addr}</td>
        </tr>
      `;
    }).join('');
  }

  const filterEl = document.getElementById('filterChips');
  if (filterEl) {
    filterEl.innerHTML = ['Train Type', 'Zone', 'Day', 'Class', 'Sort by departure', 'Sort by duration']
      .map(label => `<button class="filter-chip" type="button">${label}</button>`)
      .join('');
  }

  const toolGrid = document.getElementById('toolGrid');
  if (toolGrid) {
    toolGrid.innerHTML = toolItems.map(item => `<a class="tool-card" href="#">${item}</a>`).join('');
  }

  const helpGrid = document.getElementById('helpGrid');
  if (helpGrid) {
    helpGrid.innerHTML = helpItems.map(item => `<a class="help-card" href="#">${item}</a>`).join('');
  }
}

themeToggle?.addEventListener('click', () => {
  const current = htmlEl.getAttribute('data-bs-theme') || 'light';
  htmlEl.setAttribute('data-bs-theme', current === 'light' ? 'dark' : 'light');
  themeToggle.textContent = current === 'light' ? '☀️' : '🌙';
});

document.getElementById('homeSearchForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const type = document.getElementById('searchType')?.value || 'train-no';
  const primary = document.getElementById('searchPrimary')?.value || '';
  const secondary = document.getElementById('searchSecondary')?.value || '';
  alert(`Search requested: ${type}\nPrimary: ${primary}\nSecondary: ${secondary}`);
});

renderApp();