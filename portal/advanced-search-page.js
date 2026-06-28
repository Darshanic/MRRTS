import { stations, trains } from './data-module.js';
import { escapeHtml } from './utils.js';
import { StationAutocomplete } from './station-service.js';

// Static Mock Data for coach types search
const coachTypesDataset = [
  { code: 'GS', name: 'General Second Class', category: 'General', reserved: 'Unreserved', hybrid: 'No', AC: 'Non AC' },
  { code: 'LOMG', name: 'LHB Second Class General', category: 'General', reserved: 'Unreserved', hybrid: 'No', AC: 'Non AC' },
  { code: 'S', name: 'Sleeper Class', category: 'Sleeper', reserved: 'Reserved', hybrid: 'No', AC: 'Non AC' },
  { code: 'LOMS', name: 'LHB Sleeper Class', category: 'Sleeper', reserved: 'Reserved', hybrid: 'No', AC: 'Non AC' },
  { code: 'D', name: 'Second Seating (Chair Car)', category: 'Seating', reserved: 'Reserved', hybrid: 'No', AC: 'Non AC' },
  { code: 'LOMD', name: 'LHB Second Seating', category: 'Seating', reserved: 'Reserved', hybrid: 'No', AC: 'Non AC' },
  { code: 'C', name: 'AC Chair Car', category: 'AC Chair Car', reserved: 'Reserved', hybrid: 'No', AC: 'AC' },
  { code: 'LOMC', name: 'LHB AC Chair Car', category: 'AC Chair Car', reserved: 'Reserved', hybrid: 'No', AC: 'AC' },
  { code: 'E', name: 'Executive Anubhuti Class', category: 'Executive', reserved: 'Reserved', hybrid: 'Yes', AC: 'AC' },
  { code: 'B', name: 'AC 3 Tier Sleeper', category: 'AC Sleeper', reserved: 'Reserved', hybrid: 'No', AC: 'AC' },
  { code: 'A', name: 'AC 2 Tier Sleeper', category: 'AC Sleeper', reserved: 'Reserved', hybrid: 'No', AC: 'AC' },
  { code: 'H', name: 'AC First Class Sleeper', category: 'AC Sleeper', reserved: 'Reserved', hybrid: 'No', AC: 'AC' },
  { code: 'LOMB', name: 'LHB AC 3 Tier Sleeper', category: 'AC Sleeper', reserved: 'Reserved', hybrid: 'No', AC: 'AC' },
  { code: 'HA', name: 'First Class & AC 2 Tier Hybrid', category: 'Hybrid', reserved: 'Reserved', hybrid: 'Yes', AC: 'AC' },
  { code: 'AB', name: 'AC 2 & 3 Tier Hybrid', category: 'Hybrid', reserved: 'Reserved', hybrid: 'Yes', AC: 'AC' }
];

export function initAdvancedSearchPage() {
  let activeTab = 'trains'; // trains, stations, routes, coaches, movements
  let expandedRows = new Set();

  // Populate Coach Type Filter select dropdown options
  const coachFilterSelect = document.getElementById('coachTypeFilter');
  if (coachFilterSelect) {
    coachTypesDataset.forEach(c => {
      coachFilterSelect.innerHTML += `<option value="${c.code}">${c.code} - ${c.name}</option>`;
    });
  }

  // Populate Train Category Checkboxes
  const trainCatGrid = document.getElementById('trainCatGrid');
  if (trainCatGrid) {
    const categories = ['Express', 'Superfast', 'Shatabdi', 'Rajdhani', 'Local', 'Special'];
    trainCatGrid.innerHTML = categories.map(cat => `
      <div class="form-check form-check-inline m-0">
        <input class="form-check-input filter-train-cat" type="checkbox" id="chk-train-cat-${escapeHtml(cat)}" value="${escapeHtml(cat)}">
        <label class="form-check-label small" for="chk-train-cat-${escapeHtml(cat)}">${escapeHtml(cat)}</label>
      </div>
    `).join('');
  }

  // Autocomplete Suggestions logic
  const universalSearch = document.getElementById('universalSearchInput');
  const suggestionsBox = document.getElementById('suggestionsDropdown');
  
  if (universalSearch && suggestionsBox) {
    universalSearch.addEventListener('input', (e) => {
      const val = e.target.value.toLowerCase().trim();
      if (!val) {
        suggestionsBox.classList.add('d-none');
        return;
      }

      // Collect matching entities
      const matches = [];

      // Matches in stations
      stations.forEach(s => {
        if (s.code.toLowerCase().includes(val) || s.name.toLowerCase().includes(val)) {
          matches.push({ type: 'station', text: `Station: ${s.name} (${s.code})`, value: s.code });
        }
      });

      // Matches in trains
      trains.forEach(t => {
        if (t.trainNo.toLowerCase().includes(val) || t.trainName.toLowerCase().includes(val)) {
          matches.push({ type: 'train', text: `Train: ${t.trainNo} - ${t.trainName}`, value: t.trainNo });
        }
      });

      // Matches in coaches
      coachTypesDataset.forEach(c => {
        if (c.code.toLowerCase().includes(val) || c.name.toLowerCase().includes(val)) {
          matches.push({ type: 'coach', text: `Coach: ${c.code} (${c.name})`, value: c.code });
        }
      });

      if (matches.length === 0) {
        suggestionsBox.classList.add('d-none');
        return;
      }

      suggestionsBox.innerHTML = matches.slice(0, 10).map(match => `
        <div class="suggestion-item" data-type="${match.type}" data-value="${escapeHtml(match.value)}">${escapeHtml(match.text)}</div>
      `).join('');

      suggestionsBox.classList.remove('d-none');

      // Click event inside suggestions dropdown
      suggestionsBox.querySelectorAll('.suggestion-item').forEach(item => {
        item.addEventListener('click', () => {
          const type = item.dataset.type;
          const value = item.dataset.value;
          universalSearch.value = value;
          suggestionsBox.classList.add('d-none');

          // Auto trigger relevant tab and run search
          if (type === 'station') {
            switchTab('stations');
            document.getElementById('stationCodeFilter').value = value;
          } else if (type === 'train') {
            switchTab('trains');
            document.getElementById('trainNoFilter').value = value;
          } else if (type === 'coach') {
            switchTab('coaches');
            document.getElementById('coachTypeFilter').value = value;
          }
          runQuery();
        });
      });
    });

    // Hide dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (!universalSearch.contains(e.target) && !suggestionsBox.contains(e.target)) {
        suggestionsBox.classList.add('d-none');
      }
    });
  }

  // Switch filter tabs helper
  function switchTab(tabId) {
    activeTab = tabId;
    
    // Deactivate all tab buttons
    ['trains', 'stations', 'routes', 'coaches', 'movements'].forEach(t => {
      const btn = document.getElementById(`tab${t.charAt(0).toUpperCase() + t.slice(1)}Btn`);
      if (btn) btn.classList.remove('active');

      const accordionGroup = document.getElementById(`accordion${t.charAt(0).toUpperCase() + t.slice(1)}Group`);
      if (accordionGroup) accordionGroup.classList.add('d-none');
    });

    // Activate selected tab button and accordion section
    const activeBtn = document.getElementById(`tab${tabId.charAt(0).toUpperCase() + tabId.slice(1)}Btn`);
    if (activeBtn) activeBtn.classList.add('active');

    const activeAccordionGroup = document.getElementById(`accordion${tabId.charAt(0).toUpperCase() + tabId.slice(1)}Group`);
    if (activeAccordionGroup) activeAccordionGroup.classList.remove('d-none');

    // Open that accordion collapse specifically
    const collapseEl = activeAccordionGroup?.querySelector('.accordion-collapse');
    if (collapseEl) {
      const bsCollapse = new bootstrap.Collapse(collapseEl, { toggle: false });
      bsCollapse.show();
    }
  }

  // Add click events on Tab buttons
  document.getElementById('tabTrainsBtn')?.addEventListener('click', () => switchTab('trains'));
  document.getElementById('tabStationsBtn')?.addEventListener('click', () => switchTab('stations'));
  document.getElementById('tabRoutesBtn')?.addEventListener('click', () => switchTab('routes'));
  document.getElementById('tabCoachesBtn')?.addEventListener('click', () => switchTab('coaches'));
  document.getElementById('tabMovementsBtn')?.addEventListener('click', () => switchTab('movements'));

  // Run Search Engine query
  function runQuery() {
    const startTime = performance.now();
    let results = [];

    const getCleanVal = (id) => {
      const el = document.getElementById(id);
      if (!el) return '';
      const val = el.value.trim();
      if (val.includes(' - ')) {
        return val.split(' - ')[0].toLowerCase();
      }
      return val.toLowerCase();
    };

    if (activeTab === 'trains') {
      const trainNoVal = getCleanVal('trainNoFilter');
      const trainNameVal = getCleanVal('trainNameFilter');
      const originVal = getCleanVal('originFilter');
      const destVal = getCleanVal('destinationFilter');
      const minDistance = Number(document.getElementById('minDistance').value) || 0;
      const maxDistance = Number(document.getElementById('maxDistance').value) || 99999;
      
      const checkedCats = new Set();
      document.querySelectorAll('.filter-train-cat:checked').forEach(chk => checkedCats.add(chk.value));

      results = trains.filter(t => {
        if (trainNoVal && !t.trainNo.toLowerCase().includes(trainNoVal)) return false;
        if (trainNameVal && !t.trainName.toLowerCase().includes(trainNameVal)) return false;
        if (originVal && !t.origin.toLowerCase().includes(originVal) && !t.originCode.toLowerCase().includes(originVal)) return false;
        if (destVal && !t.destination.toLowerCase().includes(destVal) && !t.destinationCode.toLowerCase().includes(destVal)) return false;
        
        const dist = t.distanceKm || 139;
        if (dist < minDistance || dist > maxDistance) return false;

        if (checkedCats.size > 0 && !checkedCats.has(t.type)) return false;
        return true;
      });

    } else if (activeTab === 'stations') {
      const codeVal = getCleanVal('stationCodeFilter');
      const nameVal = getCleanVal('stationNameFilter');
      const stateVal = getCleanVal('stationStateFilter');
      const zoneVal = getCleanVal('stationZoneFilter');

      results = stations.filter(s => {
        if (codeVal && !s.code.toLowerCase().includes(codeVal)) return false;
        if (nameVal && !s.name.toLowerCase().includes(nameVal)) return false;
        if (stateVal && !s.state.toLowerCase().includes(stateVal)) return false;
        if (zoneVal && !s.zone.toLowerCase().includes(zoneVal)) return false;
        return true;
      });

    } else if (activeTab === 'routes') {
      const origVal = getCleanVal('routeOriginFilter');
      const destVal = getCleanVal('routeDestFilter');
      const intermediateVal = getCleanVal('routeIntermediateFilter');

      results = [];
      trains.forEach(t => {
        if (origVal && !t.origin.toLowerCase().includes(origVal) && !t.originCode.toLowerCase().includes(origVal)) return;
        if (destVal && !t.destination.toLowerCase().includes(destVal) && !t.destinationCode.toLowerCase().includes(destVal)) return;
        
        if (intermediateVal) {
          const hasStop = t.stops.some(stop => stop.name.toLowerCase().includes(intermediateVal) || stop.code.toLowerCase().includes(intermediateVal));
          if (!hasStop) return;
        }

        results.push({
          origin: t.origin,
          destination: t.destination,
          distanceKm: t.distanceKm || 139,
          states: 'Karnataka',
          zones: t.stops.map(s => s.zone).filter(Boolean).filter((v, i, self) => self.indexOf(v) === i).join(', ') || 'SWR',
          stopsCount: t.stops.length
        });
      });

    } else if (activeTab === 'coaches') {
      const coachCodeVal = document.getElementById('coachTypeFilter').value;
      const acChecked = document.getElementById('chk-coach-ac').checked;
      const hybridChecked = document.getElementById('chk-coach-hybrid').checked;

      results = coachTypesDataset.filter(c => {
        if (coachCodeVal !== 'all' && c.code !== coachCodeVal) return false;
        if (acChecked && c.AC !== 'AC') return false;
        if (hybridChecked && c.hybrid !== 'Yes') return false;
        return true;
      });

    } else if (activeTab === 'movements') {
      const typeVal = document.getElementById('movementTypeSelect').value;
      const platformVal = document.getElementById('movementPlatformFilter').value;
      const statusVal = document.getElementById('movementStatusFilter').value.toLowerCase().trim();

      results = [];
      // Generate movement records from timetable entries
      trains.forEach(t => {
        t.stops.forEach((stop, idx) => {
          let mvType = 'Passing';
          if (idx === 0) mvType = 'Originating';
          else if (idx === t.stops.length - 1) mvType = 'Terminating';

          if (typeVal !== 'all' && typeVal !== mvType) return;
          
          const plat = (Number(t.trainNo) % 5) + 1;
          if (platformVal && String(plat) !== platformVal) return;

          const status = Number(t.trainNo) % 7 === 0 ? 'Delayed' : 'On Time';
          if (statusVal && !status.toLowerCase().includes(statusVal)) return;

          results.push({
            type: mvType,
            trainNo: t.trainNo,
            trainName: t.trainName,
            stationName: stop.name,
            time: stop.arrival === '-' ? stop.departure : stop.arrival,
            platform: plat,
            status
          });
        });
      });
    }

    const endTime = performance.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    renderResultsTable(results, duration);
    saveToSearchHistory(activeTab, results.length);
  }

  // Bind Submit run query action
  document.getElementById('advSearchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    runQuery();
  });

  // Render dynamic results table structure based on activeTab
  function renderResultsTable(results, duration) {
    const titleEl = document.getElementById('resultsTitle');
    const metaEl = document.getElementById('resultsMeta');
    const container = document.getElementById('resultsTableContainer');
    if (!container) return;

    // Update summary count
    titleEl.textContent = `${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Results Grid`;
    metaEl.textContent = `${results.length} matches found | Query execution: ${duration} sec`;

    if (results.length === 0) {
      container.innerHTML = `
        <div class="empty-state text-center py-5">
          <div class="display-3 text-muted">🔍</div>
          <h3 class="h5 mt-3">No matching records found.</h3>
          <p class="text-muted">Relax your filter criteria or check your spelling and try again.</p>
        </div>
      `;
      calculateAnalytics([]);
      return;
    }

    let html = '';

    if (activeTab === 'trains') {
      html = `
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Train No</th>
              <th scope="col">Train Name</th>
              <th scope="col">Category</th>
              <th scope="col">Origin</th>
              <th scope="col">Destination</th>
              <th scope="col">Distance</th>
              <th scope="col">Journey Time</th>
              <th scope="col">Running Days</th>
            </tr>
          </thead>
          <tbody>
            ${results.map(t => {
              const isExpanded = expandedRows.has(t.trainNo);
              const mainRow = `
                <tr class="board-main-row" style="cursor:pointer;" data-id="${escapeHtml(t.trainNo)}">
                  <td><a href="train-details.html?train=${t.trainNo}">${escapeHtml(t.trainNo)}</a></td>
                  <td><strong>${escapeHtml(t.trainName)}</strong></td>
                  <td><span class="badge text-bg-light border">${escapeHtml(t.type)}</span></td>
                  <td><a href="station-details.html?station=${t.originCode}">${escapeHtml(t.origin)}</a></td>
                  <td><a href="station-details.html?station=${t.destinationCode}">${escapeHtml(t.destination)}</a></td>
                  <td>${t.distanceKm || 139} km</td>
                  <td>${escapeHtml(t.journeyTime || '2h 15m')}</td>
                  <td>Daily</td>
                </tr>
              `;
              if (!isExpanded) return mainRow;

              return `
                ${mainRow}
                <tr class="table-light">
                  <td colspan="8">
                    <div class="expandable-details-card">
                      <div class="row g-2">
                        <div class="col-12 col-md-6">
                          <strong>Route Map Outline:</strong> ${escapeHtml(t.origin)} → ${t.stops.slice(1, -1).map(s=>s.name).join(', ')} → ${escapeHtml(t.destination)}
                        </div>
                        <div class="col-12 col-md-6 text-md-end">
                          <a href="timetable.html?train=${t.trainNo}" class="btn btn-primary btn-sm me-1">View Complete Timetable</a>
                          <a href="coach-composition.html?train=${t.trainNo}" class="btn btn-secondary btn-sm">Coach Composition</a>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;

    } else if (activeTab === 'stations') {
      html = `
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Station Code</th>
              <th scope="col">Station Name</th>
              <th scope="col">Zone</th>
              <th scope="col">Division</th>
              <th scope="col">Platforms</th>
              <th scope="col">State</th>
            </tr>
          </thead>
          <tbody>
            ${results.map(s => `
              <tr class="board-main-row" style="cursor:pointer;" data-id="${escapeHtml(s.code)}">
                <td><a href="station-details.html?station=${s.code}">${escapeHtml(s.code)}</a></td>
                <td><strong>${escapeHtml(s.name)}</strong></td>
                <td>${escapeHtml(s.zone)}</td>
                <td>Mysuru</td>
                <td>6</td>
                <td>${escapeHtml(s.state)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

    } else if (activeTab === 'routes') {
      html = `
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Origin</th>
              <th scope="col">Destination</th>
              <th scope="col">Distance</th>
              <th scope="col">States Covered</th>
              <th scope="col">Zones Covered</th>
              <th scope="col">Intermediate Stops</th>
            </tr>
          </thead>
          <tbody>
            ${results.map((r, idx) => `
              <tr class="board-main-row" style="cursor:pointer;" data-id="route-${idx}">
                <td><strong>${escapeHtml(r.origin)}</strong></td>
                <td><strong>${escapeHtml(r.destination)}</strong></td>
                <td>${r.distanceKm} km</td>
                <td>${escapeHtml(r.states)}</td>
                <td>${escapeHtml(r.zones)}</td>
                <td>${r.stopsCount} stops</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

    } else if (activeTab === 'coaches') {
      html = `
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Coach Code</th>
              <th scope="col">Coach Name</th>
              <th scope="col">Coach Category</th>
              <th scope="col">Reserved</th>
              <th scope="col">Hybrid Layout</th>
              <th scope="col">AC State</th>
            </tr>
          </thead>
          <tbody>
            ${results.map(c => `
              <tr class="board-main-row" style="cursor:pointer;" data-id="${escapeHtml(c.code)}">
                <td><strong>${escapeHtml(c.code)}</strong></td>
                <td>${escapeHtml(c.name)}</td>
                <td><span class="badge text-bg-light border">${escapeHtml(c.category)}</span></td>
                <td>${escapeHtml(c.reserved)}</td>
                <td>${escapeHtml(c.hybrid)}</td>
                <td>${escapeHtml(c.AC)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

    } else if (activeTab === 'movements') {
      html = `
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Movement Type</th>
              <th scope="col">Train No</th>
              <th scope="col">Train Name</th>
              <th scope="col">Station</th>
              <th scope="col">Time</th>
              <th scope="col">Platform</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            ${results.map((m, idx) => `
              <tr class="board-main-row" style="cursor:pointer;" data-id="mov-${idx}">
                <td><span class="badge bg-primary text-white">${escapeHtml(m.type)}</span></td>
                <td><a href="train-details.html?train=${m.trainNo}">${escapeHtml(m.trainNo)}</a></td>
                <td><strong>${escapeHtml(m.trainName)}</strong></td>
                <td>${escapeHtml(m.stationName)}</td>
                <td class="fw-bold text-success">${escapeHtml(m.time)}</td>
                <td class="fw-bold text-primary text-end">PF ${m.platform}</td>
                <td>${escapeHtml(m.status)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    container.innerHTML = html;

    // Attach row click expanders for Train Results
    if (activeTab === 'trains') {
      container.querySelectorAll('.board-main-row').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.tagName === 'A') return;
          const id = row.dataset.id;
          if (expandedRows.has(id)) {
            expandedRows.delete(id);
          } else {
            expandedRows.add(id);
          }
          renderResultsTable(results, duration);
        });
      });
    }

    calculateAnalytics(results);
  }

  // Calculate Search Results Analytics Stats
  function calculateAnalytics(results) {
    const listEl = document.getElementById('analyticsList');
    if (!listEl) return;

    if (results.length === 0) {
      listEl.innerHTML = '<div class="text-muted py-3 text-center">Run a search query to calculate analytics stats.</div>';
      return;
    }

    let statsHtml = '';

    if (activeTab === 'trains') {
      let maxDist = 0, minDist = 9999, avgDist = 0;
      results.forEach(t => {
        const d = t.distanceKm || 139;
        if (d > maxDist) maxDist = d;
        if (d < minDist) minDist = d;
        avgDist += d;
      });
      avgDist = Math.round(avgDist / results.length);

      statsHtml = `
        <div class="d-flex justify-content-between mb-1"><strong>Longest Distance:</strong><span>${maxDist} km</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Shortest Distance:</strong><span>${minDist === 9999 ? 0 : minDist} km</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Average Distance:</strong><span>${avgDist} km</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Total Trains Match:</strong><span>${results.length} services</span></div>
      `;
    } else if (activeTab === 'stations') {
      statsHtml = `
        <div class="d-flex justify-content-between mb-1"><strong>Total Stations Match:</strong><span>${results.length} nodes</span></div>
        <div class="d-flex justify-content-between mb-1"><strong>Active Zones:</strong><span>${[...new Set(results.map(s=>s.zone))].join(', ')}</span></div>
      `;
    } else {
      statsHtml = `
        <div class="d-flex justify-content-between mb-1"><strong>Matches count:</strong><span>${results.length} rows</span></div>
      `;
    }

    listEl.innerHTML = statsHtml;
  }

  // Search History Logs (localStorage disabled)
  function saveToSearchHistory(category, count) {
    // Disabled
  }

  function renderSearchHistoryList() {
    const container = document.getElementById('searchHistoryContainer');
    if (!container) return;
    container.innerHTML = '<p class="text-muted mb-0">Search history is disabled.</p>';
  }

  // Saved Searches Logic (localStorage disabled)
  const saveBtn = document.getElementById('btnSaveSearch');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      alert("Saving searches is disabled.");
    });
  }

  function renderSavedSearches() {
    const container = document.getElementById('savedSearchesContainer');
    if (!container) return;
    container.innerHTML = '<p class="small text-muted mb-0">Saved searches are disabled.</p>';
  }

  // Clear Form Filters button
  document.getElementById('btnClearForm')?.addEventListener('click', () => {
    document.getElementById('advSearchForm').reset();
    document.querySelectorAll('.filter-train-cat').forEach(c => c.checked = false);
    document.querySelectorAll('.filter-coach-attr').forEach(c => c.checked = false);
  });

  // Reset all fields buttons
  document.getElementById('btnResetAll')?.addEventListener('click', () => {
    document.getElementById('advSearchForm').reset();
    document.getElementById('universalSearchInput').value = '';
    document.querySelectorAll('.filter-train-cat').forEach(c => c.checked = false);
    document.querySelectorAll('.filter-coach-attr').forEach(c => c.checked = false);
    renderResultsTable([], '0.00');
  });

  // Print results triggers
  document.getElementById('printResultsBtn')?.addEventListener('click', () => {
    window.print();
  });

  // CSV spreadsheet download exporter
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Category,Match Record Info\n';
    
    // General export dump
    csvContent += `"${activeTab}","Search Results Table Data"\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MRRTS_Advanced_Search_${activeTab}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  // Initialize autocompletes
  new StationAutocomplete(document.getElementById('originFilter'));
  new StationAutocomplete(document.getElementById('destinationFilter'));
  new StationAutocomplete(document.getElementById('routeOriginFilter'));
  new StationAutocomplete(document.getElementById('routeDestFilter'));
  new StationAutocomplete(document.getElementById('routeIntermediateFilter'));

  localStorage.removeItem('mrrts_search_history');
  localStorage.removeItem('mrrts_saved_searches');

  switchTab('trains');
  renderSearchHistoryList();
  renderSavedSearches();
  runQuery(); // default run with empty values lists all trains
}
