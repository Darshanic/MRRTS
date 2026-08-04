import { trainTypeBadge, durationLabel, trains } from './data-module.js';
import { escapeHtml } from './utils.js';

export function initTrainDetailsPage() {
  const shell = document.getElementById('trainDetailShell');
  if (!shell) return;

  const params = new URLSearchParams(window.location.search);
  const trainNo = params.get('train') || (trains[0] ? trains[0].trainNo : '');
  const train = trains.find(item => item.trainNo === trainNo);

  if (!train) {
    shell.innerHTML = `
      <div class="empty-state p-5 text-center">
        <div class="empty-illustration fs-1 mb-3" aria-hidden="true">⚠️</div>
        <h2 class="h4 mb-2">Train information is unavailable.</h2>
        <p class="portal-muted mb-4">The train record for "${escapeHtml(trainNo)}" could not be found in the database.</p>
        <div class="d-flex justify-content-center gap-2">
          <a href="search.html" class="btn btn-primary">Back to Search</a>
          <a href="index.html" class="btn btn-outline-secondary">Return Home</a>
        </div>
      </div>
    `;
    return;
  }

  document.title = `MRRTS Rail Information Portal - ${train.trainNo}`;

  // Running status: Active/Suspended/Special
  let runningStatus = 'Active';
  if (train.status) {
    if (train.status.toLowerCase().includes('suspend')) {
      runningStatus = 'Suspended';
    } else if (train.status.toLowerCase().includes('special')) {
      runningStatus = 'Special';
    }
  }

  // Running days
  let runningDaysText = 'Daily';
  if (train.runningDays && train.runningDays.length > 0 && train.runningDays.length < 7) {
    runningDaysText = train.runningDays.map(d => d.slice(0, 3)).join(', ');
  }

  // Maximum permissible speed
  let mps = '110 km/h';
  if (['Rajdhani', 'Shatabdi', 'Duronto'].includes(train.type)) {
    mps = '130 km/h';
  } else if (['Passenger', 'MEMU', 'EMU'].includes(train.type)) {
    mps = '80 km/h';
  }

  // Important Junctions
  const importantJunctions = train.stops
    .filter(s => s.name.toLowerCase().includes('jn') || s.name.toLowerCase().includes('junction'))
    .map(s => s.name.replace(/Jn|Junction/gi, '').trim());
  const junctionText = importantJunctions.length > 0 ? importantJunctions.join(', ') : 'None';

  // Timetable
  const hasTimetable = train.stops && train.stops.length > 0;
  const timetableSection = hasTimetable
    ? `<a class="btn btn-sm btn-primary" href="timetable.html?train=${escapeHtml(train.trainNo)}">View Complete Timetable</a>`
    : `<span class="text-danger small fw-bold">Timetable has not yet been configured.</span>`;

  // Coach composition summary
  const coachSummaryText = (train.coachSummary && train.coachSummary.length > 0)
    ? train.coachSummary.join(' • ')
    : 'Coach composition has not yet been added.';

  // Direction (UP for odd, DOWN for even)
  const direction = (Number(train.trainNo) % 2 === 1) ? 'UP' : 'DOWN';

  shell.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between gap-3 align-items-start mb-3">
      <div>
        <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span class="train-type-pill ${trainTypeBadge[train.type] || 'badge-mail'}">${escapeHtml(train.type)}</span>
          <span class="portal-pill bg-success text-white">${escapeHtml(runningStatus)}</span>
        </div>
        <h1 class="page-title mb-1">${escapeHtml(train.trainNo)} - ${escapeHtml(train.trainName)}</h1>
        <p class="page-subtitle mb-0">${escapeHtml(train.origin)} → ${escapeHtml(train.destination)}</p>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <a class="btn btn-secondary" href="search.html">Back to Search</a>
      </div>
    </div>

    <!-- Journey Summary -->
    <div class="row g-3 mb-3">
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100 p-3">
          <div class="panel-title-row mb-3 pb-2 border-bottom">
            <h2 class="panel-title">Journey Summary</h2>
          </div>
          <div class="row g-3">
            <div class="col-6">
              <span class="text-muted d-block small">Total Distance</span>
              <strong>${escapeHtml(String(train.distanceKm))} km</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Total Journey Time</span>
              <strong>${durationLabel(train.journeyMinutes)}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Number of Stops</span>
              <strong>${train.stops.length} stops</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Average Speed</span>
              <strong>${train.averageSpeed || '—'} km/h</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Maximum Permissible Speed</span>
              <strong>${mps}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Running Days</span>
              <strong>${runningDaysText}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Route Summary -->
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100 p-3">
          <div class="panel-title-row mb-3 pb-2 border-bottom">
            <h2 class="panel-title">Route Summary</h2>
          </div>
          <div class="row g-3">
            <div class="col-6">
              <span class="text-muted d-block small">Origin Station</span>
              <strong>${escapeHtml(train.origin)}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Destination Station</span>
              <strong>${escapeHtml(train.destination)}</strong>
            </div>
            <div class="col-12">
              <span class="text-muted d-block small">Important Junctions</span>
              <strong>${escapeHtml(junctionText)}</strong>
            </div>
            <div class="col-12">
              <span class="text-muted d-block small">Total Stations</span>
              <strong>${train.stops.length} stations</strong>
            </div>
          </div>
          <div class="mt-3">
            ${timetableSection}
          </div>
        </div>
      </div>
    </div>

    <!-- Coach Summary -->
    <div class="panel-block p-3 mb-3">
      <div class="panel-title-row mb-2">
        <h2 class="panel-title">Coach Summary</h2>
      </div>
      <div class="p-3 border bg-light text-center font-monospace rounded">
        <strong>${escapeHtml(coachSummaryText)}</strong>
      </div>
    </div>

    <div class="row g-3">
      <!-- Train Information -->
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100 p-3">
          <div class="panel-title-row mb-3 pb-2 border-bottom">
            <h2 class="panel-title">Train Information</h2>
          </div>
          <div class="row g-3">
            <div class="col-6">
              <span class="text-muted d-block small">Train Category</span>
              <strong>${escapeHtml(train.type)}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Direction</span>
              <strong>${direction}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block small">Current Status</span>
              <strong>${escapeHtml(runningStatus)}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Future Sections Placeholder -->
      <div class="col-12 col-lg-6">
        <div class="panel-block h-100 p-3">
          <div class="panel-title-row mb-3 pb-2 border-bottom">
            <h2 class="panel-title">Status & Fares</h2>
          </div>
          <div class="row g-3">
            <div class="col-12">
              <span class="text-muted d-block small">Live Running Status</span>
              <span class="text-warning small fw-bold">Available in a future update.</span>
            </div>
            <div class="col-12">
              <span class="text-muted d-block small">Seat Availability</span>
              <span class="text-warning small fw-bold">Available in a future update.</span>
            </div>
            <div class="col-12">
              <span class="text-muted d-block small">Fare Information</span>
              <span class="text-warning small fw-bold">Available in a future update.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}