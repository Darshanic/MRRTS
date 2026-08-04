// Admin Portal Javascript Controller
(function() {
  
  // Auth state check
  function checkAuth() {
    const isLoggedIn = sessionStorage.getItem('mrrts-admin-logged-in') === 'true';
    if (!isLoggedIn) {
      document.getElementById('loginOverlay').style.display = 'flex';
      document.getElementById('adminContentContainer').style.display = 'none';
    } else {
      document.getElementById('loginOverlay').style.display = 'none';
      document.getElementById('adminContentContainer').style.display = 'flex';
      initPortal();
    }
  }

  // Handle Login
  document.getElementById('loginForm').addEventListener('submit', event => {
    event.preventDefault();
    const user = document.getElementById('usernameInput').value.trim();
    const pass = document.getElementById('passwordInput').value;
    
    if (user === 'admin' && pass === 'admin123') {
      sessionStorage.setItem('mrrts-admin-logged-in', 'true');
      document.getElementById('loginError').classList.add('d-none');
      checkAuth();
    } else {
      document.getElementById('loginError').classList.remove('d-none');
    }
  });

  // Handle Logout
  document.getElementById('adminSignOutBtn').addEventListener('click', () => {
    sessionStorage.removeItem('mrrts-admin-logged-in');
    checkAuth();
  });

  // Global State
  let stationsList = [];
  let stationCodes = new Set();
  let stationLookup = {};
  let railwayLines = [];
  let activeTab = 'dashboard';
  
  // Lines Pagination State
  let linesPage = 1;
  const linesPerPage = 8;
  let linesFiltered = [];

  // Edit / Create State
  let sequenceList = [];
  let editingLineCode = null; // null for Create, string code for Edit

  // Mismatch mappings helper for CSV imports
  const mismatchMap = {
    'abalavadi': 'AB', 'aravattigekoppalu': 'AVK', 'ballale': 'BSE', 'ballenahalli': 'BILL',
    'belavatta': 'BLV', 'belawadi-huyilalu': 'BHR', 'bevinahalli': 'BVN', 'bhugathagahalli': 'BGM',
    'chandaglau (k)': 'CDK', 'chikkabanasawadi': 'Mandya', 'chikkamulagudu': 'CMM', 'chikkanahalli': 'CHK',
    'chikkavaddaragudi': 'CV', 'chowhalli - nilasoge': 'CNI', 'chunchangiri': 'CCH', 'dadadahalli': 'DDZ',
    'devarayanapura': 'DEV', 'eranagere': 'VEEM', 'ganjigere': 'GNJ', 'hadanuru': 'HDZ', 'haralekere': 'NRK',
    'hebbal': 'HBB', 'honaganahalli': 'HNG', 'k m doddi': 'KMB', 'kammanahalli': 'RMM', 'kanakanahalli': 'KRKN',
    'kanthooru': 'KNT', 'kaveri': 'KVR', 'kilaghatta': 'KLG', 'kodavatti': 'KOW', 'kodi hosur': 'KODH',
    'kodimaranahalli': 'KDM', 'kyathumgere': 'KYT', 'madrahalli': 'MDL', 'marachankanahalli': 'MCH',
    'maradahalli': 'MRDH', 'mudaganduru': 'MUD', 'nidghatta': 'NDX', 'nidhaghatta (m)': 'NDM',
    'nilanahalli': 'NEE', 'padavalapattana': 'PDP', 'sathegala road': 'SRX', 'shamboonahalli': 'SHM',
    'shankanahalli': 'SKL', 'shrirangapattana': 'S', 'sithapura': 'SET', 'sowdenahalli': 'SOD',
    'tadagavadi': 'TGD', 'talagavadi': 'TLW', 'talakadu devasthana': 'TLT', 'tirumalapura': 'TIR',
    'vaaddarahalli (s)': 'VDS', 'yachegowdanhalli': 'YCHG', 'mandya': 'MYA', 'k.shettyhalli': 'KSS',
    'k.kommenahalli': 'KKM', 'krishna raja sagara': 'KRS', 'jakkanahalli': 'JKK', 'santhekasalagere': 'SKS',
    'pura': 'PURM', 'mahadevapura (p)': 'MHD', 'lingambudhipalya': 'LIP', 'hampapura(k)': 'HMPK',
    'kallahalli': 'MYAK', 'kalenahalli': 'KLL', 'saraguru': 'SRM'
  };

  // Run Auth Check on Page Load
  checkAuth();

  // Initialize Admin Portal
  async function initPortal() {
    await loadBaseData();
    setupNavigation();
    showView('dashboard');
  }

  // Fetch Base Data
  async function loadBaseData() {
    try {
      // 1. Fetch Stations list
      // Since data.js exports `stations` globally or via ESM, let's load it dynamically.
      // We can also fetch the stations list from server.js if needed, but since it is loaded in server memory,
      // we can load data.js using a script tag or load it inline.
      // For ease of use, let's fetch data.js content and parse it locally or query /lines endpoints.
      const resLines = await fetch('/lines');
      if (resLines.ok) {
        railwayLines = await resLines.json();
      }
      
      // Load stations from data.js
      const resData = await fetch('/data.js');
      if (resData.ok) {
        const text = await resData.text();
        const match = text.match(/export const stations = \[(.*?)\];\s*(?:export|function|\Z)/s);
        if (match) {
          stationsList = JSON.parse('[' + match[1].replace(/,\s*$/, '') + ']');
        }
      }
      
      if (!stationsList.length) {
        // Fallback standard stations list if fetch fails
        stationsList = [
          { code: 'MYA', name: 'Mandya Central', division: 'Mandya', type: 'Regular', city: 'Mandya' },
          { code: 'MYS', name: 'Mysuru Central', division: 'Mysuru', type: 'Regular', city: 'Mysuru' }
        ];
      }

      stationCodes = new Set(stationsList.map(s => s.code.toUpperCase()));
      stationLookup = {};
      stationsList.forEach(s => {
        stationLookup[s.code.toUpperCase()] = s;
      });

      // Build station suggestions datalist if not exists
      let datalist = document.getElementById('stationSuggestions');
      if (!datalist) {
        datalist = document.createElement('datalist');
        datalist.id = 'stationSuggestions';
        document.body.appendChild(datalist);
      }
      datalist.innerHTML = stationsList.map(s => `<option value="${s.code}">${s.name} (${s.division})</option>`).join('');

    } catch (e) {
      console.error("Failed to load initial data:", e);
    }
  }

  // View switcher
  function showView(viewId) {
    document.querySelectorAll('.admin-view').forEach(v => v.style.display = 'none');
    document.querySelectorAll('.admin-nav-link').forEach(l => l.classList.remove('active'));
    
    if (viewId === 'dashboard') {
      document.getElementById('viewDashboard').style.display = 'block';
      document.getElementById('tabDashboardLink').classList.add('active');
      renderDashboard();
    } else if (viewId === 'lines') {
      document.getElementById('viewLines').style.display = 'block';
      document.getElementById('tabLinesLink').classList.add('active');
      renderLinesList();
    } else if (viewId === 'stations') {
      document.getElementById('viewStations').style.display = 'block';
      document.getElementById('tabStationsLink').classList.add('active');
      renderStationsList();
    } else if (viewId === 'audits') {
      document.getElementById('viewAudits').style.display = 'block';
      document.getElementById('tabAuditLink').classList.add('active');
      renderAuditLogs();
    }
    activeTab = viewId;
  }

  // Navigation handlers
  function setupNavigation() {
    document.getElementById('tabDashboardLink').addEventListener('click', e => { e.preventDefault(); showView('dashboard'); });
    document.getElementById('tabLinesLink').addEventListener('click', e => { e.preventDefault(); showView('lines'); });
    document.getElementById('tabStationsLink').addEventListener('click', e => { e.preventDefault(); showView('stations'); });
    document.getElementById('tabAuditLink').addEventListener('click', e => { e.preventDefault(); showView('audits'); });

    // Buttons
    document.getElementById('btnCreateLineView').addEventListener('click', () => showCreateLinePanel());
    document.getElementById('btnImportCSVView').addEventListener('click', () => showImportCSVPanel());
    document.getElementById('btnCancelCreate').addEventListener('click', () => hideActionPanels());
    document.getElementById('btnCancelCreate2').addEventListener('click', () => hideActionPanels());
    document.getElementById('btnCancelImport').addEventListener('click', () => hideActionPanels());
    document.getElementById('btnCancelImport2').addEventListener('click', () => hideActionPanels());
    
    // Inputs
    document.getElementById('lineSearchInput').addEventListener('input', () => { linesPage = 1; renderLinesList(); });
    document.getElementById('lineStatusFilter').addEventListener('change', () => { linesPage = 1; renderLinesList(); });
    document.getElementById('lineGaugeFilter').addEventListener('change', () => { linesPage = 1; renderLinesList(); });

    // Forms
    document.getElementById('createLineForm').addEventListener('submit', handleSaveLine);
    document.getElementById('btnCreateAddStation').addEventListener('click', () => addSequenceRow());
    
    // Import handlers
    document.getElementById('csvFileInput').addEventListener('change', handleCSVFileSelect);
    document.getElementById('btnExecuteImport').addEventListener('click', executeCSVImport);
  }

  // Dashboard Renderer
  async function renderDashboard() {
    // Refresh lines count
    const resLines = await fetch('/lines');
    if (resLines.ok) {
      railwayLines = await resLines.json();
    }

    const totalLines = railwayLines.length;
    
    // Count unique stations connected
    const uniqueStns = new Set();
    let totalLength = 0;
    let activeLines = 0;
    let branchLines = 0;
    
    railwayLines.forEach(l => {
      l.stations.forEach(stn => uniqueStns.add(stn.station_code.toUpperCase()));
      totalLength += l.total_distance;
      if (l.status === 'Active') activeLines += 1;
      if (l.line_name.toLowerCase().includes('branch') || l.line_code.toLowerCase().includes('branch') || l.line_code.toLowerCase().includes('bypass')) {
        branchLines += 1;
      }
    });

    document.getElementById('statTotalLines').textContent = totalLines;
    document.getElementById('statTotalStations').textContent = uniqueStns.size;
    document.getElementById('statRouteLength').textContent = `${totalLength.toFixed(1)} km`;
    document.getElementById('statActiveLines').textContent = activeLines;
    document.getElementById('statBranchLines').textContent = branchLines;

    // Load Audit Count
    const resLogs = await fetch('/audit-logs');
    let logs = [];
    if (resLogs.ok) {
      logs = await resLogs.json();
    }
    document.getElementById('statAuditCount').textContent = logs.length;

    // Render Recent Lines
    const sorted = [...railwayLines].sort((a,b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));
    const recentBody = document.querySelector('#dashboardRecentLinesTable tbody');
    recentBody.innerHTML = sorted.slice(0, 5).map(l => {
      const dateStr = new Date(l.updated_at || l.created_at).toLocaleString();
      return `
        <tr>
          <td><code>${l.line_code}</code></td>
          <td><strong>${l.line_name}</strong></td>
          <td class="text-end">${l.total_stations}</td>
          <td class="text-end">${l.total_distance.toFixed(1)} km</td>
          <td>${dateStr}</td>
        </tr>
      `;
    }).join('');
  }

  // Lines List Renderer
  function renderLinesList() {
    hideActionPanels();

    const searchVal = document.getElementById('lineSearchInput').value.trim().toLowerCase();
    const statusVal = document.getElementById('lineStatusFilter').value;
    const gaugeVal = document.getElementById('lineGaugeFilter').value;

    linesFiltered = railwayLines.filter(line => {
      if (statusVal && line.status !== statusVal) return false;
      if (gaugeVal && line.gauge !== gaugeVal) return false;
      if (searchVal) {
        return (
          line.line_code.toLowerCase().includes(searchVal) ||
          line.line_name.toLowerCase().includes(searchVal) ||
          line.origin_station_code.toLowerCase().includes(searchVal) ||
          line.destination_station_code.toLowerCase().includes(searchVal) ||
          line.stations.some(stn => stn.station_code.toLowerCase().includes(searchVal) || stn.station_name.toLowerCase().includes(searchVal))
        );
      }
      return true;
    });

    const total = linesFiltered.length;
    const pages = Math.max(1, Math.ceil(total / linesPerPage));
    if (linesPage > pages) linesPage = pages;
    const start = (linesPage - 1) * linesPerPage;
    const pageItems = linesFiltered.slice(start, start + linesPerPage);

    document.getElementById('linesPaginationSummary').textContent = total ? `Showing ${start + 1} to ${Math.min(start + linesPerPage, total)} of ${total} lines` : 'No lines to show';

    const body = document.getElementById('linesTableBody');
    if (!total) {
      body.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-secondary">No matching railway lines found.</td></tr>`;
      renderLinesPagination(1, 1);
      return;
    }

    body.innerHTML = pageItems.map(l => {
      return `
        <tr>
          <td><code>${l.line_code}</code></td>
          <td><strong>${l.line_name}</strong></td>
          <td>${l.origin_station_code}</td>
          <td>${l.destination_station_code}</td>
          <td class="text-end">${l.total_stations}</td>
          <td class="text-end">${l.total_distance.toFixed(1)} km</td>
          <td><span class="badge text-bg-secondary font-size-11">${l.gauge}</span></td>
          <td><span class="badge ${l.status === 'Active' ? 'bg-success' : 'bg-warning text-dark'}">${l.status}</span></td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-primary me-1" onclick="MRRTS_Admin.editLine('${l.line_code}')">Edit</button>
            <button class="btn btn-sm btn-outline-danger" onclick="MRRTS_Admin.deleteLine('${l.line_code}')">Delete</button>
          </td>
        </tr>
      `;
    }).join('');

    renderLinesPagination(linesPage, pages);
  }

  function renderLinesPagination(page, totalPages) {
    const list = document.getElementById('linesPaginationList');
    if (totalPages <= 1) {
      list.innerHTML = '';
      return;
    }
    const pages = [];
    const push = (label, target, disabled = false, active = false) => pages.push(`<li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}"><button class="page-link" type="button" data-lines-page="${target}" ${disabled ? 'disabled' : ''}>${label}</button></li>`);
    push('«', Math.max(1, page - 1), page === 1);
    for (let i = 1; i <= totalPages; i += 1) push(String(i), i, false, i === page);
    push('»', Math.min(totalPages, page + 1), page === totalPages);
    list.innerHTML = pages.join('');
    
    list.querySelectorAll('[data-lines-page]').forEach(button => button.addEventListener('click', () => {
      linesPage = Number(button.dataset.linesPage);
      renderLinesList();
    }));
  }

  // Hide edit/create panels and show list view
  function hideActionPanels() {
    document.getElementById('linesListSection').style.display = 'block';
    document.getElementById('linesCreateSection').style.display = 'none';
    document.getElementById('linesImportSection').style.display = 'none';
  }

  // Show create form
  function showCreateLinePanel() {
    editingLineCode = null;
    document.getElementById('createLineTitle').textContent = "Create Railway Line";
    document.getElementById('createLineForm').reset();
    document.getElementById('createLineCode').disabled = false;
    
    document.getElementById('linesListSection').style.display = 'none';
    document.getElementById('linesCreateSection').style.display = 'block';
    document.getElementById('linesImportSection').style.display = 'none';
    
    sequenceList = [];
    renderSequenceEditor();
    
    // Add two empty rows to start with
    addSequenceRow();
    addSequenceRow();
  }

  // Show import panel
  function showImportCSVPanel() {
    document.getElementById('linesListSection').style.display = 'none';
    document.getElementById('linesCreateSection').style.display = 'none';
    document.getElementById('linesImportSection').style.display = 'block';
    
    document.getElementById('importLineCode').value = '';
    document.getElementById('importLineName').value = '';
    document.getElementById('csvFileInput').value = '';
    
    document.getElementById('importSummaryBox').classList.add('d-none');
    document.getElementById('btnExecuteImport').disabled = true;
  }

  // Station Sequence Renderer
  function renderSequenceEditor() {
    const container = document.getElementById('createSequenceContainer');
    container.innerHTML = '';

    sequenceList.forEach((stn, index) => {
      const row = document.createElement('div');
      row.className = 'sequence-item';
      
      row.innerHTML = `
        <span class="fw-bold px-1" style="min-width: 30px;">#${index + 1}</span>
        <div style="flex: 2;">
          <input type="text" class="form-control form-control-sm" placeholder="Station Code" value="${stn.station_code || ''}" list="stationSuggestions" onchange="MRRTS_Admin.updateRowCode(${index}, this.value)" />
        </div>
        <div style="flex: 3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" class="small text-secondary">
          <span id="label-stn-${index}">${stn.station_name || 'Select station code...'}</span>
        </div>
        <div style="width: 120px;">
          <input type="number" step="0.1" class="form-control form-control-sm text-end" placeholder="Gap (km)" value="${stn.section_distance}" ${index === 0 ? 'disabled' : ''} oninput="MRRTS_Admin.updateRowDistance(${index}, this.value)" />
        </div>
        <div style="width: 120px;">
          <input type="number" step="0.1" class="form-control form-control-sm text-end" placeholder="Mark (km)" value="${stn.distance_mark}" disabled />
        </div>
        <div class="d-flex gap-1">
          <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" ${index === 0 ? 'disabled' : ''} onclick="MRRTS_Admin.moveRowUp(${index})">▲</button>
          <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" ${index === sequenceList.length - 1 ? 'disabled' : ''} onclick="MRRTS_Admin.moveRowDown(${index})">▼</button>
          <button type="button" class="btn btn-sm btn-outline-danger py-0 px-1" onclick="MRRTS_Admin.deleteRow(${index})">❌</button>
        </div>
      `;
      container.appendChild(row);
    });
  }

  // Update a row's code
  window.MRRTS_Admin = window.MRRTS_Admin || {};
  
  MRRTS_Admin.updateRowCode = function(index, code) {
    const codeUpper = code.trim().toUpperCase();
    sequenceList[index].station_code = codeUpper;
    
    const lookup = stationLookup[codeUpper];
    if (lookup) {
      sequenceList[index].station_name = lookup.name;
    } else {
      sequenceList[index].station_name = '';
    }
    renderSequenceEditor();
  };

  // Update distance
  MRRTS_Admin.updateRowDistance = function(index, dist) {
    sequenceList[index].section_distance = Number(dist) || 0.0;
    recalculateDistanceMarks();
    renderSequenceEditor();
  };

  // Recalculate cumulative marks automatically
  function recalculateDistanceMarks() {
    let currentMark = 0.0;
    sequenceList.forEach((stn, index) => {
      if (index === 0) {
        stn.section_distance = 0.0;
      }
      currentMark += stn.section_distance;
      stn.distance_mark = Number(currentMark.toFixed(1));
    });
  }

  // Add Row
  function addSequenceRow() {
    sequenceList.push({
      station_code: '',
      station_name: '',
      section_distance: 0.0,
      distance_mark: 0.0,
      sequence_number: sequenceList.length + 1
    });
    recalculateDistanceMarks();
    renderSequenceEditor();
  }

  // Row Manipulation
  MRRTS_Admin.moveRowUp = function(index) {
    if (index === 0) return;
    const temp = sequenceList[index];
    sequenceList[index] = sequenceList[index - 1];
    sequenceList[index - 1] = temp;
    recalculateDistanceMarks();
    renderSequenceEditor();
  };

  MRRTS_Admin.moveRowDown = function(index) {
    if (index === sequenceList.length - 1) return;
    const temp = sequenceList[index];
    sequenceList[index] = sequenceList[index + 1];
    sequenceList[index + 1] = temp;
    recalculateDistanceMarks();
    renderSequenceEditor();
  };

  MRRTS_Admin.deleteRow = function(index) {
    sequenceList.splice(index, 1);
    recalculateDistanceMarks();
    renderSequenceEditor();
  };

  // Edit Line Handler
  MRRTS_Admin.editLine = function(code) {
    const line = railwayLines.find(l => l.line_code.toUpperCase() === code.toUpperCase());
    if (!line) return;

    editingLineCode = code;
    document.getElementById('createLineTitle').textContent = `Edit Railway Line: ${line.line_code}`;
    
    document.getElementById('createLineCode').value = line.line_code;
    document.getElementById('createLineCode').disabled = true;
    document.getElementById('createLineName').value = line.line_name;
    document.getElementById('createLineGauge').value = line.gauge;

    document.getElementById('linesListSection').style.display = 'none';
    document.getElementById('linesCreateSection').style.display = 'block';
    
    sequenceList = line.stations.map(stn => ({
      station_code: stn.station_code,
      station_name: stn.station_name,
      section_distance: stn.section_distance,
      distance_mark: stn.distance_mark,
      sequence_number: stn.sequence_number
    }));
    
    renderSequenceEditor();
  };

  // Delete Line Handler
  MRRTS_Admin.deleteLine = async function(code) {
    const proceed = confirm(`Are you sure you want to delete railway line ${code}? This action is irreversible.`);
    if (!proceed) return;

    try {
      const res = await fetch(`/lines/${code}`, {
        method: 'DELETE',
        headers: { 'x-admin-user': 'admin' }
      });
      if (res.ok) {
        alert("Railway line deleted successfully.");
        // Refresh local lines list
        const resLines = await fetch('/lines');
        if (resLines.ok) {
          railwayLines = await resLines.json();
          renderLinesList();
        }
      } else {
        const err = await res.json();
        alert(`Error: ${err.error || 'Failed to delete line.'}`);
      }
    } catch (e) {
      alert("Error deleting line: Connection failed.");
    }
  };

  // Save / Update Line Action
  async function handleSaveLine(event) {
    event.preventDefault();
    
    const code = document.getElementById('createLineCode').value.trim().toUpperCase();
    const name = document.getElementById('createLineName').value.trim();
    const gauge = document.getElementById('createLineGauge').value;

    // Validate that sequence contains at least 2 rows
    const validRows = sequenceList.filter(s => s.station_code.trim());
    if (validRows.length < 2) {
      alert("Error: A railway line must contain at least 2 stations.");
      return;
    }

    // Double check that all selected codes exist
    for (let r of validRows) {
      if (!stationCodes.has(r.station_code)) {
        alert(`Error: Station code "${r.station_code}" is not defined in the Station Master database.`);
        return;
      }
    }

    // Format stations sequence payload
    const stationsPayload = validRows.map((stn, index) => ({
      station_code: stn.station_code,
      distance_mark: stn.distance_mark,
      section_distance: stn.section_distance,
      sequence_number: index + 1
    }));

    const payload = {
      line_code: code,
      line_name: name,
      origin_station_code: stationsPayload[0].station_code,
      destination_station_code: stationsPayload[stationsPayload.length - 1].station_code,
      status: 'Active',
      gauge: gauge,
      stations: stationsPayload
    };

    const isEdit = editingLineCode !== null;
    const url = isEdit ? `/lines/${editingLineCode}` : '/lines';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-user': 'admin'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        alert("Railway line saved successfully.");
        // Refresh local lines list
        const resLines = await fetch('/lines');
        if (resLines.ok) {
          railwayLines = await resLines.json();
          hideActionPanels();
          renderLinesList();
        }
      } else {
        const err = await res.json();
        alert(`Error: ${err.error || 'Failed to save line.'}`);
      }
    } catch (e) {
      alert("Error saving line: Connection failed.");
    }
  }

  // --- CSV Importer Engine ---
  let parsedImportPayload = null;

  function handleCSVFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
      processCSVContent(e.target.result);
    };
    reader.readAsText(file);
  }

  function processCSVContent(csvText) {
    const lines = csvText.split('\n');
    const parsedStations = [];
    const errors = [];

    // Helper normalization matching logic
    const normalizeStr = str => str.toLowerCase().replace(/[^a-z0-9]/g, '').trim();

    const normalizedStnNames = {};
    stationsList.forEach(s => {
      normalizedStnNames[normalizeStr(s.name)] = s;
      normalizedStnNames[normalizeStr(s.code)] = s;
    });

    lines.forEach((line, index) => {
      const lineStrip = line.trim();
      if (!lineStrip) return;

      // Skip headers
      if (lineStrip.toLowerCase().includes('station name') || lineStrip.toLowerCase().includes('column1') || lineStrip.toLowerCase().includes('railway safety') || lineStrip.toLowerCase().includes('total distance') || lineStrip.toLowerCase().includes('total')) {
        return;
      }

      // Split by tab or comma
      const parts = line.split('\t').map(p => p.trim()).filter(p => p);
      if (parts.length < 3) return;

      const rawStnName = parts[0];
      const distMarkStr = parts[parts.length - 2];
      const sectionDistStr = parts[parts.length - 1];

      // Find matching station code
      let matchedCode = null;
      
      // 1. Direct mismatch map translation
      const cleanRawName = rawStnName.replace(/\([a-zA-Z0-9\s]+\)/g, '').trim();
      const normRaw = normalizeStr(cleanRawName);
      
      const mapped = mismatchMap[normRaw] || mismatchMap[normalizeStr(rawStnName)];
      if (mapped) {
        matchedCode = mapped;
      } else {
        // 2. Exact match in Station Master
        const lookup = normalizedStnNames[normalizeStr(rawStnName)];
        if (lookup) {
          matchedCode = lookup.code;
        }
      }

      if (!matchedCode) {
        errors.push(`Row ${index + 1}: Unrecognized station name/code "${rawStnName}".`);
        return;
      }

      // Parse distances
      const cleanNum = s => parseFloat(s.replace(/[^\d.-]/g, '')) || 0.0;
      const distMark = cleanNum(distMarkStr);
      const sectionDist = cleanNum(sectionDistStr);

      parsedStations.push({
        station_code: matchedCode.toUpperCase(),
        distance_mark: distMark,
        section_distance: sectionDist
      });
    });

    const summaryBox = document.getElementById('importSummaryBox');
    const errorsBox = document.getElementById('importErrorsBox');
    const successBox = document.getElementById('importSuccessBox');
    const executeBtn = document.getElementById('btnExecuteImport');

    summaryBox.classList.remove('d-none');
    
    if (errors.length > 0) {
      errorsBox.classList.remove('d-none');
      errorsBox.innerHTML = `<strong>Errors detected:</strong><ul class="mb-0 mt-1">${errors.map(err => `<li>${err}</li>`).join('')}</ul>`;
      successBox.classList.add('d-none');
      executeBtn.disabled = true;
      parsedImportPayload = null;
    } else {
      errorsBox.classList.add('d-none');
      successBox.classList.remove('d-none');
      
      // Auto-sequence numbering
      parsedStations.forEach((stn, index) => {
        stn.sequence_number = index + 1;
      });

      successBox.innerHTML = `<strong>File parsed successfully!</strong> Connection holds ${parsedStations.length} sequence stations cleanly.`;
      executeBtn.disabled = false;
      parsedImportPayload = parsedStations;
    }
  }

  // Execute CSV Import POST request
  async function executeCSVImport() {
    const code = document.getElementById('importLineCode').value.trim().toUpperCase();
    const name = document.getElementById('importLineName').value.trim();
    const gauge = document.getElementById('importLineGauge').value;

    if (!code || !name || !parsedImportPayload) {
      alert("Please ensure all fields are filled and a valid CSV has been loaded.");
      return;
    }

    const payload = {
      line_code: code,
      line_name: name,
      origin_station_code: parsedImportPayload[0].station_code,
      destination_station_code: parsedImportPayload[parsedImportPayload.length - 1].station_code,
      status: 'Active',
      gauge: gauge,
      stations: parsedImportPayload
    };

    try {
      const res = await fetch('/lines', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-user': 'admin'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        alert("Railway line imported and registered successfully.");
        // Refresh local lines list
        const resLines = await fetch('/lines');
        if (resLines.ok) {
          railwayLines = await resLines.json();
          hideActionPanels();
          renderLinesList();
        }
      } else {
        const err = await res.json();
        alert(`Error: ${err.error || 'Import request rejected.'}`);
      }
    } catch (e) {
      alert("Error importing line: Connection failed.");
    }
  }

  // Stations Master listing Renderer
  function renderStationsList() {
    const body = document.getElementById('stationMasterBody');
    body.innerHTML = stationsList.map(s => {
      return `
        <tr>
          <td><code>${s.code}</code></td>
          <td><strong>${s.name}</strong></td>
          <td>${s.division}</td>
          <td>${s.city}</td>
          <td><span class="badge bg-secondary">${s.type}</span></td>
        </tr>
      `;
    }).join('');
  }

  // Audit Logs Renderer
  async function renderAuditLogs() {
    const body = document.getElementById('auditLogsBody');
    try {
      const res = await fetch('/audit-logs');
      if (res.ok) {
        const logs = await res.json();
        if (logs.length === 0) {
          body.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-secondary">No audit logs found.</td></tr>`;
          return;
        }
        body.innerHTML = logs.map(log => {
          const timeStr = new Date(log.timestamp).toLocaleString();
          return `
            <tr>
              <td>${timeStr}</td>
              <td><code>${log.admin}</code></td>
              <td><span class="badge text-bg-light border">${log.action}</span></td>
              <td><code>${log.target}</code></td>
              <td>${log.summary}</td>
            </tr>
          `;
        }).join('');
      } else {
        body.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-danger">Failed to load audit logs.</td></tr>`;
      }
    } catch (e) {
      body.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-danger">Connection failed.</td></tr>`;
    }
  }

})();
