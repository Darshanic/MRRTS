const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve portal folder statically
app.use(express.static(path.join(__dirname, 'portal')));

// --- DB State Loader ---
const linesFilePath = path.join(__dirname, 'portal', 'data-lines.json');
const auditLogPath = path.join(__dirname, 'portal', 'audit-log.json');
let railwayLines = [];
let stationsList = [];

// Load Station Master from data.js at startup
function loadStationMaster() {
  try {
    const dataJsContent = fs.readFileSync(path.join(__dirname, 'portal', 'data.js'), 'utf8');
    const match = dataJsContent.match(/export const stations = \[(.*?)\];\s*(?:export|function|\Z)/s);
    if (match) {
      stationsList = JSON.parse('[' + match[1].replace(/,\s*$/, '') + ']');
    }
  } catch (e) {
    console.error("Failed to load Station Master:", e);
  }
}
loadStationMaster();

let trainsList = [];
function loadTrainsMaster() {
  try {
    const dataJsContent = fs.readFileSync(path.join(__dirname, 'portal', 'data.js'), 'utf8');
    const match = dataJsContent.match(/export const trains = \[(.*?)\];\s*(?:export|function|\Z)/s);
    if (match) {
      trainsList = JSON.parse('[' + match[1].replace(/,\s*$/, '') + ']');
    }
  } catch (e) {
    console.error("Failed to load Trains Master:", e);
  }
}
loadTrainsMaster();

const stationCodes = new Set(stationsList.map(s => s.code.toUpperCase()));
const stationLookup = new Map(stationsList.map(s => [s.code.toUpperCase(), s]));

// Load Railway Lines
function loadRailwayLines() {
  try {
    if (fs.existsSync(linesFilePath)) {
      railwayLines = JSON.parse(fs.readFileSync(linesFilePath, 'utf8'));
    } else {
      railwayLines = [];
    }
  } catch (e) {
    console.error("Failed to load railway lines:", e);
    railwayLines = [];
  }
}
loadRailwayLines();

// Helper to save railway lines to disk
function saveRailwayLines() {
  try {
    fs.writeFileSync(linesFilePath, JSON.stringify(railwayLines, null, 2), 'utf8');
  } catch (e) {
    console.error("Failed to save railway lines:", e);
  }
}

// Helper to write audit log
function writeAuditLog(admin, action, target, summary) {
  try {
    let logs = [];
    if (fs.existsSync(auditLogPath)) {
      logs = JSON.parse(fs.readFileSync(auditLogPath, 'utf8'));
    }
    logs.push({
      admin,
      timestamp: new Date().toISOString(),
      action,
      target,
      summary
    });
    fs.writeFileSync(auditLogPath, JSON.stringify(logs, null, 2), 'utf8');
  } catch (e) {
    console.error("Failed to write audit log:", e);
  }
}

// --- API Endpoints ---

// 1. GET /lines
app.get('/lines', (req, res) => {
  res.json(railwayLines);
});

// 2. GET /lines/search
app.get('/lines/search', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) {
    return res.json(railwayLines);
  }
  const filtered = railwayLines.filter(line => {
    return (
      line.line_code.toLowerCase().includes(q) ||
      line.line_name.toLowerCase().includes(q) ||
      line.origin_station_code.toLowerCase().includes(q) ||
      line.destination_station_code.toLowerCase().includes(q) ||
      line.stations.some(stn => 
        stn.station_code.toLowerCase().includes(q) || 
        stn.station_name.toLowerCase().includes(q)
      )
    );
  });
  res.json(filtered);
});

// 3. GET /lines/:lineCode
app.get('/lines/:lineCode', (req, res) => {
  const code = req.params.lineCode.toUpperCase();
  const line = railwayLines.find(l => l.line_code.toUpperCase() === code);
  if (!line) {
    return res.status(404).json({ error: `Railway Line with code ${code} not found.` });
  }
  res.json(line);
});

// 4. GET /lines/:lineCode/stations
app.get('/lines/:lineCode/stations', (req, res) => {
  const code = req.params.lineCode.toUpperCase();
  const line = railwayLines.find(l => l.line_code.toUpperCase() === code);
  if (!line) {
    return res.status(404).json({ error: `Railway Line with code ${code} not found.` });
  }
  // Format as line_stations table representation
  const stationsFormat = line.stations.map(stn => ({
    id: `${line.line_id}_${stn.sequence_number}`,
    line_id: line.line_id,
    station_id: stn.station_code,
    station_code: stn.station_code,
    station_name: stn.station_name,
    sequence_number: stn.sequence_number,
    distance_mark: stn.distance_mark,
    section_distance: stn.section_distance,
    created_at: line.created_at || new Date().toISOString(),
    updated_at: line.updated_at || new Date().toISOString()
  }));
  res.json(stationsFormat);
});

// 5. GET /stations/:stationCode/lines
app.get('/stations/:stationCode/lines', (req, res) => {
  const code = req.params.stationCode.toUpperCase();
  const passing = railwayLines.filter(line => 
    line.stations.some(stn => stn.station_code.toUpperCase() === code)
  );
  res.json(passing);
});

// 6. POST /lines
app.post('/lines', (req, res) => {
  const { line_code, line_name, origin_station_code, destination_station_code, status, gauge, stations } = req.body;
  const admin = req.headers['x-admin-user'] || 'admin';

  if (!line_code || !line_name || !stations || !Array.isArray(stations) || stations.length < 2) {
    return res.status(400).json({ error: "Missing required fields or lines contain fewer than 2 stations." });
  }

  const codeUpper = line_code.trim().toUpperCase();
  const duplicate = railwayLines.some(l => l.line_code.toUpperCase() === codeUpper);
  if (duplicate) {
    return res.status(400).json({ error: `Duplicate line code: ${line_code}` });
  }

  // Validate stations sequence
  const seqs = new Set();
  let prevDistMark = -0.01;
  
  for (let i = 0; i < stations.length; i++) {
    const stn = stations[i];
    if (!stn.station_code || stn.sequence_number == null || stn.distance_mark == null || stn.section_distance == null) {
      return res.status(400).json({ error: `Station at index ${i} has missing parameters.` });
    }
    const stnCodeUpper = stn.station_code.toUpperCase();
    if (!stationCodes.has(stnCodeUpper)) {
      return res.status(400).json({ error: `Station code ${stn.station_code} does not exist in Station Master.` });
    }
    if (seqs.has(stn.sequence_number)) {
      return res.status(400).json({ error: `Duplicate sequence number: ${stn.sequence_number}` });
    }
    seqs.add(stn.sequence_number);

    if (stn.distance_mark < prevDistMark) {
      return res.status(400).json({ error: `Distance mark values must be non-decreasing. Violator sequence: ${stn.sequence_number}` });
    }
    prevDistMark = stn.distance_mark;

    if (i > 0 && stn.section_distance <= 0) {
      return res.status(400).json({ error: `Section distance must be positive for intermediate/destination stations.` });
    }
  }

  const originCode = origin_station_code || stations[0].station_code;
  const destCode = destination_station_code || stations[stations.length - 1].station_code;
  if (originCode.toUpperCase() === destCode.toUpperCase()) {
    return res.status(400).json({ error: "Origin and Destination stations cannot be the same." });
  }

  const originStn = stationLookup.get(originCode.toUpperCase());
  const destStn = stationLookup.get(destCode.toUpperCase());

  const newId = railwayLines.length > 0 ? Math.max(...railwayLines.map(l => l.line_id)) + 1 : 1;

  const newLine = {
    line_id: newId,
    line_code: codeUpper,
    line_name: line_name.trim(),
    origin_station_code: originStn.code,
    destination_station_code: destStn.code,
    total_distance: stations[stations.length - 1].distance_mark,
    total_stations: stations.length,
    status: status || 'Active',
    gauge: gauge || 'Broad Gauge',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    stations: stations.map(stn => ({
      station_code: stn.station_code.toUpperCase(),
      station_name: stationLookup.get(stn.station_code.toUpperCase()).name,
      distance_mark: Number(stn.distance_mark),
      section_distance: Number(stn.section_distance),
      sequence_number: Number(stn.sequence_number)
    }))
  };

  railwayLines.push(newLine);
  saveRailwayLines();
  writeAuditLog(admin, 'Create', codeUpper, `Created new railway line: ${line_name}`);
  res.status(201).json(newLine);
});

// 7. PUT /lines/:lineCode
app.put('/lines/:lineCode', (req, res) => {
  const code = req.params.lineCode.toUpperCase();
  const lineIdx = railwayLines.findIndex(l => l.line_code.toUpperCase() === code);
  if (lineIdx === -1) {
    return res.status(404).json({ error: `Railway Line with code ${code} not found.` });
  }

  const { line_name, status, gauge, stations } = req.body;
  const admin = req.headers['x-admin-user'] || 'admin';
  const oldLine = railwayLines[lineIdx];

  if (!line_name || !stations || !Array.isArray(stations) || stations.length < 2) {
    return res.status(400).json({ error: "Missing required fields or lines contain fewer than 2 stations." });
  }

  const seqs = new Set();
  let prevDistMark = -0.01;
  
  for (let i = 0; i < stations.length; i++) {
    const stn = stations[i];
    const stnCodeUpper = stn.station_code.toUpperCase();
    if (!stationCodes.has(stnCodeUpper)) {
      return res.status(400).json({ error: `Station code ${stn.station_code} does not exist in Station Master.` });
    }
    if (seqs.has(stn.sequence_number)) {
      return res.status(400).json({ error: `Duplicate sequence number: ${stn.sequence_number}` });
    }
    seqs.add(stn.sequence_number);

    if (stn.distance_mark < prevDistMark) {
      return res.status(400).json({ error: `Distance mark values must be non-decreasing. Violator sequence: ${stn.sequence_number}` });
    }
    prevDistMark = stn.distance_mark;

    if (i > 0 && stn.section_distance <= 0) {
      return res.status(400).json({ error: `Section distance must be positive for intermediate/destination stations.` });
    }
  }

  const originCode = stations[0].station_code;
  const destCode = stations[stations.length - 1].station_code;
  const originStn = stationLookup.get(originCode.toUpperCase());
  const destStn = stationLookup.get(destCode.toUpperCase());

  const updatedLine = {
    ...oldLine,
    line_name: line_name.trim(),
    origin_station_code: originStn.code,
    destination_station_code: destStn.code,
    total_distance: stations[stations.length - 1].distance_mark,
    total_stations: stations.length,
    status: status || oldLine.status,
    gauge: gauge || oldLine.gauge,
    updated_at: new Date().toISOString(),
    stations: stations.map(stn => ({
      station_code: stn.station_code.toUpperCase(),
      station_name: stationLookup.get(stn.station_code.toUpperCase()).name,
      distance_mark: Number(stn.distance_mark),
      section_distance: Number(stn.section_distance),
      sequence_number: Number(stn.sequence_number)
    }))
  };

  railwayLines[lineIdx] = updatedLine;
  saveRailwayLines();
  writeAuditLog(admin, 'Edit', code, `Updated railway line: ${line_name}`);
  res.json(updatedLine);
});

// 8. DELETE /lines/:lineCode
app.get('/trains', (req, res) => {
  res.json(trainsList);
});

app.delete('/lines/:lineCode', (req, res) => {
  const code = req.params.lineCode.toUpperCase();
  const lineIdx = railwayLines.findIndex(l => l.line_code.toUpperCase() === code);
  if (lineIdx === -1) {
    return res.status(404).json({ error: `Railway Line with code ${code} not found.` });
  }

  const admin = req.headers['x-admin-user'] || 'admin';
  const line = railwayLines[lineIdx];

  railwayLines.splice(lineIdx, 1);
  saveRailwayLines();
  writeAuditLog(admin, 'Delete', code, `Deleted railway line: ${line.line_name}`);
  res.json({ success: true, message: `Railway line ${code} deleted successfully.` });
});

app.get('/audit-logs', (req, res) => {
  try {
    if (fs.existsSync(auditLogPath)) {
      res.json(JSON.parse(fs.readFileSync(auditLogPath, 'utf8')));
    } else {
      res.json([]);
    }
  } catch (e) {
    res.json([]);
  }
});

// Fallback route for index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'portal', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
