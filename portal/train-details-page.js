import { trainTypeBadge, durationLabel, trains } from './data-module.js';
import { escapeHtml } from './utils.js';

export function initTrainDetailsPage() {
  const shell = document.getElementById('trainDetailShell');
  if (!shell) return;

  const params = new URLSearchParams(window.location.search);
  const trainNo = params.get('train') || trains[0]?.trainNo;
  const train = trains.find(item => item.trainNo === trainNo) || trains[0];

  if (!train) {
    shell.innerHTML = `
      <div class="empty-state p-5 text-center">
        <div class="empty-illustration fs-1 mb-3" aria-hidden="true">⚠️</div>
        <h2 class="h4 mb-2">Train information is unavailable.</h2>
        <p class="portal-muted mb-4">No train records currently exist in the database.</p>
        <div class="d-flex justify-content-center gap-2">
          <a href="search.html" class="btn btn-primary">Back to Search</a>
          <a href="index.html" class="btn btn-outline-secondary">Return Home</a>
        </div>
      </div>
    `;
    return;
  }

  document.title = `MRRTS Rail Information Portal - ${train.trainNo}`;
  shell.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between gap-3 align-items-start mb-3">
      <div>
        <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span class="train-type-pill ${trainTypeBadge[train.type]}">${escapeHtml(train.type)}</span>
          <span class="portal-pill">${escapeHtml(train.zone)}</span>
          <span class="portal-pill">${escapeHtml(train.status)}</span>
        </div>
        <h1 class="page-title mb-1">${escapeHtml(train.trainNo)} · ${escapeHtml(train.trainName)}</h1>
        <p class="page-subtitle mb-0">${escapeHtml(train.origin)} → ${escapeHtml(train.destination)}</p>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <a class="btn btn-outline-primary" href="timetable.html?train=${escapeHtml(train.trainNo)}">Complete Timetable</a>
        <a class="btn btn-outline-primary" href="coach-composition.html?train=${escapeHtml(train.trainNo)}">Coach Composition</a>
        <a class="btn btn-secondary" href="search.html">Back to Search</a>
      </div>
    </div>

    <div class="detail-grid mb-3">
      <div class="detail-card"><span class="detail-label">Departure</span><span class="detail-value">${escapeHtml(train.departure)}</span></div>
      <div class="detail-card"><span class="detail-label">Arrival</span><span class="detail-value">${escapeHtml(train.arrival)}</span></div>
      <div class="detail-card"><span class="detail-label">Journey Time</span><span class="detail-value">${escapeHtml(train.journeyTime)}</span></div>
      <div class="detail-card"><span class="detail-label">Distance</span><span class="detail-value">${escapeHtml(String(train.distanceKm))} km</span></div>
      <div class="detail-card"><span class="detail-label">Stops</span><span class="detail-value">${escapeHtml(String(train.stops.length))}</span></div>
      <div class="detail-card"><span class="detail-label">Average Speed</span><span class="detail-value">${escapeHtml(String(train.averageSpeed))}</span></div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100">
          <div class="panel-title-row"><h2 class="panel-title"><a href="coach-composition.html?train=${escapeHtml(train.trainNo)}" class="text-decoration-none">Coach Composition →</a></h2></div>
          <div class="d-flex flex-wrap gap-2 mb-2">${train.coachSummary.map(item => `<span class="portal-pill">${escapeHtml(item)}</span>`).join('')}</div>
          <p class="mb-2"><strong>Loco:</strong> ${escapeHtml(train.loco)}</p>
          <div class="d-flex flex-wrap gap-2">${train.facilities.map(item => `<span class="portal-pill">${escapeHtml(item)}</span>`).join('')}</div>
        </div>
      </div>
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100">
          <div class="panel-title-row"><h2 class="panel-title">Important Halts</h2></div>
          <ul class="mb-0">${train.importantHalts.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        </div>
      </div>
    </div>

    <div class="panel-block">
      <div class="panel-title-row"><h2 class="panel-title"><a href="timetable.html?train=${escapeHtml(train.trainNo)}" class="text-decoration-none">Complete Timetable →</a></h2><span class="portal-pill">${durationLabel(train.journeyMinutes)}</span></div>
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
                <td><strong>${escapeHtml(stop.code)}</strong> - ${escapeHtml(stop.name)}</td>
                <td class="text-center mono-time">${escapeHtml(stop.arrival)}</td>
                <td class="text-center mono-time">${escapeHtml(stop.departure)}</td>
                <td>${stop.departure === '-' || stop.arrival === '-' ? '—' : '2m'}</td>
                <td class="text-end">${escapeHtml(stop.platform)}</td>
                <td class="text-end">${escapeHtml(String(stop.day))}</td>
                <td class="text-end">${escapeHtml(String(stop.distanceKm))} km</td>
                <td>${escapeHtml(stop.zone)}</td>
                <td>${escapeHtml(stop.address)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}