(async function() {
  const params = new URLSearchParams(window.location.search);
  const lineCode = params.get('line');

  if (!lineCode) {
    const choose = confirm("No railway line was selected. Would you like to go back to the Home page?");
    window.location.href = choose ? "index.html" : "index.html";
    return;
  }

  try {
    // 1. Fetch line details
    const resLine = await fetch(`/lines/${lineCode}`);
    if (!resLine.ok) {
      alert(`Railway Line with code "${lineCode}" not found.`);
      window.location.href = "index.html";
      return;
    }
    const line = await resLine.json();

    // 2. Fetch all lines to identify junction stations (stations that appear in multiple lines)
    const resAll = await fetch('/lines');
    let allLines = [];
    if (resAll.ok) {
      allLines = await resAll.json();
    }

    // Build occurrence count for stations
    const stationLineCounts = {};
    allLines.forEach(l => {
      l.stations.forEach(stn => {
        const code = stn.station_code.toUpperCase();
        stationLineCounts[code] = (stationLineCounts[code] || 0) + 1;
      });
    });

    // Populate metadata UI
    document.getElementById('breadcrumbLineName').textContent = line.line_name;
    document.getElementById('lineTitle').textContent = line.line_name;
    document.getElementById('lineSubtitle').textContent = `${line.gauge} | ${line.total_stations} Stations | ${line.total_distance.toFixed(1)} km`;
    document.getElementById('lineCodePill').textContent = `CODE: ${line.line_code}`;
    document.getElementById('lineGaugePill').textContent = `Gauge: ${line.gauge}`;

    // Populate Spec card
    document.getElementById('specLineCode').textContent = line.line_code;
    
    // Find origin & destination name
    const originStn = line.stations[0];
    const destStn = line.stations[line.stations.length - 1];
    
    document.getElementById('specOrigin').textContent = `${originStn.station_name} (${originStn.station_code})`;
    document.getElementById('specDestination').textContent = `${destStn.station_name} (${destStn.station_code})`;
    document.getElementById('specDistance').textContent = `${line.total_distance.toFixed(1)} km`;
    document.getElementById('specStationsCount').textContent = line.total_stations;
    document.getElementById('specGauge').textContent = line.gauge;
    
    const statusBadge = document.getElementById('specStatus');
    statusBadge.textContent = line.status;
    if (line.status !== 'Active') {
      statusBadge.className = 'badge bg-warning text-dark';
    } else {
      statusBadge.className = 'badge bg-success';
    }

    document.getElementById('statsCountBadge').textContent = `${line.total_stations} Stations`;

    // Populate sequence table
    const tableBody = document.getElementById('stationSequenceBody');
    tableBody.innerHTML = '';

    line.stations.forEach((stn, index) => {
      const isTerminal = (index === 0 || index === line.stations.length - 1);
      const isJunction = !isTerminal && (stationLineCounts[stn.station_code.toUpperCase()] > 1);

      let typeBadge = '<span class="badge bg-secondary">Regular</span>';
      if (isTerminal) {
        typeBadge = '<span class="badge badge-terminal">Terminal</span>';
      } else if (isJunction) {
        typeBadge = '<span class="badge badge-junction">Junction</span>';
      }

      const row = document.createElement('tr');
      row.className = 'station-row';
      row.addEventListener('click', () => {
        window.location.href = `station-details.html?station=${stn.station_code}`;
      });

      row.innerHTML = `
        <th scope="row">${stn.sequence_number}</th>
        <td><code>${stn.station_code}</code></td>
        <td><strong>${stn.station_name}</strong></td>
        <td class="text-end">${stn.distance_mark.toFixed(1)} km</td>
        <td class="text-end">${stn.section_distance.toFixed(1)} km</td>
        <td>${typeBadge}</td>
      `;
      tableBody.appendChild(row);
    });

  } catch (err) {
    console.error("Error loading line details:", err);
    alert("Could not load line details. Please make sure the backend server is running.");
  }
})();
