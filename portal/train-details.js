(function () {
  const { trains, trainTypeBadge, durationLabel } = window.MRRTS_PORTAL;
  const shell = document.getElementById('trainDetailShell');
  const params = new URLSearchParams(window.location.search);
  const trainNo = params.get('train') || trains[0]?.trainNo;
  const train = trains.find(item => item.trainNo === trainNo) || trains[0];

  if (!train) {
    shell.innerHTML = '<div class="empty-state"><div class="empty-illustration" aria-hidden="true">⚠️</div><h1 class="h4">Train not found</h1></div>';
    return;
  }

  document.title = `MRRTS Rail Information Portal - ${train.trainNo}`;
  shell.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between gap-3 align-items-start mb-3">
      <div>
        <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span class="train-type-pill ${trainTypeBadge[train.type]}">${train.type}</span>
          <span class="portal-pill">${train.zone}</span>
          <span class="portal-pill">${train.status}</span>
        </div>
        <h1 class="page-title mb-1">${train.trainNo} · ${train.trainName}</h1>
        <p class="page-subtitle mb-0">${train.origin} → ${train.destination}</p>
      </div>
      <a class="btn btn-primary" href="search.html">Back to Search</a>
    </div>

    <div class="detail-grid mb-3">
      <div class="detail-card"><span class="detail-label">Departure</span><span class="detail-value">${train.departure}</span></div>
      <div class="detail-card"><span class="detail-label">Arrival</span><span class="detail-value">${train.arrival}</span></div>
      <div class="detail-card"><span class="detail-label">Journey Time</span><span class="detail-value">${train.journeyTime}</span></div>
      <div class="detail-card"><span class="detail-label">Distance</span><span class="detail-value">${train.distanceKm} km</span></div>
      <div class="detail-card"><span class="detail-label">Stops</span><span class="detail-value">${train.stops.length}</span></div>
      <div class="detail-card"><span class="detail-label">Average Speed</span><span class="detail-value">${train.averageSpeed}</span></div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100">
          <div class="panel-title-row"><h2 class="panel-title">Coach Composition</h2></div>
          <div class="d-flex flex-wrap gap-2 mb-2">${train.coachSummary.map(item => `<span class="portal-pill">${item}</span>`).join('')}</div>
          <p class="mb-2"><strong>Loco:</strong> ${train.loco}</p>
          <div class="d-flex flex-wrap gap-2">${train.facilities.map(item => `<span class="portal-pill">${item}</span>`).join('')}</div>
        </div>
      </div>
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100">
          <div class="panel-title-row"><h2 class="panel-title">Important Halts</h2></div>
          <ul class="mb-0">${train.importantHalts.map(item => `<li>${item}</li>`).join('')}</ul>
        </div>
      </div>
    </div>

    <div class="panel-block">
      <div class="panel-title-row"><h2 class="panel-title">Complete Timetable</h2><span class="portal-pill">${durationLabel(train.journeyMinutes)}</span></div>
      <div class="table-responsive results-table-wrap">
        <table class="table table-sm mini-table align-middle mb-0">
          <thead>
            <tr>
              <th>#</th><th>Station</th><th class="text-center">Arr</th><th class="text-center">Dep</th><th>Halt</th><th class="text-end">PF</th><th class="text-end">Day</th><th class="text-end">Distance</th><th>Zone</th><th>Address</th>
            </tr>
          </thead>
          <tbody>
            ${train.stops.map((stop, index) => `
              <tr>
                <td>${index + 1}</td>
                <td><strong>${stop.code}</strong> - ${stop.name}</td>
                <td class="text-center mono-time">${stop.arrival}</td>
                <td class="text-center mono-time">${stop.departure}</td>
                <td>${stop.departure === '-' || stop.arrival === '-' ? '—' : '2m'}</td>
                <td class="text-end">${stop.platform}</td>
                <td class="text-end">${stop.day}</td>
                <td class="text-end">${stop.distanceKm} km</td>
                <td>${stop.zone}</td>
                <td>${stop.address}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}());