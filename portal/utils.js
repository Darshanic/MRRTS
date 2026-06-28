export function escapeHtml(text) {
  return String(text || '').replace(/[&<>"']/g, value => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[value] || value));
}

export function highlightMatch(value, query) {
  if (!query) return escapeHtml(value);
  const safe = String(value || '');
  const index = safe.toLowerCase().indexOf(String(query).toLowerCase());
  if (index < 0) return escapeHtml(safe);
  const before = escapeHtml(safe.slice(0, index));
  const match = escapeHtml(safe.slice(index, index + String(query).length));
  const after = escapeHtml(safe.slice(index + String(query).length));
  return `${before}<span class="match">${match}</span>${after}`;
}

export function stationLabel(station) {
  return `${station.code} - ${station.name}`;
}

export function normalizeStationQuery(query, stations, normalize) {
  const raw = normalize(query);
  return stations.find(station => normalize(station.code) === raw || normalize(station.name) === raw || normalize(stationLabel(station)) === raw) || null;
}