const fs = require('fs');
const path = require('path');

const root = __dirname;
const sourcePath = path.join(root, 'RAKE_REGISTER.md');
const outDir = path.join(root, 'reports');
const htmlPath = path.join(outDir, 'MRRTS_System_Report.htm');
const lineDataPath = path.join(root, 'MRRTS Line.txt');
const stationDivisionPath = path.join(root, 'stations_by_division.md');
const publishedTimetablePath = path.join(root, 'published_operating_timetable.csv');
const geoJsonCandidatePaths = [
  path.join(root, 'Labelled places.json'),
  path.join(root, 'geo', 'Labelled places.json'),
  'e:\\Maps\\Takeout\\Maps\\My labelled places\\Labelled places.json',
];

function readSource() {
  return fs.readFileSync(sourcePath, 'utf8');
}

function cleanCell(value) {
  return value.replace(/\*\*/g, '').replace(/★/g, '').trim();
}

const STATION_REFERENCE = {
  'chunchanagiri': { name: 'Chunchanagiri', code: 'CCH' },
  'kaveri': { name: 'Kaveri Terminal', code: 'KVR' },
  'kaveri terminal': { name: 'Kaveri Terminal', code: 'KVR' },
  'channapattana': { name: 'Chennapattana', code: 'CPT' },
  'chennapattana': { name: 'Chennapattana', code: 'CPT' },
  'mysuru': { name: 'Mysuru', code: 'MYS' },
  'mandya': { name: 'Mandya Central', code: 'MYA' },
  'mandya central': { name: 'Mandya Central', code: 'MYA' },
  'k r pete': { name: 'Krishnarajapete', code: 'KRP' },
  'kr pete': { name: 'Krishnarajapete', code: 'KRP' },
  'krishnarajapete': { name: 'Krishnarajapete', code: 'KRP' },
  'krs': { name: 'Krishnarajasagara', code: 'KRS' },
  'krishnarajasagara': { name: 'Krishnarajasagara', code: 'KRS' },
  'induvalu': { name: 'Induvalu', code: 'IND' },
  'belagola': { name: 'Belagola', code: 'BLGL' },
  'kollegala': { name: 'Kollegala', code: 'KOL' },
  'srirangapattana': { name: 'Srirangapattana', code: 'S' },
  't narsipura': { name: 'Tirumakudalu Narsipura', code: 'TNP' },
  't.narsipura': { name: 'Tirumakudalu Narsipura', code: 'TNP' },
  'tirumakudalu narsipura': { name: 'Tirumakudalu Narsipura', code: 'TNP' },
  'kowdle': { name: 'Kowdle', code: 'KW' },
  'kadakola': { name: 'Kadakola', code: 'KDK' },
  'kunigal': { name: 'Kunigal', code: 'KUN' },
  'nagamangala': { name: 'Nagamangala', code: 'NGM' },
  'melukote': { name: 'Melukote', code: 'MLK' },
};

function normalizeStationKey(value) {
  return String(value).toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

function describeStation(value) {
  const station = STATION_REFERENCE[normalizeStationKey(value)];
  if (station) {
    return `${station.name} (${station.code})`;
  }
  return value.trim();
}

function formatRoute(route) {
  const parts = route.split('↔').map((value) => value.trim());
  if (parts.length !== 2) {
    return route;
  }
  return `${describeStation(parts[0])} ↔ ${describeStation(parts[1])}`;
}

function normalizeType(type) {
  const raw = String(type || '').trim();
  const lowered = raw.toLowerCase();
  if (raw === 'Mail/Exp' || raw === 'Mail/Express' || raw === 'Express') {
    return raw === 'Express' ? 'Express' : 'Mail/Express';
  }
  if (lowered === 'sf exp' || lowered === 'sf express' || lowered === 'superfast' || lowered === 'super fast') {
    return 'Superfast';
  }
  if (lowered === 'ac exp' || lowered === 'ac express') {
    return 'AC Express';
  }
  return raw;
}

function normalizedTrainNo(trainNo) {
  return String(trainNo || '').replace(/\s+/g, '').trim();
}

function resolveTrainType(train) {
  if (normalizedTrainNo(train.trainNo) === '22103/04') {
    return 'AC Express';
  }
  return train.typeNormalized;
}

function resolveTrainName(train) {
  if (normalizedTrainNo(train.trainNo) === '22103/04') {
    return String(train.name || '').replace(/\bSF\s+Express\b/i, 'AC Express');
  }
  return train.name;
}

function formatDurationFromHours(hours) {
  if (!Number.isFinite(hours) || hours <= 0) return '';
  const totalMinutes = Math.max(1, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function parseClockToMinutes(value) {
  const text = String(value || '').trim();
  if (!text || text === '—' || text === '-' || text === '""""' || text === 'â€”') return null;
  const match = text.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return (hour * 60) + minute;
}

function journeyMinutes(departureMin, arrivalMin) {
  if (!Number.isFinite(departureMin) || !Number.isFinite(arrivalMin)) return null;
  let delta = arrivalMin - departureMin;
  if (delta < 0) delta += (24 * 60);
  if (delta <= 0 || delta > (20 * 60)) return null;
  return delta;
}

function expandPairTrainNos(trainNo) {
  const raw = String(trainNo || '').trim();
  if (!raw.includes('/')) return [raw, null];

  const [leftRaw, rightRaw] = raw.split('/').map((value) => value.trim());
  const left = leftRaw.replace(/\D/g, '');
  const right = rightRaw.replace(/\D/g, '');
  if (!left) return [raw, null];
  if (!right) return [left, null];
  if (right.length >= left.length) return [left, right];

  const prefix = left.slice(0, left.length - right.length);
  return [left, `${prefix}${right}`];
}

function parsePublishedTimetableMetrics() {
  if (!fs.existsSync(publishedTimetablePath)) return new Map();
  const text = fs.readFileSync(publishedTimetablePath, 'utf8');
  const lines = text.split(/\r?\n/);

  const metrics = new Map();
  let currentStation = '';

  const ensure = (trainNo) => {
    if (!metrics.has(trainNo)) {
      metrics.set(trainNo, {
        origin: '',
        destination: '',
        originDeparture: [],
        destinationArrival: [],
        observedTimes: [],
      });
    }
    return metrics.get(trainNo);
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const stationMatch = line.match(/^Station:\s*([^\[]+?)(?:\s*\[|\s*,|$)/i);
    if (stationMatch) {
      currentStation = stationAliasKey(stationMatch[1]);
      continue;
    }

    if (/^Train No,/i.test(line)) continue;
    if (!/^\d{4,6},/.test(line)) continue;

    const parts = raw.split(',');
    if (parts.length < 7) continue;

    const trainNo = String(parts[0] || '').trim().replace(/\D/g, '');
    if (!trainNo) continue;

    const origin = stationAliasKey(parts[1] || '');
    const destination = stationAliasKey(parts[3] || '');
    const arrival = parseClockToMinutes(parts[5]);
    const departure = parseClockToMinutes(parts[6]);

    const info = ensure(trainNo);
    info.origin = info.origin || origin;
    info.destination = info.destination || destination;
    if (Number.isFinite(arrival)) info.observedTimes.push(arrival);
    if (Number.isFinite(departure)) info.observedTimes.push(departure);

    if (currentStation && origin && currentStation === origin) {
      if (Number.isFinite(departure)) info.originDeparture.push(departure);
      else if (Number.isFinite(arrival)) info.originDeparture.push(arrival);
    }

    if (currentStation && destination && currentStation === destination) {
      if (Number.isFinite(arrival)) info.destinationArrival.push(arrival);
      else if (Number.isFinite(departure)) info.destinationArrival.push(departure);
    }
  }

  const out = new Map();
  for (const [trainNo, info] of metrics.entries()) {
    const dep = info.originDeparture.length ? info.originDeparture[0] : null;
    const arr = info.destinationArrival.length ? info.destinationArrival[0] : null;
    let minutes = journeyMinutes(dep, arr);
    if (!Number.isFinite(minutes) && info.observedTimes.length >= 2) {
      const sorted = [...info.observedTimes].sort((a, b) => a - b);
      const span = sorted[sorted.length - 1] - sorted[0];
      if (span > 0 && span <= (20 * 60)) {
        minutes = span;
      }
    }
    out.set(trainNo, { minutes });
  }

  return out;
}

function parseSummaryRows(markdown) {
  const marker = '## Summary Table — All Trains';
  const start = markdown.indexOf(marker);
  if (start === -1) {
    throw new Error('Summary table not found in RAKE_REGISTER.md');
  }

  const tail = markdown.slice(start).split(/\r?\n/);
  const rows = [];

  for (const line of tail) {
    if (!line.startsWith('|')) continue;
    if (line.includes('Train No') || line.includes('---')) continue;
    if (line.includes('TOTAL')) break;

    const parts = line.split('|').slice(1, -1).map(cleanCell);
    if (parts.length !== 10) continue;

    rows.push({
      trainNo: parts[0],
      name: parts[1],
      route: parts[2],
      routeDisplay: formatRoute(parts[2]),
      type: parts[3],
      typeNormalized: normalizeType(parts[3]),
      division: parts[4],
      distance: parts[5],
      coaches: parts[6],
      formation: parts[7],
      rsa: parts[8],
      rakes: parts[9],
    });
  }

  return rows;
}

function parseRsaGroups(markdown) {
  const groups = [];
  const regex = /### (RSA Group [A-Z] — .*?)\r?\n\*\*Trains:\*\* (.*?)\r?\n\*\*Rakes Allocated: (.*?)\*\*\r?\n\r?\nDaily cycle:\r?\n```\r?\n([\s\S]*?)```\r?\n([\s\S]*?)(?=\r?\n---)/g;
  let match;

  while ((match = regex.exec(markdown)) !== null) {
    groups.push({
      title: match[1].trim(),
      trains: match[2].trim(),
      rakes: match[3].trim(),
      cycle: match[4].trim(),
      note: match[5].trim(),
    });
  }

  return groups;
}

function groupBy(items, key) {
  return items.reduce((accumulator, item) => {
    const value = item[key];
    if (!accumulator[value]) accumulator[value] = [];
    accumulator[value].push(item);
    return accumulator;
  }, {});
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeStationName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stationAliasKey(name) {
  const key = normalizeStationName(name);
  const aliases = {
    channapattana: 'chennapattana',
    shrirangapattana: 'srirangapattana',
    'belagola t': 'belagola',
    'kaveri t': 'kaveri',
    'krishna raja sagara': 'krishnarajasagara',
    'krishnaraja sagara': 'krishnarajasagara',
    krs: 'krishnarajasagara',
    manchanahalli: 'machanahalli',
    tagalavadi: 'thalagavadi',
    belavattha: 'belavatta',
    veerangere: 'eranagere',
    byadarahalli: 'byadarahalli',
    'vaddarahalli p': 'vaddarahalli p',
  };
  return aliases[key] || key;
}

function cleanGeoStationName(name) {
  return String(name || '')
    .replace(/#/g, ' ')
    .replace(/\bMRRTS\b/gi, ' ')
    .replace(/\bSU\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(text) {
  return new Set(
    normalizeStationName(text)
      .split(' ')
      .filter((token) => token.length > 1)
  );
}

function overlapScore(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let intersect = 0;
  for (const token of a) {
    if (b.has(token)) intersect += 1;
  }
  return intersect / Math.max(a.size, b.size);
}

function loadGeoPointAnchors(graph) {
  let geoJson = null;
  for (const candidate of geoJsonCandidatePaths) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      if (parsed && parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
        geoJson = parsed;
        break;
      }
    } catch (error) {
      // Try the next candidate file.
    }
  }

  const anchors = new Map();
  if (!geoJson) return anchors;

  const nodesByKey = new Map();
  for (const node of graph.nodes.values()) {
    nodesByKey.set(node.key, node);
  }

  for (const feature of geoJson.features) {
    if (!feature || feature.type !== 'Feature') continue;
    if (!feature.geometry || feature.geometry.type !== 'Point') continue;

    const coords = feature.geometry.coordinates || [];
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;

    const rawName = String(feature.properties?.name || '').trim();
    if (!rawName) continue;
    const cleanedName = cleanGeoStationName(rawName);
    const directKey = stationAliasKey(cleanedName);

    if (nodesByKey.has(directKey)) {
      anchors.set(directKey, { lon, lat, sourceName: rawName });
      continue;
    }

    const geoTokens = tokenSet(cleanedName);
    let bestKey = null;
    let bestScore = 0;
    for (const node of graph.nodes.values()) {
      const score = overlapScore(geoTokens, tokenSet(node.name));
      if (score > bestScore) {
        bestScore = score;
        bestKey = node.key;
      }
    }

    if (bestKey && bestScore >= 0.6 && !anchors.has(bestKey)) {
      anchors.set(bestKey, { lon, lat, sourceName: rawName });
    }
  }

  return anchors;
}

function parseDivisionStations() {
  const markdown = fs.readFileSync(stationDivisionPath, 'utf8');
  const lines = markdown.split(/\r?\n/);
  const stationInfo = new Map();
  let currentDivision = null;

  for (const line of lines) {
    const divisionMatch = line.match(/^##\s+(.+?)\s+Headquarters\s*$/i);
    if (divisionMatch) {
      currentDivision = divisionMatch[1].trim();
      continue;
    }

    const stationMatch = line.match(/^\s*\d+\.\s+(.+?)\s*\/\s*([A-Za-z0-9]+)\s*$/);
    if (stationMatch && currentDivision) {
      const name = stationMatch[1].trim();
      const code = stationMatch[2].trim().toUpperCase();
      stationInfo.set(stationAliasKey(name), { name, code, division: currentDivision });
    }
  }

  return stationInfo;
}

function parseKm(value) {
  const match = String(value || '').match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  return Number.parseFloat(match[0]);
}

function parseLineRoutes() {
  const text = fs.readFileSync(lineDataPath, 'utf8');
  const lines = text.split(/\r?\n/);

  const routes = [];
  let inTable = false;
  let currentRoute = [];

  const flushRoute = () => {
    if (currentRoute.length > 1) {
      routes.push(currentRoute);
    }
    currentRoute = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (/^Station Name\s+Code\s+Distance Mark\s+Distance$/i.test(line)) {
      if (inTable) flushRoute();
      inTable = true;
      continue;
    }

    if (/^Column1\b/i.test(line)) {
      if (inTable) flushRoute();
      inTable = false;
      continue;
    }

    if (!inTable) continue;
    if (/^Total\b/i.test(line)) continue;

    const parts = line.split(/\t+/).map((part) => part.trim()).filter(Boolean);
    if (parts.length < 2) continue;

    const stationRaw = parts[0];
    if (!/[A-Za-z]/.test(stationRaw)) continue;
    if (stationRaw.startsWith('(')) continue;

    const km = parseKm(parts[1]) ?? parseKm(parts[2]);
    if (km === null) continue;

    currentRoute.push({ station: stationRaw, km });
  }

  flushRoute();
  return routes;
}

function buildGraph(routes, stationInfo) {
  const nodes = new Map();
  const edgeMap = new Map();

  const ensureNode = (rawName) => {
    const key = stationAliasKey(rawName);
    if (!nodes.has(key)) {
      const info = stationInfo.get(key);
      nodes.set(key, {
        key,
        name: info ? info.name : rawName,
        code: info ? info.code : '',
        division: info ? info.division : 'Unassigned',
        neighbors: new Set(),
      });
    }
    return nodes.get(key);
  };

  for (const route of routes) {
    for (let i = 1; i < route.length; i += 1) {
      const left = route[i - 1];
      const right = route[i];
      const leftNode = ensureNode(left.station);
      const rightNode = ensureNode(right.station);

      const distance = Math.max(0.5, Math.abs(right.km - left.km));
      const edgeKey = leftNode.key < rightNode.key
        ? `${leftNode.key}|${rightNode.key}`
        : `${rightNode.key}|${leftNode.key}`;

      leftNode.neighbors.add(rightNode.key);
      rightNode.neighbors.add(leftNode.key);

      const existing = edgeMap.get(edgeKey);
      if (!existing || distance < existing.distance) {
        edgeMap.set(edgeKey, {
          from: leftNode.key,
          to: rightNode.key,
          distance,
        });
      }
    }
  }

  return {
    nodes,
    edges: Array.from(edgeMap.values()),
  };
}

function divisionPalette(divisions) {
  const colors = [
    '#0b6e4f', '#4c78a8', '#f28e2b', '#e15759', '#76b7b2',
    '#59a14f', '#edc949', '#af7aa1', '#ff9da7', '#9c755f',
    '#2a9d8f', '#577590', '#bc6c25', '#8a5a44', '#6d597a',
  ];
  const palette = new Map();
  let index = 0;
  for (const division of divisions) {
    if (!palette.has(division)) {
      palette.set(division, colors[index % colors.length]);
      index += 1;
    }
  }
  return palette;
}

function buildRouteAnchoredCoordinates(graph, routes) {
  const coords = new Map();
  const routeMeta = routes
    .map((route, index) => {
      const nodes = route.map((stop) => ({
        key: stationAliasKey(stop.station),
        km: stop.km,
      }));
      const length = nodes.length ? nodes[nodes.length - 1].km : 0;
      return { index, nodes, length };
    })
    .filter((route) => route.nodes.length > 1)
    .sort((a, b) => b.length - a.length);

  if (routeMeta.length === 0) return coords;

  const xScale = 7.2;
  const mainRoute = routeMeta[0];
  const baselineY = 0;
  const mainStartKm = mainRoute.nodes[0].km;

  for (const stop of mainRoute.nodes) {
    coords.set(stop.key, {
      x: (stop.km - mainStartKm) * xScale,
      y: baselineY,
    });
  }

  const usedBands = new Set([0]);
  let detachedBand = 1;

  for (let i = 1; i < routeMeta.length; i += 1) {
    const route = routeMeta[i];
    const anchorIndices = [];

    route.nodes.forEach((stop, idx) => {
      if (coords.has(stop.key)) anchorIndices.push(idx);
    });

    let band = 0;
    let direction = i % 2 === 0 ? 1 : -1;

    if (anchorIndices.length === 0) {
      while (usedBands.has(detachedBand)) detachedBand += 1;
      band = detachedBand;
      usedBands.add(band);
      direction = band % 2 === 0 ? 1 : -1;

      const bandY = direction * (90 + (Math.floor(band / 2) * 58));
      const first = route.nodes[0];
      coords.set(first.key, {
        x: 80 + (i * 40),
        y: bandY,
      });
      anchorIndices.push(0);
    }

    const anchorIdx = anchorIndices[0];
    const anchorStop = route.nodes[anchorIdx];
    const anchorPoint = coords.get(anchorStop.key);
    const angle = direction * 0.28;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    for (let j = anchorIdx + 1; j < route.nodes.length; j += 1) {
      const prev = route.nodes[j - 1];
      const curr = route.nodes[j];
      if (coords.has(curr.key)) continue;

      const prevPoint = coords.get(prev.key);
      if (!prevPoint) continue;
      const segment = Math.max(1.2, curr.km - prev.km);
      coords.set(curr.key, {
        x: prevPoint.x + (segment * xScale * cos),
        y: prevPoint.y + (segment * xScale * sin),
      });
    }

    for (let j = anchorIdx - 1; j >= 0; j -= 1) {
      const next = route.nodes[j + 1];
      const curr = route.nodes[j];
      if (coords.has(curr.key)) continue;

      const nextPoint = coords.get(next.key);
      if (!nextPoint) continue;
      const segment = Math.max(1.2, next.km - curr.km);
      coords.set(curr.key, {
        x: nextPoint.x - (segment * xScale * cos),
        y: nextPoint.y - (segment * xScale * sin),
      });
    }

    if (!coords.has(anchorStop.key)) {
      coords.set(anchorStop.key, anchorPoint);
    }
  }

  // Backfill any isolated nodes based on nearest placed neighbor.
  for (const node of graph.nodes.values()) {
    if (coords.has(node.key)) continue;
    const placedNeighbor = Array.from(node.neighbors).find((neighborKey) => coords.has(neighborKey));
    if (placedNeighbor) {
      const base = coords.get(placedNeighbor);
      const jitter = (node.key.length % 7) * 6;
      coords.set(node.key, {
        x: base.x + 25 + jitter,
        y: base.y + 20 - jitter,
      });
    }
  }

  return coords;
}

function hashSign(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return hash % 2 === 0 ? 1 : -1;
}

function createRouteBandLayout(routes) {
  const sorted = routes
    .map((route, index) => {
      const firstKm = route.length ? route[0].km : 0;
      const lastKm = route.length ? route[route.length - 1].km : 0;
      return {
        index,
        route,
        firstKm,
        lastKm,
        length: Math.max(0, lastKm - firstKm),
      };
    })
    .filter((entry) => entry.route.length > 1)
    .sort((a, b) => b.length - a.length);

  if (sorted.length === 0) {
    return {
      placedStations: new Map(),
      routePaths: [],
    };
  }

  const xScale = 8.2;
  const yStep = 78;
  const placedStations = new Map();
  const routePaths = [];
  const usedBandYs = [0];

  const pickBandY = (routeOrder) => {
    if (routeOrder === 0) return 0;
    const level = Math.ceil(routeOrder / 2);
    const sign = routeOrder % 2 === 0 ? -1 : 1;
    return sign * level * yStep;
  };

  for (let r = 0; r < sorted.length; r += 1) {
    const entry = sorted[r];
    const rawBandY = pickBandY(r);
    const bandY = usedBandYs.includes(rawBandY) ? rawBandY + (hashSign(String(r)) * 16) : rawBandY;
    usedBandYs.push(bandY);

    const stationKeys = entry.route.map((stop) => stationAliasKey(stop.station));
    const localX = entry.route.map((stop) => (stop.km - entry.firstKm) * xScale);
    const sharedIndices = [];

    for (let i = 0; i < stationKeys.length; i += 1) {
      if (placedStations.has(stationKeys[i])) {
        sharedIndices.push(i);
      }
    }

    let xOffset = r * 28;
    let yOffset = bandY;

    if (sharedIndices.length > 0) {
      const anchorIndex = sharedIndices[0];
      const anchorKey = stationKeys[anchorIndex];
      const anchorPlaced = placedStations.get(anchorKey);
      xOffset = anchorPlaced.x - localX[anchorIndex];
      yOffset = anchorPlaced.y;
    }

    const points = [];
    for (let i = 0; i < stationKeys.length; i += 1) {
      const key = stationKeys[i];
      const x = xOffset + localX[i];
      const drift = sharedIndices.length > 0 ? 0 : (Math.sin((i / Math.max(1, stationKeys.length - 1)) * Math.PI) * 10 * Math.sign(bandY || 1));
      const y = yOffset + drift;

      if (!placedStations.has(key)) {
        placedStations.set(key, { x, y });
      }

      const finalPoint = placedStations.get(key);
      points.push({
        key,
        x: finalPoint.x,
        y: finalPoint.y,
        km: entry.route[i].km,
      });
    }

    routePaths.push({
      routeIndex: entry.index,
      points,
    });
  }

  return {
    placedStations,
    routePaths,
  };
}

function buildSpringLayout(graph) {
  const keys = Array.from(graph.nodes.keys());
  const indexByKey = new Map(keys.map((key, index) => [key, index]));
  const positions = keys.map((key, index) => {
    const angle = (Math.PI * 2 * index) / Math.max(1, keys.length);
    const radius = 240 + ((index % 11) * 7);
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      key,
    };
  });

  const edges = graph.edges.map((edge) => ({
    a: indexByKey.get(edge.from),
    b: indexByKey.get(edge.to),
    target: Math.max(22, Math.min(130, 14 + (edge.distance * 4.2))),
  }));

  const iterations = 420;
  const repulsion = 5200;
  const springStrength = 0.022;
  const gravity = 0.003;
  const damping = 0.86;
  const velocity = positions.map(() => ({ x: 0, y: 0 }));

  for (let step = 0; step < iterations; step += 1) {
    const forces = positions.map(() => ({ x: 0, y: 0 }));

    for (let i = 0; i < positions.length; i += 1) {
      for (let j = i + 1; j < positions.length; j += 1) {
        const dx = positions[j].x - positions[i].x;
        const dy = positions[j].y - positions[i].y;
        const distSq = (dx * dx) + (dy * dy) + 0.01;
        const dist = Math.sqrt(distSq);
        const push = repulsion / distSq;
        const fx = (dx / dist) * push;
        const fy = (dy / dist) * push;
        forces[i].x -= fx;
        forces[i].y -= fy;
        forces[j].x += fx;
        forces[j].y += fy;
      }
    }

    for (const edge of edges) {
      const a = positions[edge.a];
      const b = positions[edge.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(0.001, Math.hypot(dx, dy));
      const stretch = dist - edge.target;
      const pull = springStrength * stretch;
      const fx = (dx / dist) * pull;
      const fy = (dy / dist) * pull;
      forces[edge.a].x += fx;
      forces[edge.a].y += fy;
      forces[edge.b].x -= fx;
      forces[edge.b].y -= fy;
    }

    for (let i = 0; i < positions.length; i += 1) {
      const p = positions[i];
      const f = forces[i];

      f.x += -p.x * gravity;
      f.y += -p.y * gravity;

      velocity[i].x = (velocity[i].x + f.x) * damping;
      velocity[i].y = (velocity[i].y + f.y) * damping;

      p.x += velocity[i].x;
      p.y += velocity[i].y;
    }
  }

  // Align map orientation to longest axis for print readability.
  let meanX = 0;
  let meanY = 0;
  for (const p of positions) {
    meanX += p.x;
    meanY += p.y;
  }
  meanX /= Math.max(1, positions.length);
  meanY /= Math.max(1, positions.length);

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of positions) {
    const x = p.x - meanX;
    const y = p.y - meanY;
    sxx += x * x;
    syy += y * y;
    sxy += x * y;
  }

  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);

  const coords = new Map();
  for (const p of positions) {
    const x = p.x - meanX;
    const y = p.y - meanY;
    const rx = (x * cos) - (y * sin);
    const ry = (x * sin) + (y * cos);
    coords.set(p.key, { x: rx, y: ry });
  }

  return coords;
}

function buildGeoAwareLayout(graph) {
  const anchors = loadGeoPointAnchors(graph);
  if (anchors.size < 8) {
    return {
      coords: buildSpringLayout(graph),
      anchorCount: anchors.size,
    };
  }

  const keys = Array.from(graph.nodes.keys());
  const indexByKey = new Map(keys.map((key, index) => [key, index]));
  const positions = keys.map((key, index) => {
    const anchor = anchors.get(key);
    if (anchor) {
      return {
        key,
        x: anchor.lon,
        y: anchor.lat,
        fixed: true,
      };
    }
    const angle = (Math.PI * 2 * index) / Math.max(1, keys.length);
    return {
      key,
      x: Math.cos(angle) * 0.08,
      y: Math.sin(angle) * 0.08,
      fixed: false,
    };
  });

  let lat0 = 0;
  let lon0 = 0;
  let fixedCount = 0;
  for (const point of positions) {
    if (!point.fixed) continue;
    lon0 += point.x;
    lat0 += point.y;
    fixedCount += 1;
  }
  lon0 /= Math.max(1, fixedCount);
  lat0 /= Math.max(1, fixedCount);

  const latScale = 110.574;
  const lonScale = 111.320 * Math.cos((lat0 * Math.PI) / 180);
  for (const point of positions) {
    point.x = (point.x - lon0) * lonScale;
    point.y = -((point.y - lat0) * latScale);
  }

  const edges = graph.edges.map((edge) => ({
    a: indexByKey.get(edge.from),
    b: indexByKey.get(edge.to),
    target: Math.max(2, edge.distance),
  }));

  const velocity = positions.map(() => ({ x: 0, y: 0 }));
  const repulsion = 0.8;
  const springStrength = 0.09;
  const damping = 0.82;

  for (let step = 0; step < 260; step += 1) {
    const forces = positions.map(() => ({ x: 0, y: 0 }));

    for (let i = 0; i < positions.length; i += 1) {
      for (let j = i + 1; j < positions.length; j += 1) {
        const dx = positions[j].x - positions[i].x;
        const dy = positions[j].y - positions[i].y;
        const distSq = (dx * dx) + (dy * dy) + 0.01;
        const dist = Math.sqrt(distSq);
        const push = repulsion / distSq;
        const fx = (dx / dist) * push;
        const fy = (dy / dist) * push;
        forces[i].x -= fx;
        forces[i].y -= fy;
        forces[j].x += fx;
        forces[j].y += fy;
      }
    }

    for (const edge of edges) {
      const a = positions[edge.a];
      const b = positions[edge.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(0.0001, Math.hypot(dx, dy));
      const stretch = dist - edge.target;
      const force = springStrength * stretch;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      forces[edge.a].x += fx;
      forces[edge.a].y += fy;
      forces[edge.b].x -= fx;
      forces[edge.b].y -= fy;
    }

    for (let i = 0; i < positions.length; i += 1) {
      if (positions[i].fixed) continue;
      velocity[i].x = (velocity[i].x + forces[i].x) * damping;
      velocity[i].y = (velocity[i].y + forces[i].y) * damping;
      positions[i].x += velocity[i].x;
      positions[i].y += velocity[i].y;
    }
  }

  const coords = new Map();
  for (const point of positions) {
    coords.set(point.key, { x: point.x, y: point.y });
  }
  return {
    coords,
    anchorCount: anchors.size,
  };
}

function buildInferredRouteSegments(routes, coords) {
  const segmentMap = new Map();

  const addOrMergeSegment = (edgeKey, segment) => {
    const existing = segmentMap.get(edgeKey);
    if (!existing) {
      segmentMap.set(edgeKey, { ...segment, count: 1 });
      return;
    }
    existing.cx = ((existing.cx * existing.count) + segment.cx) / (existing.count + 1);
    existing.cy = ((existing.cy * existing.count) + segment.cy) / (existing.count + 1);
    existing.distance = Math.min(existing.distance, segment.distance);
    existing.count += 1;
  };

  for (const route of routes) {
    const keyed = route.map((stop) => ({
      key: stationAliasKey(stop.station),
      km: stop.km,
    }));

    for (let i = 1; i < keyed.length; i += 1) {
      const left = keyed[i - 1];
      const right = keyed[i];
      const p1 = coords.get(left.key);
      const p2 = coords.get(right.key);
      if (!p1 || !p2) continue;

      const prev = i > 1 ? coords.get(keyed[i - 2].key) : null;
      const next = i + 1 < keyed.length ? coords.get(keyed[i + 1].key) : null;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.max(0.0001, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;

      let sign = hashSign(`${left.key}|${right.key}`);
      if (prev && next) {
        const v1x = p1.x - prev.x;
        const v1y = p1.y - prev.y;
        const v2x = next.x - p2.x;
        const v2y = next.y - p2.y;
        const cross = (v1x * v2y) - (v1y * v2x);
        if (Math.abs(cross) > 0.001) sign = cross > 0 ? 1 : -1;
      }

      const segmentDist = Math.max(0.8, Math.abs(right.km - left.km));
      const bend = Math.max(0.8, Math.min(5.8, segmentDist * 0.2)) * sign;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;

      const edgeKey = left.key < right.key
        ? `${left.key}|${right.key}`
        : `${right.key}|${left.key}`;

      addOrMergeSegment(edgeKey, {
        from: left.key,
        to: right.key,
        cx: mx + (nx * bend),
        cy: my + (ny * bend),
        distance: segmentDist,
      });
    }
  }

  return Array.from(segmentMap.values());
}

function generateDivisionAtlasSvg() {
  const stationInfo = parseDivisionStations();
  const routes = parseLineRoutes();
  const graph = buildGraph(routes, stationInfo);
  const layoutResult = buildGeoAwareLayout(graph);
  const rawCoords = layoutResult.coords;
  const mapScale = 10;

  let cx = 0;
  let cy = 0;
  let count = 0;
  for (const point of rawCoords.values()) {
    cx += point.x;
    cy += point.y;
    count += 1;
  }
  cx /= Math.max(1, count);
  cy /= Math.max(1, count);

  const coords = new Map();
  for (const [key, point] of rawCoords.entries()) {
    coords.set(key, {
      x: cx + ((point.x - cx) * mapScale),
      y: cy + ((point.y - cy) * mapScale),
    });
  }

  const divisions = new Set();
  for (const node of graph.nodes.values()) divisions.add(node.division);
  const palette = divisionPalette(divisions);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of coords.values()) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const margin = 84;
  const width = Math.max(1200, Math.ceil(maxX - minX + (margin * 2)));
  const height = Math.max(760, Math.ceil(maxY - minY + (margin * 2)));

  const tx = (x) => (x - minX + margin);
  const ty = (y) => (y - minY + margin);

  const routeSegments = buildInferredRouteSegments(routes, coords);
  const edgePaths = routeSegments.map((edge) => {
    const from = coords.get(edge.from);
    const to = coords.get(edge.to);
    const fromNode = graph.nodes.get(edge.from);
    const toNode = graph.nodes.get(edge.to);
    if (!from || !to || !fromNode || !toNode) return '';

    const x1 = tx(from.x);
    const y1 = ty(from.y);
    const x2 = tx(to.x);
    const y2 = ty(to.y);
    const cx = tx(edge.cx);
    const cy = ty(edge.cy);

    const sameDivision = fromNode.division === toNode.division;
    const stroke = sameDivision ? (palette.get(fromNode.division) || '#3e6f67') : '#8a98a1';
    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return `<path d="${d}" stroke="#ffffff" stroke-width="3.8" fill="none" stroke-linecap="round" opacity="0.97"/><path d="${d}" stroke="${stroke}" stroke-width="1.95" fill="none" stroke-linecap="round" opacity="0.94"/>`;
  }).join('');

  const majorNodes = new Set([
    stationAliasKey('Mysuru'),
    stationAliasKey('Mandya Central'),
    stationAliasKey('Induvalu'),
    stationAliasKey('Nagamangala'),
    stationAliasKey('Krishnarajapete'),
    stationAliasKey('Kaveri Terminal'),
    stationAliasKey('Chunchanagiri'),
    stationAliasKey('Tirumakudalu Narsipura'),
  ]);

  const nodeCircles = [];
  const nodeLabels = [];

  for (const [key, node] of graph.nodes.entries()) {
    const point = coords.get(key);
    if (!point) continue;
    const x = tx(point.x);
    const y = ty(point.y);
    const color = palette.get(node.division) || '#5a6b75';
    const degree = node.neighbors.size;

    nodeCircles.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${degree >= 3 ? 3.5 : 2.6}" fill="${color}" stroke="#ffffff" stroke-width="1.1"/>`
    );

    const isTerminal = degree === 1;
    const isJunction = degree >= 3;
    if (isTerminal || isJunction || majorNodes.has(key)) {
      const label = node.code ? `${node.name} (${node.code})` : node.name;
      nodeLabels.push(
        `<text x="${(x + 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" font-size="8.3" fill="#182126">${escapeHtml(label)}</text>`
      );
    }
  }

  const legendItems = Array.from(palette.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([division, color], index) => {
      const rowY = 22 + (index * 20);
      return `
        <g transform="translate(16, ${rowY})">
          <rect x="0" y="-10" width="14" height="14" rx="2" fill="${color}" />
          <text x="22" y="1" font-size="10.5" fill="#182126">${escapeHtml(division)}</text>
        </g>`;
    }).join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="MRRTS atlas-style schematic division map">
      <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>
      <rect x="10" y="10" width="${width - 20}" height="${height - 20}" fill="none" stroke="#d8e0dd" stroke-width="1" rx="10"/>
      <g>
        ${edgePaths}
      </g>
      <g>
        ${nodeCircles.join('')}
      </g>
      <g font-family="Georgia, serif">
        ${nodeLabels.join('')}
      </g>
      <g transform="translate(${width - 280}, 12)">
        <rect x="0" y="0" width="246" height="${Math.max(90, 34 + (palette.size * 20))}" fill="#ffffff" stroke="#d8e0dd" rx="8"/>
        <text x="12" y="16" font-size="11" font-weight="700" fill="#0f5b4f">Division Colour Key</text>
        ${legendItems}
      </g>
      <text x="18" y="${height - 14}" font-size="10" fill="#5d6a70">Geo anchors used: ${layoutResult.anchorCount}</text>
    </svg>`;
}

function routeEndpointKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function stationMetaFromRaw(rawName, stationInfo) {
  const cleanName = String(rawName || '').trim();
  const key = stationAliasKey(cleanName);
  const info = stationInfo.get(key);
  if (info) {
    return {
      key,
      code: info.code || 'N/A',
      name: info.name || cleanName,
    };
  }

  const fallback = STATION_REFERENCE[normalizeStationKey(cleanName)];
  if (fallback) {
    return {
      key,
      code: fallback.code || 'N/A',
      name: fallback.name || cleanName,
    };
  }

  return {
    key,
    code: 'N/A',
    name: cleanName || 'N/A',
  };
}

function buildRouteLookup(routes, stationInfo) {
  const lookup = new Map();

  for (const route of routes) {
    if (!Array.isArray(route) || route.length < 2) continue;
    const enriched = route.map((stop) => {
      const station = stationMetaFromRaw(stop.station, stationInfo);
      return {
        key: station.key,
        code: station.code,
        name: station.name,
        km: stop.km,
      };
    });

    const first = enriched[0];
    const last = enriched[enriched.length - 1];
    const endpointKey = routeEndpointKey(first.key, last.key);
    if (!lookup.has(endpointKey)) lookup.set(endpointKey, []);
    lookup.get(endpointKey).push(enriched);
  }

  return lookup;
}

function resolveStationList(source, destination, routeLookup) {
  if (!source.key || !destination.key) return [];

  const endpointKey = routeEndpointKey(source.key, destination.key);
  const candidates = routeLookup.get(endpointKey) || [];
  if (candidates.length === 0) return [];

  let best = candidates[0];
  for (const candidate of candidates) {
    if (candidate.length > best.length) best = candidate;
  }

  const isForward = best[0].key === source.key && best[best.length - 1].key === destination.key;
  const oriented = isForward ? best : [...best].reverse();
  const baseKm = oriented[0].km;

  return oriented.map((stop, index) => ({
    serial: index + 1,
    code: stop.code || 'N/A',
    name: stop.name,
    arrival: index === 0 ? 'Source' : 'N/A',
    departure: index === oriented.length - 1 ? 'Destination' : 'N/A',
    halt: 'N/A',
    distance: `${Math.abs(stop.km - baseKm).toFixed(1)} km`,
  }));
}

function renderTrainCard(train, context) {
  const routeParts = String(train.route || '').split('↔').map((value) => value.trim());
  const sourceRaw = routeParts.length === 2 ? routeParts[0] : '';
  const destinationRaw = routeParts.length === 2 ? routeParts[1] : '';
  const trainType = resolveTrainType(train);
  const trainName = resolveTrainName(train);
  const runningDays = trainType === 'AC Express' ? '' : 'Daily';

  const source = sourceRaw ? stationMetaFromRaw(sourceRaw, context.stationInfo) : { key: '', code: 'N/A', name: 'N/A' };
  const destination = destinationRaw ? stationMetaFromRaw(destinationRaw, context.stationInfo) : { key: '', code: 'N/A', name: 'N/A' };
  const distanceKm = Number.parseFloat(String(train.distance || '').replace(/[^\d.]/g, ''));

  const [downTrainNo, upTrainNo] = expandPairTrainNos(train.trainNo);
  const downTiming = context.timetableMetrics.get(downTrainNo);
  const upTiming = upTrainNo ? context.timetableMetrics.get(upTrainNo) : null;
  const downMinutes = downTiming && Number.isFinite(downTiming.minutes)
    ? downTiming.minutes
    : (upTiming && Number.isFinite(upTiming.minutes) ? upTiming.minutes : null);
  const upMinutes = upTiming && Number.isFinite(upTiming.minutes)
    ? upTiming.minutes
    : (downTiming && Number.isFinite(downTiming.minutes) ? downTiming.minutes : null);

  const downSpeed = (Number.isFinite(distanceKm) && Number.isFinite(downMinutes) && downMinutes > 0)
    ? `${(distanceKm / (downMinutes / 60)).toFixed(1)} km/h`
    : '';
  const upSpeed = (Number.isFinite(distanceKm) && Number.isFinite(upMinutes) && upMinutes > 0)
    ? `${(distanceKm / (upMinutes / 60)).toFixed(1)} km/h`
    : '';
  const downTime = Number.isFinite(downMinutes)
    ? formatDurationFromHours(downMinutes / 60)
    : '';
  const upTime = Number.isFinite(upMinutes)
    ? formatDurationFromHours(upMinutes / 60)
    : '';

  const basicRows = [
    ['Train Number', train.trainNo],
    ['Train Name', trainName],
    ['Train Type', trainType],
    ['Railway Zone', train.division],
    ['Source', `${source.name} (${source.code})`],
    ['Destination', `${destination.name} (${destination.code})`],
    ['Running Days', runningDays],
    ['Total Distance', `${train.distance} km`],
    ['Average Speed (Down / Up)', `${downSpeed}${upTrainNo ? ` / ${upSpeed}` : ''}`],
    ['Total Travel Time (Down / Up)', `${downTime}${upTrainNo ? ` / ${upTime}` : ''}`],
    ['Coach Composition', train.formation],
  ];

  const basicFactRows = basicRows.map(([field, value]) => `
        <div class="fact-row">
          <span class="fact-label">${escapeHtml(field)}</span>
          <span class="fact-value">${escapeHtml(value)}</span>
        </div>`).join('');

  return `
    <article class="train-card">
      <div class="card-head">
        <h3>${escapeHtml(train.trainNo)} · ${escapeHtml(trainName)}</h3>
        <span class="pill">${escapeHtml(trainType)}</span>
      </div>

      <div class="facts-list">${basicFactRows}</div>
    </article>`;
}

function renderGroupedSection(title, groupedItems) {
  const sections = Object.keys(groupedItems)
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
    .map((groupName) => {
      const rows = groupedItems[groupName]
        .map((train) => `
          <tr>
            <td>${escapeHtml(train.trainNo)}</td>
            <td>${escapeHtml(train.name)}</td>
            <td>${escapeHtml(train.routeDisplay)}</td>
            <td>${escapeHtml(train.distance)}</td>
            <td>${escapeHtml(train.coaches)}</td>
            <td>${escapeHtml(train.formation)}</td>
            <td>${escapeHtml(train.rsa)}</td>
          </tr>`)
        .join('');

      return `
        <section class="group-block page-start">
          <h3>${escapeHtml(groupName)}</h3>
          <table>
            <thead>
              <tr>
                <th>Train No</th>
                <th>Name</th>
                <th>Route</th>
                <th>Distance</th>
                <th>Coaches</th>
                <th>Formation</th>
                <th>RSA</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </section>`;
    })
    .join('');

  return `
    <section class="chapter">
      <div class="chapter-label">${escapeHtml(title)}</div>
      ${sections}
    </section>`;
}

function buildHtml(trains, rsaGroups) {
  const normalizedTrains = trains.map((train) => ({
    ...train,
    name: resolveTrainName(train),
    typeNormalized: resolveTrainType(train),
  }));
  const byType = groupBy(normalizedTrains, 'typeNormalized');
  const byDivision = groupBy(normalizedTrains, 'division');
  const stationInfo = parseDivisionStations();
  const timetableMetrics = parsePublishedTimetableMetrics();
  const trainsByTrainNumber = [...normalizedTrains].sort((left, right) => {
    return left.trainNo.localeCompare(right.trainNo, undefined, { numeric: true, sensitivity: 'base' });
  });
  const trainCards = trainsByTrainNumber.map((train) => renderTrainCard(train, { stationInfo, timetableMetrics })).join('');
  const rsaBlocks = rsaGroups.map((group) => `
    <section class="rsa-block">
      <h3>${escapeHtml(group.title)}</h3>
      <p><strong>Trains:</strong> ${escapeHtml(group.trains)}</p>
      <p><strong>Rakes Allocated:</strong> ${escapeHtml(group.rakes)}</p>
      <pre>${escapeHtml(group.cycle)}</pre>
      <p>${escapeHtml(group.note)}</p>
    </section>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MRRTS System Report</title>
  <style>
    :root {
      --ink: #1b2633;
      --muted: #4a5b6d;
      --line: #b5c0cc;
      --paper: #ffffff;
      --accent: #1f3b63;
      --accent-soft: #e8eef6;
      --panel: #ffffff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Times New Roman', Times, serif;
      color: var(--ink);
      background: var(--paper);
      line-height: 1.45;
      font-size: 12pt;
    }
    .page {
      width: 100%;
      max-width: 1120px;
      margin: 0 auto;
      padding: 28px 32px 56px;
    }
    .cover {
      min-height: 92vh;
      display: grid;
      align-content: center;
      gap: 18px;
      border-bottom: 2px solid var(--accent);
      margin-bottom: 28px;
    }
    .kicker {
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--accent);
      font-size: 12px;
      font-weight: 700;
      font-family: Cambria, 'Times New Roman', serif;
    }
    h1, h2, h3 {
      margin: 0;
      font-family: Cambria, 'Times New Roman', serif;
      font-weight: 700;
    }
    h1 {
      font-size: 42px;
      line-height: 1.05;
      max-width: 800px;
    }
    .subtitle {
      font-size: 18px;
      color: var(--muted);
      max-width: 800px;
    }
    .toc, .chapter, .appendix {
      page-break-before: always;
    }
    .page-start {
      page-break-before: always;
    }
    .toc ul {
      list-style: none;
      padding: 0;
      margin: 18px 0 0;
      columns: 2;
      gap: 36px;
    }
    .toc li {
      padding: 8px 0;
      border-bottom: 1px solid var(--line);
      font-size: 15px;
    }
    .chapter-label {
      display: inline-block;
      margin-bottom: 18px;
      padding: 6px 10px;
      border: 1px solid var(--accent);
      color: var(--accent);
      letter-spacing: 0.12em;
      text-transform: uppercase;
      font-size: 11px;
      font-weight: 700;
      font-family: Cambria, 'Times New Roman', serif;
    }
    .train-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 16px;
    }
    .train-card, .rsa-block, .group-block {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 16px 18px;
      break-inside: avoid;
    }
    .train-card {
      break-inside: auto;
      page-break-inside: auto;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      align-items: baseline;
      margin-bottom: 14px;
    }
    .card-head h3 {
      font-size: 22px;
    }
    .pill {
      white-space: nowrap;
      background: var(--accent-soft);
      color: var(--accent);
      border-radius: 999px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 700;
    }
    .facts-list {
      margin-top: 6px;
      border-top: 1px solid var(--line);
    }
    .fact-row {
      display: grid;
      grid-template-columns: 250px 1fr;
      gap: 8px;
      padding: 7px 0;
      border-bottom: 1px solid var(--line);
    }
    .fact-label {
      color: var(--muted);
      font-weight: 700;
      font-family: Cambria, 'Times New Roman', serif;
    }
    .fact-value {
      color: var(--ink);
      min-height: 1em;
      word-break: break-word;
    }
    pre {
      display: block;
      white-space: pre-wrap;
      word-break: break-word;
      background: #f4f6f5;
      border-radius: 8px;
      padding: 10px 12px;
      font-family: 'Cascadia Mono', Consolas, monospace;
      font-size: 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      font-size: 12px;
    }
    th, td {
      border-bottom: 1px solid var(--line);
      text-align: left;
      vertical-align: top;
      padding: 8px 10px;
    }
    th {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--muted);
      background: #f7f8f6;
    }
    .appendix p {
      max-width: 880px;
    }
    .legend-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 14px;
      margin-top: 10px;
      font-size: 13px;
    }
    .legend-item {
      border-top: 1px solid var(--line);
      padding-top: 8px;
    }
    @media print {
      .page { max-width: none; padding: 12mm 10mm; }
      .train-card, .rsa-block, .group-block { border-radius: 0; }
      .train-card { page-break-inside: auto; }
    }
  </style>
</head>
<body>
  <main class="page">
    <section class="cover">
      <div class="kicker">MRRTS Operational Reference</div>
      <h1>MRRTS System Report</h1>
      <p class="subtitle">A consolidated operational reference covering individual train profiles, type-based classification, division-wise allocation, and rake sharing arrangements across the MRRTS network.</p>
    </section>

    <section class="toc">
      <div class="chapter-label">Contents</div>
      <h2>Chapter Index</h2>
      <ul>
        <li>Chapter 1 · Train-wise Reference Catalogue (sorted by Train Number)</li>
        <li>Chapter 2 · Classification by Train Type</li>
        <li>Chapter 3 · Classification by Division</li>
        <li>Chapter 4 · Rake Sharing Arrangements</li>
      </ul>
    </section>

    <section class="chapter">
      <div class="chapter-label">Chapter 1</div>
      <h2>Train-wise Reference Catalogue (sorted by Train Number)</h2>
      <p>Each train includes only the minimum required fields and a route station list. Train entries flow continuously in Chapter 1 without forcing a fresh page per train.</p>
      <div class="train-grid">${trainCards}</div>
    </section>

    ${renderGroupedSection('Chapter 2 · Classification by Train Type', byType)}
    ${renderGroupedSection('Chapter 3 · Classification by Division', byDivision)}

    <section class="chapter">
      <div class="chapter-label">Chapter 4</div>
      <h2>Rake Sharing Arrangements</h2>
      <p>This chapter lists the currently active rake sharing groups and their shared working cycles.</p>
      ${rsaBlocks}
    </section>

    <section class="appendix">
      <div class="chapter-label">Appendix</div>
      <h2>Notes</h2>
      <p>All data in this report is derived from the maintained rake register in the workspace. RSA-linked trains are composition-locked and must retain identical rake makeup except for reversal in the opposite direction.</p>
    </section>
  </main>
</body>
</html>`;
}

function main() {
  const markdown = readSource();
  const trains = parseSummaryRows(markdown);
  const rsaGroups = parseRsaGroups(markdown);

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(htmlPath, buildHtml(trains, rsaGroups), 'utf8');
  console.log(`Generated HTML report: ${htmlPath}`);
}

main();