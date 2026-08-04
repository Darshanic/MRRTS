import { trains, trainTypeBadge } from './data-module.js';
import { escapeHtml } from './utils.js';

const coachTypesDb = {
  GS: { name: 'General Unreserved', cat: 'General', res: 'Unreserved', ac: 'Non AC', hybrid: 'No', cap: 90, desc: 'General passenger coach without reservations.' },
  LOMG: { name: 'Loco + Train Manager + General', cat: 'General', res: 'Unreserved', ac: 'Non AC', hybrid: 'No', cap: 40, desc: 'Combined coach with guard cabin and unreserved seating.' },
  S: { name: 'Non AC Sleeper', cat: 'Sleeper', res: 'Reserved', ac: 'Non AC', hybrid: 'No', cap: 72, desc: 'Standard sleeper coach with bunks.' },
  LOMS: { name: 'Loco + Train Manager + Non AC Sleeper', cat: 'Sleeper', res: 'Reserved', ac: 'Non AC', hybrid: 'No', cap: 20, desc: 'Sleeper coach with integrated manager cabin.' },
  D: { name: 'Second Seating', cat: 'Chair Car', res: 'Reserved', ac: 'Non AC', hybrid: 'No', cap: 108, desc: 'Reserved non-AC sitting coach.' },
  LOMD: { name: 'Loco + Train Manager + 2nd Seating', cat: 'Chair Car', res: 'Reserved', ac: 'Non AC', hybrid: 'No', cap: 40, desc: 'Chair car coach with integrated manager cabin.' },
  C: { name: 'AC Chair Car', cat: 'Chair Car', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 78, desc: 'Air-conditioned sitting coach.' },
  LOMC: { name: 'Loco + Train Manager + AC Chair Car', cat: 'Chair Car', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 30, desc: 'AC chair car with integrated manager cabin.' },
  E: { name: 'Executive AC Chair Car', cat: 'Executive', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 56, desc: 'Premium executive air-conditioned seating.' },
  B: { name: '3 Tier AC Sleeper', cat: 'Sleeper', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 72, desc: 'Three-tier air-conditioned sleeper coach.' },
  A: { name: '2 Tier AC Sleeper', cat: 'Sleeper', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 48, desc: 'Two-tier air-conditioned sleeper coach.' },
  H: { name: 'First AC Sleeper', cat: 'Sleeper', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 24, desc: 'Premium first-class air-conditioned sleeper.' },
  LOMB: { name: 'Loco + Train Manager + 3 Tier AC Sleeper', cat: 'Sleeper', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 20, desc: '3-tier AC sleeper with integrated manager cabin.' },
  HA: { name: 'First AC + Second AC', cat: 'Hybrid', res: 'Reserved', ac: 'AC', hybrid: 'Yes', cap: 36, desc: 'Hybrid coach combining 1st AC and 2-tier AC sleepers.' },
  AB: { name: 'Second AC + Third AC', cat: 'Hybrid', res: 'Reserved', ac: 'AC', hybrid: 'Yes', cap: 60, desc: 'Hybrid coach combining 2-tier AC and 3-tier AC sleepers.' },
  M: { name: 'Third AC Economy', cat: 'Sleeper', res: 'Reserved', ac: 'AC', hybrid: 'No', cap: 83, desc: 'Economy 3-tier AC sleeper coach.' },
  BM: { name: 'Third AC + Third AC Economy', cat: 'Hybrid', res: 'Reserved', ac: 'AC', hybrid: 'Yes', cap: 78, desc: 'Hybrid coach combining standard and economy 3-tier AC sleepers.' },
  BC: { name: 'Third AC + Chair Car', cat: 'Hybrid', res: 'Reserved', ac: 'AC', hybrid: 'Yes', cap: 75, desc: 'Hybrid coach combining 3-tier AC and AC chair car compartments.' },
  EC: { name: 'Executive Chair Car + Chair Car', cat: 'Hybrid', res: 'Reserved', ac: 'AC', hybrid: 'Yes', cap: 66, desc: 'Hybrid coach combining Executive and standard AC chair cars.' },
  DS: { name: 'Second Seating + Sleeper', cat: 'Hybrid', res: 'Reserved', ac: 'Non AC', hybrid: 'Yes', cap: 90, desc: 'Hybrid coach combining sitting and non-AC sleeper bunks.' },
};

export function initCoachCompositionPage() {
  const params = new URLSearchParams(window.location.search);
  const trainNo = params.get('train') || trains[0]?.trainNo;
  const train = trains.find(t => t.trainNo === trainNo) || trains[0];

  const searchInput = document.getElementById('coachSearchInput');
  const filtersGrid = document.getElementById('coachFiltersGrid');
  const rakeTrack = document.getElementById('rakeTrack');
  const tableBody = document.getElementById('coachTableBody');
  const legendGrid = document.getElementById('abbreviationLegendGrid');
  const infoPanel = document.getElementById('coachInfoPanel');
  const relatedStack = document.getElementById('relatedLinksStack');
  const themeToggle = document.getElementById('themeToggle');

  // Zoom / Direction configuration states
  let isReversed = false;
  let zoomState = 'normal'; // 'in', 'out', 'normal'
  let activeFilters = new Set();
  let selectedCoachNum = null;

  if (!train) {
    document.getElementById('compositionMain').innerHTML = `
      <div class="container py-5 text-center">
        <div class="empty-state p-5 card border bg-light shadow-sm mx-auto" style="max-width: 600px;">
          <div class="empty-illustration fs-1 mb-3">💺</div>
          <h3 class="h4 mb-2">Coach composition is unavailable because no train has been selected.</h3>
          <p class="portal-muted mb-4">Please return to search and select a train service first.</p>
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
  document.title = `MRRTS Rail Info - Coach Composition - ${train.trainNo}`;

  // Populate Header Banner details
  document.getElementById('bannerCategory').textContent = train.type;
  document.getElementById('bannerTitle').textContent = `${train.trainNo} · ${train.trainName}`;
  document.getElementById('bannerRoute').textContent = `${train.origin} (${train.originCode}) → ${train.destination} (${train.destinationCode})`;

  // Generate dynamic coaches list based on train coachSummary
  const rawSummary = train.coachSummary || ['1A', '2A', '3A', 'SL', 'GEN'];
  const fullCoachesList = generateRakeLayout(train.loco || 'WAP-7', rawSummary);

  // Set Rake Summary stats
  document.getElementById('bannerTotalCoaches').textContent = fullCoachesList.length;
  const reservedCount = fullCoachesList.filter(c => c.res === 'Reserved').length;
  const unreservedCount = fullCoachesList.filter(c => c.res === 'Unreserved').length;
  const hybridCount = fullCoachesList.filter(c => c.hybrid === 'Yes').length;
  document.getElementById('bannerReservedCoaches').textContent = reservedCount;
  document.getElementById('bannerUnreservedCoaches').textContent = unreservedCount;
  document.getElementById('bannerHybridCoaches').textContent = hybridCount;

  // Render Category Checkbox Filters
  const categoriesList = Array.from(new Set(Object.values(coachTypesDb).map(c => c.cat))).concat(['AC', 'Non AC']);
  if (filtersGrid) {
    filtersGrid.innerHTML = categoriesList.map(cat => `
      <div class="form-check form-check-inline m-0">
        <input class="form-check-input filter-checkbox" type="checkbox" id="chk-${escapeHtml(cat)}" value="${escapeHtml(cat)}">
        <label class="form-check-label small" for="chk-${escapeHtml(cat)}">${escapeHtml(cat)}</label>
      </div>
    `).join('');

    filtersGrid.querySelectorAll('.filter-checkbox').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) {
          activeFilters.add(chk.value);
        } else {
          activeFilters.delete(chk.value);
        }
        renderRakeDiagram();
        renderCoachTable();
      });
    });
  }

  // Render Abbreviation Legend Grid
  if (legendGrid) {
    legendGrid.innerHTML = Object.entries(coachTypesDb).map(([code, data]) => `
      <div class="legend-item">
        <div class="legend-color-box ${getCoachBlockClass(code)}"></div>
        <div><strong>${escapeHtml(code)}:</strong> ${escapeHtml(data.name)}</div>
      </div>
    `).join('');
  }

  // Render Related Info links
  if (relatedStack) {
    relatedStack.innerHTML = `
      <a class="tool-card text-start py-2" href="search.html">Search Trains Dashboard</a>
      <a class="tool-card text-start py-2" href="trains-between.html">Trains Between Stations</a>
      <a class="tool-card text-start py-2" href="timetable.html?train=${train.trainNo}" style="display:none;">Complete Timetable Schedule</a>
      <a class="tool-card text-start py-2" href="station-details.html?station=${train.stops[0]?.code}">Station Info</a>
      <a class="tool-card text-start py-2" href="train-details.html?train=${train.trainNo}">Train Core Details</a>
    `;
  }

  // Generate complete coaches layout (including loco, guard LOMG, middle panty, end manager)
  function generateRakeLayout(locoModel, summary) {
    const list = [];
    let currentNum = 26000 + Math.floor(Math.random() * 5000);

    // Locomotive at the front
    list.push({
      pos: 0,
      code: 'LOCO',
      num: locoModel,
      name: `Locomotive ${locoModel}`,
      cat: 'Loco',
      res: 'N/A',
      ac: 'N/A',
      hybrid: 'No',
      cap: 0,
      desc: `High-power locomotive pulling the train layout.`
    });

    // Guard/Manager general coach at front
    list.push({
      pos: 1,
      code: 'LOMG',
      num: String(++currentNum),
      ...coachTypesDb.LOMG
    });

    // Middle coach components mapping
    const counts = {};
    summary.forEach(cls => {
      let code = 'GS'; // fallback
      if (cls === 'EC' || cls === 'Executive') code = 'E';
      else if (cls === 'CC') code = 'C';
      else if (cls === '1A') code = 'H';
      else if (cls === '2A') code = 'A';
      else if (cls === '3A') code = 'B';
      else if (cls === 'SL') code = 'S';
      else if (cls === 'GEN') code = 'GS';
      else if (cls === 'Pantry') {
        list.push({
          pos: list.length,
          code: 'PC',
          num: String(++currentNum),
          name: 'Pantry Car',
          cat: 'Pantry',
          res: 'Reserved',
          ac: 'AC',
          hybrid: 'No',
          cap: 0,
          desc: 'Hot buffet and catering storage facility.'
        });
        return;
      }

      counts[code] = (counts[code] || 0) + 1;
      const dbEntry = coachTypesDb[code] || coachTypesDb.GS;

      list.push({
        pos: list.length,
        code: `${code}${counts[code]}`,
        num: String(++currentNum),
        ...dbEntry
      });
    });

    // Manager / generator coach at end
    list.push({
      pos: list.length,
      code: 'LOMB',
      num: String(++currentNum),
      ...coachTypesDb.LOMB
    });

    return list;
  }

  // Render Horizontal Coach Visualization
  function renderRakeDiagram() {
    const searchQuery = (searchInput.value || '').trim().toLowerCase();
    let displayList = [...fullCoachesList];

    if (isReversed) {
      displayList.reverse();
    }

    let trackHtml = '';
    displayList.forEach((coach, index) => {
      const isLoco = coach.code === 'LOCO';
      const typeClass = getCoachBlockClass(coach.code.replace(/[0-9]/g, ''));
      const activeClass = selectedCoachNum === coach.num ? 'active-selection' : '';

      // Check search highlight
      let highlightClass = '';
      if (searchQuery) {
        if (coach.num.toLowerCase().includes(searchQuery) ||
            coach.code.toLowerCase().includes(searchQuery) ||
            coach.name.toLowerCase().includes(searchQuery) ||
            coach.cat.toLowerCase().includes(searchQuery)) {
          highlightClass = 'highlighted';
        }
      }

      // Check filter matches
      let filterOutClass = '';
      if (activeFilters.size > 0) {
        let matches = false;
        activeFilters.forEach(f => {
          if (coach.cat === f || coach.ac === f || coach.res === f) {
            matches = true;
          }
        });
        if (!matches && !isLoco) {
          filterOutClass = 'filtered-out';
        }
      }

      const dirArrow = isReversed ? '←' : '→';

      trackHtml += `
        <div class="coach-block ${typeClass} ${activeClass} ${highlightClass} ${filterOutClass}" data-coach-num="${escapeHtml(coach.num)}">
          ${isLoco ? '<div class="loco-cab-window"></div>' : ''}
          <div class="coach-name-badge">${escapeHtml(coach.code)}</div>
          <div class="coach-num-badge">${escapeHtml(coach.num)}</div>
          <div class="coach-direction-arrow">${escapeHtml(dirArrow)}</div>
        </div>
        ${index < displayList.length - 1 ? '<div class="coach-coupling"></div>' : ''}
      `;
    });

    rakeTrack.innerHTML = trackHtml;

    // Apply Zoom transformations
    rakeTrack.className = 'rake-track';
    if (zoomState === 'in') rakeTrack.classList.add('zoom-125');
    if (zoomState === 'out') rakeTrack.classList.add('zoom-75');

    // Attach click listeners to blocks
    rakeTrack.querySelectorAll('.coach-block').forEach(block => {
      block.addEventListener('click', () => {
        const num = block.dataset.coachNum;
        selectedCoachNum = num;
        renderRakeDiagram();
        renderCoachTable();
        showCoachInfoPanel(num);
      });
    });
  }

  // Coach Class Mapper
  function getCoachBlockClass(code) {
    if (code === 'LOCO') return 'coach-loco';
    if (code === 'GS' || code === 'LOMG') return 'coach-general';
    if (code === 'S' || code === 'LOMS' || code === 'DS') return 'coach-sleeper';
    if (code === 'C' || code === 'LOMC' || code === 'BC' || code === 'PC') return 'coach-ac';
    if (code === 'E' || code === 'EC') return 'coach-exec';
    if (code === 'B' || code === 'A' || code === 'H' || code === 'LOMB') return 'coach-ac';
    if (code === 'HA' || code === 'AB' || code === 'BM') return 'coach-hybrid';
    return 'coach-general';
  }

  // Render details panel sidebar
  function showCoachInfoPanel(num) {
    const coach = fullCoachesList.find(c => c.num === num);
    if (!coach) return;

    infoPanel.innerHTML = `
      <article>
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h3 class="h5 mb-0">${escapeHtml(coach.code)} · Coach details</h3>
          <span class="badge bg-primary text-white">${escapeHtml(coach.cat)}</span>
        </div>
        <hr class="my-2 text-muted">
        <div class="row g-2">
          <div class="col-6"><strong>Coach Number:</strong><p class="mb-0 font-monospace">${escapeHtml(coach.num)}</p></div>
          <div class="col-6"><strong>Coach Code:</strong><p class="mb-0">${escapeHtml(coach.code)}</p></div>
          <div class="col-6"><strong>AC Status:</strong><p class="mb-0">${escapeHtml(coach.ac)}</p></div>
          <div class="col-6"><strong>Reservation:</strong><p class="mb-0">${escapeHtml(coach.res)}</p></div>
          <div class="col-6"><strong>Seating Capacity:</strong><p class="mb-0">${escapeHtml(String(coach.cap))} berths</p></div>
          <div class="col-6"><strong>Hybrid Coach:</strong><p class="mb-0">${escapeHtml(coach.hybrid)}</p></div>
          <div class="col-12"><strong>Coach Description:</strong><p class="mb-0 text-muted mt-1 small">${escapeHtml(coach.desc)}</p></div>
        </div>
      </article>
    `;
  }

  // Render tabular list
  function renderCoachTable() {
    const searchQuery = (searchInput.value || '').trim().toLowerCase();
    let displayList = fullCoachesList.filter(c => c.code !== 'LOCO'); // remove loco

    // Search filter
    if (searchQuery) {
      displayList = displayList.filter(c => 
        c.num.toLowerCase().includes(searchQuery) ||
        c.code.toLowerCase().includes(searchQuery) ||
        c.name.toLowerCase().includes(searchQuery) ||
        c.cat.toLowerCase().includes(searchQuery)
      );
    }

    // Category check filters
    if (activeFilters.size > 0) {
      displayList = displayList.filter(coach => {
        let matches = false;
        activeFilters.forEach(f => {
          if (coach.cat === f || coach.ac === f || coach.res === f) {
            matches = true;
          }
        });
        return matches;
      });
    }

    tableBody.innerHTML = displayList.map(coach => `
      <tr class="${selectedCoachNum === coach.num ? 'table-primary font-weight-bold' : ''}" style="cursor:pointer;" data-coach-num="${escapeHtml(coach.num)}">
        <td class="text-end fw-semibold">${coach.pos}</td>
        <td class="font-monospace">${escapeHtml(coach.num)}</td>
        <td><strong>${escapeHtml(coach.code)}</strong></td>
        <td>${escapeHtml(coach.name)}</td>
        <td>${escapeHtml(coach.cat)}</td>
        <td>${escapeHtml(coach.res)}</td>
        <td>${escapeHtml(coach.ac)}</td>
        <td>${escapeHtml(coach.hybrid)}</td>
      </tr>
    `).join('') || '<tr><td colspan="8" class="text-center text-muted">No coaches match current filters.</td></tr>';

    tableBody.querySelectorAll('tr[data-coach-num]').forEach(row => {
      row.addEventListener('click', () => {
        const num = row.dataset.coachNum;
        selectedCoachNum = num;
        renderRakeDiagram();
        renderCoachTable();
        showCoachInfoPanel(num);
      });
    });
  }

  // Calculate dynamic rake metrics
  function calculateRakeStats() {
    let totalLength = (fullCoachesList.length - 1) * 22 + 20; // 22m standard coach, 20m loco
    document.getElementById('statRakeLength').textContent = `${totalLength} meters`;

    const acCount = fullCoachesList.filter(c => c.ac === 'AC').length;
    const nonAcCount = fullCoachesList.filter(c => c.ac === 'Non AC').length;
    document.getElementById('statAcCoaches').textContent = acCount;
    document.getElementById('statNonAcCoaches').textContent = nonAcCount;

    let totalCapacity = 0;
    fullCoachesList.forEach(c => { totalCapacity += c.cap; });
    document.getElementById('statEstCapacity').textContent = `${totalCapacity} passengers`;

    const totalReservedSeats = fullCoachesList.filter(c => c.res === 'Reserved').reduce((sum, c) => sum + c.cap, 0);
    document.getElementById('statReservedSeats').textContent = totalReservedSeats;
  }

  // Event list listeners
  searchInput?.addEventListener('input', () => {
    renderRakeDiagram();
    renderCoachTable();
  });

  // Arrangement triggers
  document.getElementById('viewNormalBtn').addEventListener('click', () => {
    isReversed = false;
    renderRakeDiagram();
  });
  document.getElementById('viewReverseBtn').addEventListener('click', () => {
    isReversed = true;
    renderRakeDiagram();
  });
  document.getElementById('zoomInBtn').addEventListener('click', () => {
    zoomState = 'in';
    renderRakeDiagram();
  });
  document.getElementById('zoomOutBtn').addEventListener('click', () => {
    zoomState = 'out';
    renderRakeDiagram();
  });
  document.getElementById('fitScreenBtn').addEventListener('click', () => {
    zoomState = 'normal';
    renderRakeDiagram();
  });

  document.getElementById('printRakeBtn').addEventListener('click', () => {
    window.print();
  });
  document.getElementById('downloadPdfBtn').addEventListener('click', () => {
    window.print(); // fallback
  });

  // Theme Toggle
  themeToggle?.addEventListener('click', () => {
    const htmlEl = document.documentElement;
    const current = htmlEl.getAttribute('data-bs-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    htmlEl.setAttribute('data-bs-theme', next);
    themeToggle.textContent = next === 'light' ? '🌙' : '☀️';
  });

  // Initialize
  renderRakeDiagram();
  renderCoachTable();
  calculateRakeStats();

  // Pre-select LOMG coach
  if (fullCoachesList.length > 1) {
    selectedCoachNum = fullCoachesList[1].num;
    renderRakeDiagram();
    renderCoachTable();
    showCoachInfoPanel(selectedCoachNum);
  }
}
