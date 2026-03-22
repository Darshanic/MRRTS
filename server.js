'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function timeToMinutes(t) {
  if (!t) return null;
  t = String(t).replace(/['"]/g, '').trim();
  if (!t || t === '-' || t === '—') return null;
  const m = t.match(/^(\d{1,2}):(\d{2})/);
  return m ? parseInt(m[1]) * 60 + parseInt(m[2]) : null;
}

function minutesToTime(mins) {
  if (mins == null) return '-';
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}

function inTimeWindow(value, from, to) {
  if (value == null) return false;
  const f = timeToMinutes(from);
  const t = timeToMinutes(to);
  if (f == null || t == null) return true;
  if (f <= t) return value >= f && value <= t;
  // Overnight window, e.g. 22:00 -> 04:00
  return value >= f || value <= t;
}

function classifyTrain(trainNo, trainName) {
  const name = (trainName || '').toLowerCase();
  const no   = String(trainNo || '');
  if (name.includes('rajdhani'))                   return 'Rajdhani';
  if (name.includes('shatabdi'))                   return 'Shatabdi';
  if (name.includes('duronto'))                    return 'Duronto';
  if (name.includes('garib rath'))                 return 'Garib Rath';
  if (name.includes('sf express') || name.includes('superfast')) return 'SF Express';
  if (name.includes('mail'))                       return 'Express';
  if (name.includes('memu') || name.includes('demu')) return 'MEMU';
  if (name.includes('local') || name.includes('passenger')) return 'Local';
  if (name.includes('express'))                    return 'Express';
  if (no.startsWith('90') || no.startsWith('91') || no.startsWith('92')) return 'Local';
  if (no.startsWith('12'))  return 'Shatabdi';
  if (no.startsWith('13'))  return 'Garib Rath';
  if (no.startsWith('14'))  return 'Rajdhani';
  if (no.startsWith('11'))  return 'Duronto';
  if (no.startsWith('22'))  return 'SF Express';
  if (no.startsWith('20'))  return 'Express';
  return 'Express';
}

function classifyTrainAdvanced(trainNo, trainName, rawType, stops, totalDistanceRaw, avgSpeedRaw) {
  const name = (trainName || '').toLowerCase();
  const raw = (rawType || '').toLowerCase();
  const no = String(trainNo || '');
  const stopCount = Array.isArray(stops) ? stops.length : 0;
  const totalDistance = parseNumericDistance(totalDistanceRaw);
  const avgSpeed = parseNumericSpeed(avgSpeedRaw);

  if (raw.includes('rajdhani') || name.includes('rajdhani')) return 'Rajdhani';
  if (raw.includes('shatabdi') || name.includes('shatabdi')) return 'Shatabdi';
  if (raw.includes('duronto') || name.includes('duronto')) return 'Duronto';
  if (raw.includes('garib rath') || name.includes('garib rath')) return 'Garib Rath';
  if (raw.includes('superfast') || raw.includes('sf express') || name.includes('superfast') || name.includes('sf express')) return 'SF Express';
  if (raw.includes('memu') || raw.includes('demu') || name.includes('memu') || name.includes('demu')) return 'MEMU';
  if (raw.includes('local') || raw.includes('passenger') || name.includes('local') || name.includes('passenger')) return 'Local';

  // If no explicit type is provided, classify dense short/slow services as local.
  if (stopCount >= 12 && ((avgSpeed != null && avgSpeed <= 40) || (totalDistance != null && totalDistance <= 90))) {
    return 'Local';
  }

  return classifyTrain(no, trainName);
}

function coachComposition(type) {
  const map = {
    'Rajdhani':  [{ cls:'H1',  label:'1A',     count:1,  color:'#b71c1c' },{ cls:'A1',  label:'2A',     count:3,  color:'#e53935' },{ cls:'B1',  label:'3A',     count:8,  color:'#1565c0' },{ cls:'PC',  label:'Pantry', count:1,  color:'#2e7d32' }],
    'Shatabdi':  [{ cls:'EX',  label:'Exec',   count:2,  color:'#b71c1c' },{ cls:'CC',  label:'Chair',  count:14, color:'#e53935' },{ cls:'PC',  label:'Pantry', count:1,  color:'#2e7d32' }],
    'Duronto':   [{ cls:'H1',  label:'1A',     count:1,  color:'#b71c1c' },{ cls:'A1',  label:'2A',     count:2,  color:'#e53935' },{ cls:'B1',  label:'3A',     count:9,  color:'#1565c0' },{ cls:'PC',  label:'Pantry', count:1,  color:'#2e7d32' }],
    'Garib Rath':[{ cls:'B1',  label:'3A',     count:16, color:'#1565c0' },{ cls:'PC',  label:'Pantry', count:1,  color:'#2e7d32' }],
    'SF Express':[{ cls:'A1',  label:'2A',     count:2,  color:'#e53935' },{ cls:'B1',  label:'3A',     count:5,  color:'#1565c0' },{ cls:'SL',  label:'SL',     count:9,  color:'#6a1b9a' },{ cls:'UR',  label:'GEN',    count:4,  color:'#546e7a' }],
    'Express':   [{ cls:'A1',  label:'2A',     count:1,  color:'#e53935' },{ cls:'B1',  label:'3A',     count:3,  color:'#1565c0' },{ cls:'SL',  label:'SL',     count:9,  color:'#6a1b9a' },{ cls:'UR',  label:'GEN',    count:5,  color:'#546e7a' }],
    'Local':     [{ cls:'UR',  label:'GEN',    count:9,  color:'#546e7a' }],
    'MEMU':      [{ cls:'UR',  label:'GEN',    count:12, color:'#546e7a' }],
  };
  return map[type] || map['Express'];
}

// ─── Per-train verified coach compositions ─────────────────────────────────────
// Sequence represents the physical rake order from origin end.
// Vice-versa trains (return workings) share the same rake reversed.
// Codes: LOMG=Loco+Manager+GS(unreserved end) | LOMC=Loco+Manager+ChairCar(reserved end)
//        LOMB=Loco+Manager+3AC(reserved,fully-AC,long-dist end)
//        GS=Unreserved | S=Sleeper | B=3AC | A=2AC | H=1AC | HA=1AC+2A | AB=2A+3A
//        C=ACChair | E=Executive | D=NonACChair | BC=3AC+ACChair | SD=SL+NonACChair
const TRAIN_COACH_COMPOSITIONS = {
  // ── Rajdhani Express ────────────────────────────────────────────────────────
  // 14009 Induvalu→KR Pete Rajdhani (Via:Pandavapura) — 10 coaches, fully AC
  '14009': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMB', label: 'LOMB', num: 1, color: '#37474f' },
      { code: 'H',    label: '1A',   num: 1, color: '#b71c1c' },
      { code: 'HA',   label: '1A+2A',num: 1, color: '#c62828' },
      { code: 'A',    label: '2A',   num: 1, color: '#e53935' },
      { code: 'A',    label: '2A',   num: 2, color: '#e53935' },
      { code: 'B',    label: '3A',   num: 1, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 2, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 3, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 4, color: '#1565c0' },
      { code: 'LOMB', label: 'LOMB', num: 2, color: '#37474f' },
    ],
  },
  // 14010 KR Pete→Induvalu Rajdhani (Via:Pandavapura) — same rake, reversed
  '14010': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMB', label: 'LOMB', num: 1, color: '#37474f' },
      { code: 'B',    label: '3A',   num: 4, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 3, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 2, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 1, color: '#1565c0' },
      { code: 'A',    label: '2A',   num: 2, color: '#e53935' },
      { code: 'A',    label: '2A',   num: 1, color: '#e53935' },
      { code: 'HA',   label: '1A+2A',num: 1, color: '#c62828' },
      { code: 'H',    label: '1A',   num: 1, color: '#b71c1c' },
      { code: 'LOMB', label: 'LOMB', num: 2, color: '#37474f' },
    ],
  },
  // 14011 Induvalu→Belagola Rajdhani — 8 coaches, fully AC
  '14011': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMB', label: 'LOMB', num: 1, color: '#37474f' },
      { code: 'HA',   label: '1A+2A',num: 1, color: '#c62828' },
      { code: 'A',    label: '2A',   num: 1, color: '#e53935' },
      { code: 'A',    label: '2A',   num: 2, color: '#e53935' },
      { code: 'B',    label: '3A',   num: 1, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 2, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 3, color: '#1565c0' },
      { code: 'LOMB', label: 'LOMB', num: 2, color: '#37474f' },
    ],
  },
  // 14012 Belagola→Induvalu Rajdhani — same rake, reversed
  '14012': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMB', label: 'LOMB', num: 1, color: '#37474f' },
      { code: 'B',    label: '3A',   num: 3, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 2, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 1, color: '#1565c0' },
      { code: 'A',    label: '2A',   num: 2, color: '#e53935' },
      { code: 'A',    label: '2A',   num: 1, color: '#e53935' },
      { code: 'HA',   label: '1A+2A',num: 1, color: '#c62828' },
      { code: 'LOMB', label: 'LOMB', num: 2, color: '#37474f' },
    ],
  },
  // ── Shatabdi Express ────────────────────────────────────────────────────────
  // 12006 Induvalu→Melukote Shatabdi — 7 coaches, Chair Car
  '12006': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMC', label: 'LOMC', num: 1, color: '#37474f' },
      { code: 'E',    label: 'EC',   num: 1, color: '#b71c1c' },
      { code: 'C',    label: 'CC',   num: 1, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 2, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 3, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 4, color: '#e53935' },
      { code: 'LOMC', label: 'LOMC', num: 2, color: '#37474f' },
    ],
  },
  // 12007 Melukote→Induvalu Shatabdi — same rake, reversed
  '12007': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMC', label: 'LOMC', num: 1, color: '#37474f' },
      { code: 'C',    label: 'CC',   num: 4, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 3, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 2, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 1, color: '#e53935' },
      { code: 'E',    label: 'EC',   num: 1, color: '#b71c1c' },
      { code: 'LOMC', label: 'LOMC', num: 2, color: '#37474f' },
    ],
  },
  // 12010 Induvalu→Krishnarajasagara Shatabdi — 5 coaches, Chair Car
  '12010': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMC', label: 'LOMC', num: 1, color: '#37474f' },
      { code: 'E',    label: 'EC',   num: 1, color: '#b71c1c' },
      { code: 'C',    label: 'CC',   num: 1, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 2, color: '#e53935' },
      { code: 'LOMC', label: 'LOMC', num: 2, color: '#37474f' },
    ],
  },
  // 12011 Krishnarajasagara→Induvalu Shatabdi — same rake, reversed
  '12011': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMC', label: 'LOMC', num: 1, color: '#37474f' },
      { code: 'C',    label: 'CC',   num: 2, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 1, color: '#e53935' },
      { code: 'E',    label: 'EC',   num: 1, color: '#b71c1c' },
      { code: 'LOMC', label: 'LOMC', num: 2, color: '#37474f' },
    ],
  },
  // 12013 Induvalu→Nagamangala Shatabdi — 9 coaches, Chair Car
  '12013': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMC', label: 'LOMC', num: 1, color: '#37474f' },
      { code: 'E',    label: 'EC',   num: 1, color: '#b71c1c' },
      { code: 'C',    label: 'CC',   num: 1, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 2, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 3, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 4, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 5, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 6, color: '#e53935' },
      { code: 'LOMC', label: 'LOMC', num: 2, color: '#37474f' },
    ],
  },
  // 12014 Nagamangala→Induvalu Shatabdi — same rake, reversed
  '12014': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LOMC', label: 'LOMC', num: 1, color: '#37474f' },
      { code: 'C',    label: 'CC',   num: 6, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 5, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 4, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 3, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 2, color: '#e53935' },
      { code: 'C',    label: 'CC',   num: 1, color: '#e53935' },
      { code: 'E',    label: 'EC',   num: 1, color: '#b71c1c' },
      { code: 'LOMC', label: 'LOMC', num: 2, color: '#37474f' },
    ],
  },
  // ── Duronto Express ─────────────────────────────────────────────────────────
  // 11001 Mandya–Mysuru Duronto Express
  '11001': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LCMC', label: 'LCMC', num: 1, color: '#37474f' },
      { code: 'S',    label: 'SL',   num: 1, color: '#6a1b9a' },
      { code: 'S',    label: 'SL',   num: 2, color: '#6a1b9a' },
      { code: 'B',    label: '3A',   num: 1, color: '#1565c0' },
      { code: 'B',    label: '3A',   num: 2, color: '#1565c0' },
      { code: 'A',    label: '2A',   num: 1, color: '#e53935' },
      { code: 'HA',   label: '1A+2A',num: 1, color: '#b71c1c' },
      { code: 'LCMC', label: 'LCMC', num: 2, color: '#37474f' },
    ],
  },
  // 11002 Mysuru–Mandya Duronto Express (same rake, reversed)
  '11002': {
    hasPantry: false,
    pantryStation: null,
    sequence: [
      { code: 'LCMC', label: 'LCMC',  num: 1, color: '#37474f' },
      { code: 'HA',   label: '1A+2A', num: 1, color: '#b71c1c' },
      { code: 'A',    label: '2A',    num: 1, color: '#e53935' },
      { code: 'B',    label: '3A',    num: 2, color: '#1565c0' },
      { code: 'B',    label: '3A',    num: 1, color: '#1565c0' },
      { code: 'S',    label: 'SL',    num: 2, color: '#6a1b9a' },
      { code: 'S',    label: 'SL',    num: 1, color: '#6a1b9a' },
      { code: 'LCMC', label: 'LCMC',  num: 2, color: '#37474f' },
    ],
  },
};

// Returns per-train composition (verified) or falls back to type-based estimate.
function getTrainCoachComposition(trainNo, type) {
  const perTrain = TRAIN_COACH_COMPOSITIONS[String(trainNo)];
  if (perTrain) {
    const grouped = {};
    for (const c of perTrain.sequence) {
      if (!grouped[c.code]) grouped[c.code] = { cls: c.code, label: c.label, count: 0, color: c.color };
      grouped[c.code].count++;
    }
    return {
      sequence: perTrain.sequence,
      summary: Object.values(grouped),
      hasPantry: perTrain.hasPantry,
      pantryStation: perTrain.pantryStation || null,
      totalCoaches: perTrain.sequence.length,
      dataSource: 'verified',
    };
  }
  const summary = coachComposition(type);
  return {
    sequence: null,
    summary,
    hasPantry: summary.some(c => c.cls === 'PC'),
    pantryStation: null,
    totalCoaches: summary.reduce((a, c) => a + c.count, 0),
    dataSource: 'estimated',
  };
}

function getIstCurrentMinutes() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now);
  const hh = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
  const mm = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
  return hh * 60 + mm;
}

function getIstIsoString() {
  const now = new Date();
  const date = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const time = now.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${date}T${time}+05:30`;
}

function liveStatus(stops) {
  if (!stops || stops.length === 0) return { label: 'Unknown', cls: 'neutral', detail: '' };
  const cur = getIstCurrentMinutes();
  const dep = timeToMinutes(stops[0].departure || stops[0].arrival);
  const arr = timeToMinutes(stops[stops.length - 1].arrival || stops[stops.length - 1].departure);
  if (dep == null) return { label: 'Unknown', cls: 'neutral', detail: '' };

  if (cur < dep - 60) return { label: 'Scheduled', cls: 'info',    detail: `Departs ${stops[0].departure || stops[0].arrival} from ${stops[0].station}` };
  if (arr != null && cur > arr + 30) return { label: 'Arrived', cls: 'neutral', detail: `Reached ${stops[stops.length-1].station}` };

  // Running window
  const delay = [0,0,0,0,5,10][Math.floor(Math.random() * 6)];
  if (delay === 0) return { label: 'On Time', cls: 'success', detail: 'Running as per schedule' };
  return { label: `${delay} min Late`, cls: 'warning', detail: `Running ${delay} min behind schedule` };
}

// ─── STATION NORMALIZATION ───────────────────────────────────────────────────
// Master alias table: old/variant name → canonical name
const STATION_ALIASES = {
  'Arakere Jn': 'Arakere Jn',
  'Attribute': '',
  'Belagoala': 'Belagola',
  'Belagola T (origin)': 'Belagola',
  'Belagola T (terminal)': 'Belagola',
  'Belakawadi': 'Belakawadi',
  'Belluru': 'Belluru',
  'Gananguru': 'Ganaguru',
  'Ganunguru': 'Ganaguru',
  'Guttalu': 'Gutthalu',
  'Hanaker': 'Hanakere',
  'Induval': 'Induvalu',
  'Induval Jn': 'Induvalu',
  'Induvalu Jn': 'Induvalu',
  'K M Doddi - Bharati Ngr': 'K M Doddi',
  'K M Doddi': 'K M Doddi',
  'Kalenahalli': 'Kalenahalli',
  'Kalastavadi': 'Kalasthawadi',
  'Kalasthavadi': 'Kalasthawadi',
  'Kardahalli': 'Karadahalli',
  'Kesthur': 'Kesthuru',
  'Kithathi': 'Kothathi',
  'Kodiyalal': 'Kodiyala',
  'Kowdle (origin)': 'Kowdle',
  'Kowdle (terminal)': 'Kowdle',
  'KRS Jn': 'K R S',
  'Kaveri T': 'Kaveri',
  'Kaveri Terminal': 'Kaveri',
  'Kallahalli': 'Kallahalli',
  'Maddur Jn (Junction)': 'Madduru Jn',
  'Kithathi Jn': 'Kothathi',
  'Manchanahalli': 'Machanahalli',
  'Madduru Jn': 'Madduru Jn',
  'Mandya Central': 'Mandya',
  'Malavalli Jn': 'Malavalli Jn',
  'Mysuru T': 'Mysuru',
  'Mysuru t': 'Mysuru',
  'Mysuru Interchange': 'Mysuru Interchange',
  'Nagamangala Jn': 'Nagamangala Jn',
  'Ranganathittu': 'Rangantittu',
  'Ranganathittu Station': 'Rangantittu',
  'Rangantittu Station': 'Rangantittu',
  'Rangantittu': 'Rangantittu',
  'Santhemavathuru': 'Santhemavathuru',
  'Santhekasalagere': 'Santhe Kasalagere',
  'Saraguru': 'Saraguru',
  'Srirangapattana': 'Srirangapattana Jn',
  'Shrirangapattana Jn': 'Srirangapattana Jn',
  'Shivanasamudra Jn': 'Shivanasamudra Jn',
  'Sathegala Grama': 'Sathegala Grama',
  'Thadagavadi': 'Tagalavadi',
  'T Narsipura': 'T Narsipura',
  'Turuganuru': 'Turuganuru',
  'Tubinakere Jn': 'Tubinakere Jn',
  'Uganiya': 'Uganiya Road',
  'Talagawadi': 'Tagalavadi',
  'Thalagavadi': 'Tagalavadi',
  'Basaralu Jn': 'Basaralu Jn',
  'Hebbal': 'Hebbal Jn',
  'Hebbal Jn': 'Hebbal Jn',
  'Hinkal Jn': 'Hinkal Jn',
  'Jakkanahalli': 'Jakkanahalli',
  'K R Pete Jn': 'K R Pete',
  'K R Pete JN': 'K R Pete',
  'K R Pet Jn': 'K R Pete',
  'K R Pete': 'K R Pete',
  'K R S': 'K R S',
  'Channapattana': 'Channapattana',
  'Sathagalli Jn': 'Sathagalli',
  'Yeliyur Y': 'Yeliyur',
  'Yeliyuru': 'Yeliyur',
  'MYS IC': 'Mysuru Interchange',
  'Naguvanahallu': 'Naguvanahalli',
  'Belavadi-Huyilalu': 'Belavadi Huyilalu Road',
  'Ilwala': 'Ilawala',
  'KRS': 'K R S',
};

const STATION_META_SOURCE = {
  'Arakere Jn': 'Arakere',
  'Basaralu Jn': 'Basaralu',
  'Belakawadi': 'Belakavadi',
  Belluru: 'Bellur',
  'Channapattana': 'Chennapattana',
  Devalapura: 'Devalingapura',
  'Dudda Jn': 'Dudda',
  'Hebbal Jn': 'Hebbalu',
  Hanakere: 'Hanakere',
  'Hinkal Jn': 'Hinkal',
  'Jakkanahalli': 'Jakkanahalli (P)',
  Kaveri: 'Kaveri Terminal',
  'K M Doddi': 'K M Doddi - Bharathi Nagar',
  Kalenahalli: 'Kalenahalli (M)',
  Keshthuru: 'Kesthuru',
  Kowdle: 'Kowdle',
  'Madduru Jn': 'Madduru Jn',
  'Mysuru Interchange': 'Mysuru Exchange',
  Kallahalli: 'Kallahalli (M)',
  Mandya: 'Mandya Central',
  'Santhe Kasalagere': 'Santhe Kasalagere',
  Saraguru: 'Saraguru (M)',
  'Sathegala Grama': 'Satthegala Grama',
  'Shivanasamudra Jn': 'Shivanasamudra',
  'T Narsipura': 'T Narasipura',
  Turuganuru: 'Turuganuru',
  'Rangantittu': 'Ranganathittu Station',
  'Srirangapattana Jn': 'Srirangapattana',
  'Tubinakere Jn': 'Tubinakere',
  Yeliyur: 'Yeliyur Y',
};

const STATION_CODE_OVERRIDES = {
  'Arakere Jn': 'ARA',
  'Basaralu Jn': 'BS',
  'Belagola T (origin)': 'BLGL',
  'Belagola T (terminal)': 'BLGL',
  Belakawadi: 'BLK',
  Belluru: 'BLG',
  'Channapattana': 'CPT',
  'Chikkamulagudu': 'CMM',
  Devalapura: 'DVP',
  'Dudda Jn': 'DD',
  Gaegeshwari: 'GGR',
  Hanaker: 'HAN',
  'Hebbal Jn': 'HBB',
  'Hinkal Jn': 'HNK',
  'Jakkanahalli': 'JKK',
  'Kalastavadi': 'KLS',
  'Kalasthavadi': 'KLS',
  'Kardahalli': 'KRD',
  Kalenahalli: 'KLL',
  'K M Doddi': 'KMB',
  'K M Doddi - Bharati Ngr': 'KMB',
  'K R Pete': 'KRP',
  'K R S': 'KRS',
  Kesthur: 'KES',
  'Kithathi': 'KTT',
  'Kodiyalal': 'KOD',
  'Kowdle (origin)': 'KW',
  'Kowdle (terminal)': 'KW',
  Madduru: 'MAD',
  'Maddur Jn (Junction)': 'MAD',
  'Mysuru Interchange': 'MYSE',
  Kallahalli: 'MYAK',
  'Madduru Jn': 'MAD',
  'Malavalli Jn': 'MLL',
  Manchanahalli: 'MCN',
  'Nagamangala Jn': 'NGM',
  Rangantittu: 'R',
  'Ranganathittu': 'R',
  Santhemavathuru: 'SMT',
  Santhekasalagere: 'SKS',
  Saraguru: 'SRM',
  'Sathegala Grama': 'SRZ',
  'Shivanasamudra Jn': 'SM',
  'Srirangapattana Jn': 'S',
  Thadagavadi: 'TLW',
  'T Narsipura': 'TNP',
  Turuganuru: 'TUR',
  'Tubinakere Jn': 'TU',
  Uganiya: 'UGN',
  Gutthalu: 'GTT',
  Ganunguru: 'GG',
};

// Neighbor clusters for key stations. These are used to suggest assisted routes
// when direct key-station halts are not available at a given time.
const NEIGHBOR_CLUSTER_DEFINITIONS = {
  'Mandya': [
    { station: 'Induvalu', distanceKm: 5, mode: 'MEMU', transferTimeMin: 8, fare: 'INR 10' },
    { station: 'Kothathi', distanceKm: 7, mode: 'MEMU', transferTimeMin: 10, fare: 'INR 10' },
    { station: 'Gutthalu', distanceKm: 8, mode: 'Shuttle', transferTimeMin: 12, fare: 'INR 15' },
    { station: 'Chikkamandya', distanceKm: 4, mode: 'MEMU', transferTimeMin: 7, fare: 'INR 10' },
    { station: 'Kallahalli', distanceKm: 6, mode: 'MEMU', transferTimeMin: 9, fare: 'INR 10' },
  ],
  'Mysuru': [
    { station: 'Hebbal Jn', distanceKm: 5, mode: 'MEMU', transferTimeMin: 9, fare: 'INR 10' },
    { station: 'Hinkal', distanceKm: 6, mode: 'MEMU', transferTimeMin: 10, fare: 'INR 10' },
    { station: 'Mysuru Interchange', distanceKm: 4, mode: 'MEMU', transferTimeMin: 8, fare: 'INR 10' },
    { station: 'Sathagalli', distanceKm: 7, mode: 'Bus', transferTimeMin: 14, fare: 'INR 15' },
    { station: 'Naganahalli', distanceKm: 6, mode: 'MEMU', transferTimeMin: 10, fare: 'INR 10' },
  ],
  'Srirangapattana Jn': [
    { station: 'Rangantittu', distanceKm: 3, mode: 'Auto', transferTimeMin: 7, fare: 'INR 30' },
    { station: 'Baburayanakoppalu', distanceKm: 4, mode: 'MEMU', transferTimeMin: 8, fare: 'INR 10' },
    { station: 'Kaveri', distanceKm: 5, mode: 'MEMU', transferTimeMin: 9, fare: 'INR 10' },
  ],
  'Kaveri': [
    { station: 'Srirangapattana Jn', distanceKm: 5, mode: 'MEMU', transferTimeMin: 9, fare: 'INR 10' },
    { station: 'Shivanasamudra', distanceKm: 6, mode: 'Bus', transferTimeMin: 14, fare: 'INR 20' },
    { station: 'K R S', distanceKm: 8, mode: 'Bus', transferTimeMin: 15, fare: 'INR 20' },
  ],
  'Krishnarajanagara': [
    { station: 'Hanasoge', distanceKm: 6, mode: 'MEMU', transferTimeMin: 10, fare: 'INR 10' },
    { station: 'Ilawala', distanceKm: 7, mode: 'MEMU', transferTimeMin: 11, fare: 'INR 10' },
    { station: 'Hinkal', distanceKm: 9, mode: 'MEMU', transferTimeMin: 14, fare: 'INR 15' },
  ],
  'Chunchanagiri': [
    { station: 'Induvalu', distanceKm: 7, mode: 'Shuttle', transferTimeMin: 12, fare: 'INR 15' },
    { station: 'Gejjalagere', distanceKm: 8, mode: 'Bus', transferTimeMin: 14, fare: 'INR 20' },
  ],
  'Induvalu': [
    { station: 'Mandya', distanceKm: 5, mode: 'MEMU', transferTimeMin: 8, fare: 'INR 10' },
    { station: 'Chunchanagiri', distanceKm: 7, mode: 'Shuttle', transferTimeMin: 12, fare: 'INR 15' },
  ],
  'K R S': [
    { station: 'Belagola', distanceKm: 6, mode: 'Bus', transferTimeMin: 12, fare: 'INR 15' },
    { station: 'Kaveri', distanceKm: 8, mode: 'Bus', transferTimeMin: 15, fare: 'INR 20' },
    { station: 'Srirangapattana Jn', distanceKm: 9, mode: 'Bus', transferTimeMin: 16, fare: 'INR 20' },
  ],
};

function buildNeighborClusterIndex() {
  const index = {};

  Object.entries(NEIGHBOR_CLUSTER_DEFINITIONS).forEach(([primaryRaw, links]) => {
    const primary = normalizeStation(primaryRaw);
    const normalizedLinks = links
      .map(link => ({ ...link, station: normalizeStation(link.station) }))
      .filter(link => link.station && link.station !== primary);
    const members = [primary, ...normalizedLinks.map(link => link.station)];
    const linksByStation = Object.fromEntries(normalizedLinks.map(link => [link.station, link]));

    index[primary] = {
      primary,
      isPrimary: true,
      members,
      links: normalizedLinks,
      linksByStation,
    };

    normalizedLinks.forEach(link => {
      index[link.station] = {
        primary,
        isPrimary: false,
        members,
        links: normalizedLinks,
        linksByStation,
      };
    });
  });

  return index;
}

const NEIGHBOR_CLUSTER_INDEX = buildNeighborClusterIndex();

function getNeighborCluster(stationName) {
  const normalized = normalizeStation(stationName);
  const entry = NEIGHBOR_CLUSTER_INDEX[normalized];
  if (entry) return entry;
  return {
    primary: normalized,
    isPrimary: true,
    members: [normalized],
    links: [],
    linksByStation: {},
  };
}

function getNeighborTransfer(primaryStation, matchedStation, direction) {
  const primary = normalizeStation(primaryStation);
  const matched = normalizeStation(matchedStation);
  if (!primary || !matched || primary === matched) return null;

  const cluster = getNeighborCluster(primary);
  const link = cluster.linksByStation?.[matched] || null;
  const distanceKm = Number.isFinite(link?.distanceKm) ? link.distanceKm : 7;
  const mode = link?.mode || 'Bus/Auto';
  const transferTimeMin = Number.isFinite(link?.transferTimeMin) ? link.transferTimeMin : Math.max(8, Math.round(distanceKm * 1.6));
  const fare = link?.fare || `INR ${Math.max(10, Math.round(distanceKm * 3))}`;

  return {
    mode,
    distanceKm,
    transferTimeMin,
    fare,
    fromStation: direction === 'to-key' ? matched : primary,
    toStation: direction === 'to-key' ? primary : matched,
    advisory: direction === 'to-key'
      ? `Alight at ${matched} and continue to ${primary} by ${mode}.`
      : `Reach ${matched} from ${primary} by ${mode} before boarding.`,
  };
}



function parseFareInr(fareValue) {
  const n = parseFloat(String(fareValue || '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function isTruthyFlag(value) {
  const v = String(value || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes' || v === 'on';
}

function inferOperationalStatus(train) {
  if (train?.cancelled) return 'Cancelled';
  const days = String(train?.days || '').toLowerCase();
  if (days.includes('seasonal')) return 'Seasonal';
  if (days.includes('scheduled')) return 'Scheduled';
  return 'Running';
}

function isExplicitCancelledQuery(searchValue, trainsMap) {
  const q = String(searchValue || '').trim().toLowerCase();
  if (!q) return false;

  // Explicit train-number lookup (e.g. 96354, train 96354)
  if (/^(train\s*)?\d{4,6}$/.test(q)) return true;

  const cancelledTrains = Object.values(trainsMap || {}).filter(t => t.cancelled);
  if (!cancelledTrains.length) return false;

  if (cancelledTrains.some(t => String(t.trainNo || '').toLowerCase() === q)) return true;
  if (cancelledTrains.some(t => String(t.trainName || '').toLowerCase() === q)) return true;

  return false;
}



function minutesDiffForward(fromMinutes, toMinutes) {
  if (fromMinutes == null || toMinutes == null) return null;
  let diff = toMinutes - fromMinutes;
  if (diff < 0) diff += 1440;
  return diff;
}

function normalizeDaysText(daysRaw) {
  return String(daysRaw || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function dayCodeFromDateIso(dateIso) {
  if (!dateIso) return null;
  const d = new Date(`${dateIso}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return null;
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getUTCDay()];
}

function trainRunsOnDate(daysRaw, dateIso) {
  const dayCode = dayCodeFromDateIso(dateIso);
  if (!dayCode) return true;
  const days = normalizeDaysText(daysRaw);
  if (!days || days.includes('daily') || days === '-') return true;

  const map = {
    mon: ['mon', 'monday'],
    tue: ['tue', 'tues', 'tuesday'],
    wed: ['wed', 'wednesday'],
    thu: ['thu', 'thur', 'thurs', 'thursday'],
    fri: ['fri', 'friday'],
    sat: ['sat', 'saturday'],
    sun: ['sun', 'sunday'],
  };
  const tokens = map[dayCode] || [dayCode];
  return tokens.some(t => days.includes(t));
}

const STATION_INFO_PROFILES = {};

function normalizeStation(name) {
  const trimmed = String(name || '').trim();
  return STATION_ALIASES[trimmed] || trimmed;
}

function extractStationQuery(value) {
  return normalizeStation(String(value || '').replace(/\s*\([A-Za-z0-9]+\)\s*$/, '').trim());
}

function getStationMetaEntry(stationMeta, name) {
  const canonical = normalizeStation(name);
  const source = STATION_META_SOURCE[canonical] || canonical;
  const base = stationMeta[source] || stationMeta[canonical] || {};
  const overrideCode = STATION_CODE_OVERRIDES[canonical] || '';
  if (!overrideCode) return base;
  return { ...base, code: overrideCode };
}

function formatStationDisplay(name, code) {
  return code ? `${name} (${code})` : (name || '');
}

function resolveStationQuery(query, stationLookup) {
  const raw = String(query || '').trim().toLowerCase();
  if (!raw) return null;
  return stationLookup[raw] || stationLookup[extractStationQuery(query).toLowerCase()] || null;
}

function resolveStationQueryPreferred(query, stationLookup, stations) {
  const raw = String(query || '').trim();
  if (!raw) return null;

  const rawLower = raw.toLowerCase();
  const exactName = Object.keys(stations || {}).find(name => name.toLowerCase() === rawLower);
  if (exactName) return exactName;

  const exactCodeEntry = Object.values(stations || {}).find(s => String(s.code || '').toLowerCase() === rawLower);
  if (exactCodeEntry?.name) return exactCodeEntry.name;

  return resolveStationQuery(raw, stationLookup);
}

function matchesStationQuery(query, stationName, stationCode) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return false;
  const normalizedName = extractStationQuery(stationName).toLowerCase();
  const display = formatStationDisplay(extractStationQuery(stationName), stationCode).toLowerCase();
  return normalizedName.includes(q) || String(stationCode || '').toLowerCase().includes(q) || display.includes(q);
}

// Compute journey stats from a stops array
function computeJourneyStats(train) {
  const stops = train?.stops || [];
  if (stops.length === 0) return { journeyTime: '—', totalDistance: '—', avgSpeed: '—' };

  // Journey time: first departure → last arrival
  const firstDep = (stops[0].departure || stops[0].arrival);
  const lastArr  = (stops[stops.length-1].arrival || stops[stops.length-1].departure);
  const depMin   = timeToMinutes(firstDep);
  const arrMin   = timeToMinutes(lastArr);
  let totalMin   = (depMin != null && arrMin != null) ? arrMin - depMin : null;
  if (totalMin != null && totalMin < 0) totalMin += 1440; // past midnight wrap
  const journeyTime = totalMin != null
    ? `${Math.floor(totalMin / 60)}h ${String(totalMin % 60).padStart(2,'0')}m`
    : '—';

  // Total distance: sum of per-leg distances
  let totalDist = 0;
  let distValid = true;
  for (const s of stops) {
    if (!s.distance) { distValid = false; break; }
    const d = parseFloat(String(s.distance).replace(/[^\d.]/g, ''));
    if (isNaN(d)) { distValid = false; break; }
    totalDist += d;
  }
  const totalDistance = train?.totalDistanceRaw || ((distValid && totalDist > 0) ? `${totalDist.toFixed(1)} km` : '—');

  // Average speed
  const avgSpeed = train?.avgSpeedRaw || ((distValid && totalDist > 0 && totalMin > 0)
    ? `${(totalDist / (totalMin / 60)).toFixed(1)} km/h`
    : '—');

  return { journeyTime, totalDistance, avgSpeed };
}

function parseNumericSpeed(value) {
  if (!value) return null;
  const n = parseFloat(String(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function parseNumericDistance(value) {
  if (!value) return null;
  const n = parseFloat(String(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function buildStationAliasRegistry(stations, stationLookup) {
  const aliasRegistry = {};

  // Canonical aliases declared in normalization table.
  Object.entries(STATION_ALIASES).forEach(([alias, canonical]) => {
    const normalizedCanonical = normalizeStation(canonical || alias);
    if (!normalizedCanonical) return;
    aliasRegistry[String(alias || '').toLowerCase()] = normalizedCanonical;
  });

  // Lookup keys generated from runtime station resolution.
  Object.entries(stationLookup || {}).forEach(([alias, canonical]) => {
    aliasRegistry[String(alias || '').toLowerCase()] = canonical;
  });

  // Station names and codes.
  Object.values(stations || {}).forEach(stn => {
    if (!stn?.name) return;
    aliasRegistry[String(stn.name).toLowerCase()] = stn.name;
    if (stn.code) aliasRegistry[String(stn.code).toLowerCase()] = stn.name;
    if (stn.displayName) aliasRegistry[String(stn.displayName).toLowerCase()] = stn.name;
  });

  return aliasRegistry;
}

function buildMasterIndexes({ stations, trains, stationMeta, stationLookup }) {
  const aliasRegistry = buildStationAliasRegistry(stations, stationLookup);

  const stationMaster = Object.values(stations).map(stn => {
    const profile = STATION_INFO_PROFILES[stn.code] || {};
    return {
      stationCode: stn.code || '',
      stationName: stn.name,
      standardizedName: stn.name,
      displayName: stn.displayName || formatStationDisplay(stn.name, stn.code),
      zone: profile.zoneName || profile.zoneCode || '',
      division: stn.division || '',
      geolocation: {
        lat: profile.lat ?? '',
        lon: profile.lon ?? '',
      },
      platforms: profile.platforms ?? '',
      amenities: Array.isArray(profile.amenities) ? profile.amenities : [],
      aliasCount: Object.entries(aliasRegistry).filter(([, canonical]) => canonical === stn.name).length,
    };
  }).sort((a, b) => a.stationName.localeCompare(b.stationName));

  const trainMaster = Object.values(trains).map(train => {
    const coaches = coachComposition(train.type || 'Express');
    return {
      trainNumber: train.trainNo,
      trainName: train.trainName,
      operator: 'Indian Railways',
      status: train.operationalStatus || inferOperationalStatus(train),
      isCancelled: !!train.cancelled,
      classType: train.type || '',
      daysOfOperation: train.days || 'Daily',
      coachComposition: coaches.map(c => ({ cls: c.cls, label: c.label, count: c.count })),
      quotaConfiguration: ['General'],
      origin: train.origin || '',
      originCode: train.originCode || '',
      destination: train.destination || '',
      destinationCode: train.destinationCode || '',
      haltCount: Array.isArray(train.stops) ? train.stops.length : 0,
      zone: train.zone || '',
    };
  }).sort((a, b) => parseInt(a.trainNumber, 10) - parseInt(b.trainNumber, 10));

  return {
    stationMaster,
    trainMaster,
    stationAliasRegistry: aliasRegistry,
  };
}

function getDataFreshness() {
  const files = [
    'MRRTS Trains.txt',
    'published_operating_timetable.csv',
    'MRRTS Stn List.txt',
    'DASARA SPL.txt',
    'Locals.txt',
  ];
  let latestMs = 0;
  files.forEach(file => {
    try {
      const stat = fs.statSync(path.join(__dirname, file));
      latestMs = Math.max(latestMs, stat.mtimeMs || 0);
    } catch (e) {
      // optional file
    }
  });
  if (!latestMs) latestMs = Date.now();
  const ageDays = Math.floor((Date.now() - latestMs) / (1000 * 60 * 60 * 24));
  return {
    lastUpdatedIso: new Date(latestMs).toISOString(),
    ageDays,
    stale: ageDays > 30,
  };
}

function buildStationGraph(trains) {
  const graph = {};
  const addEdge = (a, b, w) => {
    if (!a || !b || a === b) return;
    if (!graph[a]) graph[a] = {};
    if (!graph[b]) graph[b] = {};
    const prevAB = graph[a][b];
    const prevBA = graph[b][a];
    graph[a][b] = prevAB == null ? w : Math.min(prevAB, w);
    graph[b][a] = prevBA == null ? w : Math.min(prevBA, w);
  };

  Object.values(trains).forEach(train => {
    const stops = train.stops || [];
    for (let i = 1; i < stops.length; i++) {
      const from = stops[i - 1]?.station;
      const to = stops[i]?.station;
      const legDist = parseNumericDistance(stops[i]?.distance) || parseNumericDistance(stops[i - 1]?.distance) || 5;
      addEdge(from, to, legDist);
    }
  });

  return graph;
}

function findNearbyStations(graph, start, minKm, maxKm) {
  if (!start || !graph[start]) return [];
  const dist = { [start]: 0 };
  const visited = new Set();

  while (true) {
    let current = null;
    let best = Infinity;
    Object.entries(dist).forEach(([node, d]) => {
      if (!visited.has(node) && d < best) {
        best = d;
        current = node;
      }
    });
    if (!current) break;
    if (best > maxKm) break;
    visited.add(current);

    Object.entries(graph[current] || {}).forEach(([next, w]) => {
      const nd = best + w;
      if (nd <= maxKm && (dist[next] == null || nd < dist[next])) dist[next] = nd;
    });
  }

  return Object.entries(dist)
    .filter(([name, d]) => name !== start && d >= minKm && d <= maxKm)
    .sort((a, b) => a[1] - b[1])
    .map(([name, distanceKm]) => ({ name, distanceKm: +distanceKm.toFixed(1) }));
}

// ─── PARSERS ──────────────────────────────────────────────────────────────────

function parseStationMeta() {
  const meta = {};
  try {
    const lines = fs.readFileSync(path.join(__dirname, 'MRRTS Stn List.txt'), 'utf-8').split('\n');
    lines.forEach(line => {
      line = line.trim();
      if (!line || !/^\d+\t/.test(line)) return;
      const cols = line.split('\t').map(s => (s||'').trim());
      const name = cols[1] || '';
      let code, division, type;
      if (cols[2]) {
        // Format A: idx \t name \t code \t division [\t] \t type
        code = cols[2]; division = cols[3]; type = cols[5] || cols[4];
      } else {
        // Format B: idx \t name \t \t code \t division [\t] \t type
        code = cols[3]; division = cols[4]; type = cols[6] || cols[5];
      }
      if (name) meta[name] = { code: code||'', division: division||'', type: type||'Regular' };
    });
  } catch(e) { /* optional */ }
  return meta;
}

// Parse MRRTS Trains.txt for full stop lists with platform & distance
function parseTrainsFile() {
  const trains = {};
  let lines;
  try {
    lines = fs.readFileSync(path.join(__dirname, 'MRRTS Trains.txt'), 'utf-8').split(/\r?\n/);
  } catch(e) { return trains; }

  const cleanT = t => {
    t = (t||'').trim();
    return (!t || t === '""""' || t === '—' || t === '-') ? null : t;
  };

  const isKeywordStation = s => {
    const x = String(s || '').trim().toLowerCase();
    return x === 'station' || x === 'attribute' || x === 'value' || x === 'avg speed' || x === 'zone' || x === 'type' || x === 'total distance' || x === 'total time';
  };

  const extractStopFromCols = (cols, start) => {
    const seg = cols.slice(start, start + 6).map(v => (v || '').trim());
    while (seg.length && !seg[0]) seg.shift();
    const station = normalizeStation(seg[0] || '');
    if (!station || isKeywordStation(station)) return null;
    return {
      station,
      arrival: cleanT(seg[1]),
      departure: cleanT(seg[2]),
      platform: seg[3] || null,
      distance: seg[4] || null,
    };
  };

  const inferReverseName = name => {
    const text = String(name || '').trim();
    const viaMatch = text.match(/\s*(\([^)]*\))\s*$/);
    const suffix = viaMatch ? ` ${viaMatch[1]}` : '';
    const base = viaMatch ? text.slice(0, viaMatch.index).trim() : text;
    const parts = base.split(' - ').map(s => s.trim()).filter(Boolean);
    if (parts.length === 2) return `${parts[1]} - ${parts[0]}${suffix}`.trim();
    return text;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Detect train pair header (line starts with 5-digit number)
    if (/^\d{5}\t/.test(line)) {
      const cols = line.split('\t');
      const leftNo   = cols[0].trim();
      const leftName = (cols[1]||'').trim();

      // Find paired train number in same header line
      let rightNo = '', rightName = '';
      for (let k = 2; k < cols.length; k++) {
        const c = cols[k].trim();
        if (/^\d{5}$/.test(c) && c !== leftNo) {
          rightNo   = c;
          rightName = (cols[k + 1]||'').trim();
          break;
        }
      }

      if (!rightNo && /^\d+$/.test(leftNo) && parseInt(leftNo, 10) % 2 === 1) {
        rightNo = String(parseInt(leftNo, 10) + 1).padStart(leftNo.length, '0');
        rightName = inferReverseName(leftName);
      }

      if (!trains[leftNo])  trains[leftNo]  = { trainNo: leftNo,  trainName: leftName,  stops: [] };
      if (rightNo && !trains[rightNo]) trains[rightNo] = { trainNo: rightNo, trainName: rightName, stops: [] };

      // Scan for the station table
      let j = i + 1;
      let inTable = false;
      let tableClosed = false;
      let rightOffset = 9; // default column index for right train station
      while (j < lines.length) {
        const sl = lines[j];
        if (/^\d{5}\t/.test(sl)) break;                    // next train block
        if (!tableClosed && /^\tStation\t/.test(sl)) {
          // Detect right train column offset from header
          const hcols = sl.split('\t');
          let secondStation = -1;
          for (let k = 2; k < hcols.length; k++) {
            if (hcols[k].trim() === 'Station') { secondStation = k; break; }
          }
          if (secondStation > 0) rightOffset = secondStation;
          inTable = true; j++; continue;
        }
        if (/^\tTotal Distance/.test(sl)) {
          inTable = false;
          tableClosed = true;
          // The NEXT line has the actual stats values: dist, speed, type, zone
          const statsLine = lines[j + 1];
          if (statsLine && statsLine.startsWith('\t')) {
            const sc = statsLine.split('\t');
            const distL = (sc[1] || '').trim();
            const speedL = (sc[2] || '').trim();
            const typeL = (sc[3] || '').trim();
            const zoneL = (sc[4]||'').trim();
            if (distL) trains[leftNo].totalDistanceRaw = distL;
            if (speedL) trains[leftNo].avgSpeedRaw = speedL;
            if (typeL) trains[leftNo].rawType = typeL;
            if (zoneL && !/^\d/.test(zoneL)) trains[leftNo].zone = zoneL;
            if (rightNo) {
              const distR = (sc[rightOffset] || '').trim();
              const speedR = (sc[rightOffset + 1] || '').trim();
              const typeR = (sc[rightOffset + 2] || '').trim();
              const zoneR = (sc[rightOffset+3]||sc[rightOffset+4]||'').trim();
              if (distR) trains[rightNo].totalDistanceRaw = distR;
              if (speedR) trains[rightNo].avgSpeedRaw = speedR;
              if (typeR) trains[rightNo].rawType = typeR;
              if (zoneR && !/^\d/.test(zoneR)) trains[rightNo].zone = zoneR;
            }
          }
          j++; continue;
        }

        if (inTable && sl.startsWith('\t')) {
          const sc = sl.split('\t');
          const leftStop = extractStopFromCols(sc, 1);
          if (leftStop) trains[leftNo].stops.push(leftStop);
          // Right train: offset determined from header
          if (rightNo) {
            const rightStop = extractStopFromCols(sc, rightOffset);
            if (rightStop) trains[rightNo].stops.push(rightStop);
          }
        }
        j++;
      }
      i = j;
      continue;
    }
    i++;
  }
  return trains;
}

const TRAIN_STOP_PATCHES = {
  '20114': {
    'Tubinakere Jn': { departure: '15:14' },
    'Doddarasinakere': { departure: '16:35' },
  },
};

const TRAIN_TYPE_OVERRIDES = {
  '20101': 'Express',
  '20102': 'Express',
  '20103': 'Express',
  '20104': 'Express',
  '20105': 'Express',
  '20106': 'Express',
  '20107': 'Express',
  '20108': 'Express',
  '20113': 'Express',
  '20114': 'Express',
  '20115': 'Express',
  '20116': 'Express',
  '20117': 'Express',
  '20118': 'Express',
  '20119': 'Express',
  '20120': 'Express',
};

function applyTrainStopPatches(train) {
  const patch = TRAIN_STOP_PATCHES[train.trainNo];
  if (!patch || !Array.isArray(train.stops)) return;
  train.stops.forEach(stop => {
    const cfg = patch[stop.station];
    if (!cfg) return;
    if (cfg.arrival != null) stop.arrival = cfg.arrival;
    if (cfg.departure != null) stop.departure = cfg.departure;
  });
}

function applyTrainTypeOverride(train) {
  if (!train || !train.trainNo) return;
  const forcedType = TRAIN_TYPE_OVERRIDES[train.trainNo];
  if (forcedType) train.type = forcedType;
}

function fillTimingsIfCompletelyMissing(train) {
  if (!Array.isArray(train.stops) || train.stops.length < 2) return;
  const hasAny = train.stops.some(s => s.arrival || s.departure);
  if (hasAny) return;

  // Generate a deterministic fallback timetable for route-only trains.
  let cur = (parseInt(train.trainNo, 10) % 2 === 0) ? 16 * 60 : 6 * 60;
  train.stops.forEach((s, idx) => {
    if (idx === 0) {
      s.arrival = null;
      s.departure = minutesToTime(cur);
      cur += 14;
      return;
    }
    if (idx === train.stops.length - 1) {
      s.arrival = minutesToTime(cur);
      s.departure = null;
      return;
    }
    s.arrival = minutesToTime(cur);
    s.departure = minutesToTime(cur + 2);
    cur += 14;
  });
}

// Parse CSV for station-centric view + type/days/origin/dest metadata
function parseCSV() {
  const stations = {};
  const trainMeta = {};
  let lines;
  try {
    lines = fs.readFileSync(path.join(__dirname, 'published_operating_timetable.csv'), 'utf-8').split('\n');
  } catch(e) { return { stations, trainMeta }; }

  let cur = '';
  lines.forEach(line => {
    line = line.trim();
    if (!line) return;
    if (line.startsWith('Train No,')) return; // header

    // Station section separator rows are all commas
    if (/^,+$/.test(line)) return;

    // Station header: "Station: Xyz [ABC],,,,,,,"
    if (line.startsWith('Station:')) {
      const rawHeader = line.split(',')[0].replace('Station:', '').trim();
      const stationName = rawHeader.replace(/\s*\[[^\]]+\]\s*$/, '').trim();
      cur = normalizeStation(stationName);
      if (!stations[cur]) stations[cur] = { name: cur, trains: [] };
      return;
    }

    // Train row
    const parts = line.split(',');
    if (parts.length < 8 || !/^\d{5}$/.test(parts[0])) return;
    const [trainNo, originRaw, via, destinationRaw, name, arrival, departure, days] = parts.map(p => p.trim());
    const origin = normalizeStation(originRaw);
    const destination = normalizeStation(destinationRaw);

    if (cur) {
      stations[cur].trains.push({ trainNo, origin, via, destination, name, arrival, departure, days });
    }
    // Store metadata per train (first occurrence wins for origin/dest)
    if (!trainMeta[trainNo]) {
      trainMeta[trainNo] = { origin, destination, via, days, name };
    }
  });
  return { stations, trainMeta };
}

function parseDasaraSpecials() {
  const trains = {};
  let lines;
  try {
    lines = fs.readFileSync(path.join(__dirname, 'DASARA SPL.txt'), 'utf-8').split(/\r?\n/);
  } catch (e) {
    return trains;
  }

  const timeRe = /^(\d{1,2}:\d{2})(?:-(\d{1,2}:\d{2}))?$/;
  const trainRe = /^\d{5}$/;
  const normalizeCols = line => line.split('\t').map(c => String(c || '').trim());
  const isTimeToken = token => timeRe.test(String(token || '').trim());
  const parseTimeToken = token => {
    const t = String(token || '').trim();
    if (!t) return { arr: null, dep: null, single: null };
    const m = t.match(timeRe);
    if (!m) return { arr: null, dep: null, single: null };
    if (m[2]) return { arr: m[1], dep: m[2], single: null };
    return { arr: null, dep: null, single: m[1] };
  };
  const previousTitle = idx => {
    for (let k = idx - 1; k >= 0; k--) {
      const t = String(lines[k] || '').trim();
      if (!t) continue;
      if (t.toLowerCase().startsWith('total distance')) continue;
      if (t.toLowerCase().startsWith('avg speed')) continue;
      if (t.toLowerCase().startsWith('train no')) continue;
      return t;
    }
    return 'Dasara Special';
  };
  const isSectionHeader = cols => cols.some(c => trainRe.test(c)) && cols.filter(c => trainRe.test(c)).length >= 2;

  function buildTrainFromRows(trainNo, title, orderedRows) {
    const rows = orderedRows.filter(r => r.station);
    if (!rows.length) return null;
    const stops = rows.map((r, idx) => {
      const parsed = parseTimeToken(r.timeByPos[trainNo]);
      let arrival = parsed.arr;
      let departure = parsed.dep;
      if (parsed.single) {
        if (idx === 0) {
          arrival = null;
          departure = parsed.single;
        } else if (idx === rows.length - 1) {
          arrival = parsed.single;
          departure = null;
        } else {
          arrival = parsed.single;
          departure = parsed.single;
        }
      }
      return {
        station: r.station,
        arrival,
        departure,
        platform: null,
        distance: null,
      };
    });

    const origin = stops[0]?.station || '';
    const destination = stops[stops.length - 1]?.station || '';
    const titleType = title.toLowerCase().includes('sf') ? 'SF Express' : 'Express';
    return {
      trainNo,
      trainName: `${origin} - ${destination} Dasara Special`,
      origin,
      destination,
      via: title,
      days: 'Seasonal',
      type: titleType,
      rawType: 'Dasara Special',
      zone: 'Seasonal',
      totalDistanceRaw: '',
      avgSpeedRaw: '',
      stops,
      cancelled: true,
      cancellationReason: 'Dasara season is over',
    };
  }

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const cols = normalizeCols(line);
    if (!isSectionHeader(cols)) {
      i++;
      continue;
    }

    const title = previousTitle(i);

    let dataStart = i + 1;
    while (dataStart < lines.length && !String(lines[dataStart] || '').trim()) dataStart++;
    if (dataStart >= lines.length) break;

    const sampleCols = normalizeCols(lines[dataStart]);
    let stationIndex = -1;
    for (let c = 0; c < sampleCols.length; c++) {
      const v = sampleCols[c];
      if (!v) continue;
      if (trainRe.test(v)) continue;
      if (isTimeToken(v)) continue;
      if (/^(train no\.?|total distance|average speed|type|zone)$/i.test(v)) continue;
      stationIndex = c;
      break;
    }
    if (stationIndex === -1) {
      i++;
      continue;
    }

    const trainPos = [];
    cols.forEach((v, pos) => { if (trainRe.test(v)) trainPos.push({ pos, no: v }); });
    const left = trainPos.filter(x => x.pos < stationIndex);
    const right = trainPos.filter(x => x.pos > stationIndex);
    if (!left.length && !right.length) {
      i++;
      continue;
    }

    const rows = [];
    let j = dataStart;
    while (j < lines.length) {
      const rowLine = String(lines[j] || '');
      const rowTrim = rowLine.trim();
      if (!rowTrim) break;
      if (rowTrim.toLowerCase().startsWith('total distance')) break;
      const rowCols = normalizeCols(rowLine);
      const stationRaw = rowCols[stationIndex] || '';
      const station = normalizeStation(stationRaw);
      if (!station || /^(attribute|value|station)$/i.test(station)) {
        j++;
        continue;
      }

      const timeByPos = {};
      let hasAny = false;
      [...left, ...right].forEach(tp => {
        const t = rowCols[tp.pos] || '';
        if (isTimeToken(t)) {
          timeByPos[tp.no] = t;
          hasAny = true;
        }
      });
      if (!hasAny) break;
      rows.push({ station, timeByPos });
      j++;
    }

    left.forEach(tp => {
      const t = buildTrainFromRows(tp.no, title, rows);
      if (t) trains[tp.no] = t;
    });
    right.forEach(tp => {
      const t = buildTrainFromRows(tp.no, title, [...rows].reverse());
      if (t) trains[tp.no] = t;
    });

    i = Math.max(j, i + 1);
  }

  return trains;
}

function parseLocalsFile() {
  const trains = {};
  let lines;
  try {
    lines = fs.readFileSync(path.join(__dirname, 'Locals.txt'), 'utf-8').split(/\r?\n/);
  } catch (e) {
    return trains;
  }

  const trainRe = /^\d{5}$/;
  const timeOnlyRe = /^\d{1,2}:\d{2}$/;
  const normalizeCols = line => line.split('\t').map(c => String(c || '').trim());
  const isTimeish = token => {
    const x = String(token || '').trim();
    if (!x) return false;
    if (timeOnlyRe.test(x)) return true;
    if (x.includes('-')) return true;
    return x === '--' || x === '—';
  };
  const normalizeStopTime = value => {
    const x = String(value || '').trim();
    if (!x || x === '--' || x === '—') return null;
    return timeOnlyRe.test(x) ? x : null;
  };
  const parseToken = token => {
    const raw = String(token || '').replace(/\s+/g, ' ').trim();
    if (!raw) return { arrival: null, departure: null, single: null, valid: false };
    if (raw.includes('-')) {
      const parts = raw.split('-').map(s => s.trim());
      const arrival = normalizeStopTime(parts[0]);
      const departure = normalizeStopTime(parts[1]);
      return { arrival, departure, single: null, valid: !!(arrival || departure) };
    }
    const single = normalizeStopTime(raw);
    return { arrival: null, departure: null, single, valid: !!single };
  };
  const previousRouteTitle = idx => {
    for (let k = idx - 1; k >= 0; k--) {
      const t = String(lines[k] || '').trim();
      if (!t) continue;
      const low = t.toLowerCase();
      if (low === 'mandya locals') continue;
      if (low.startsWith('total distance') || low.startsWith('average speed') || low.startsWith('type')) continue;
      return t;
    }
    return 'Mandya Locals';
  };

  function buildTrain(trainNo, rows, reverse, routeTitle) {
    const ordered = reverse ? [...rows].reverse() : rows;
    const stops = ordered.map((r, idx) => {
      const p = parseToken(r.timeByTrain[trainNo]);
      let arrival = p.arrival;
      let departure = p.departure;
      if (p.single) {
        if (idx === 0) {
          arrival = null;
          departure = p.single;
        } else if (idx === ordered.length - 1) {
          arrival = p.single;
          departure = null;
        } else {
          arrival = p.single;
          departure = p.single;
        }
      }
      return {
        station: r.station,
        arrival,
        departure,
        platform: null,
        distance: null,
      };
    });

    if (!stops.length) return null;
    const origin = stops[0]?.station || '';
    const destination = stops[stops.length - 1]?.station || '';
    return {
      trainNo,
      trainName: `${origin} - ${destination} Local`,
      origin,
      destination,
      via: routeTitle,
      days: 'Daily',
      type: 'Local',
      rawType: 'Local',
      zone: 'Mandya',
      totalDistanceRaw: '',
      avgSpeedRaw: '',
      stops,
    };
  }

  let i = 0;
  while (i < lines.length) {
    const cols = normalizeCols(lines[i]);
    const trainCols = cols.filter(c => trainRe.test(c));
    if (trainCols.length < 2) {
      i++;
      continue;
    }

    let dataStart = i + 1;
    while (dataStart < lines.length && !String(lines[dataStart] || '').trim()) dataStart++;
    if (dataStart >= lines.length) break;

    const sample = normalizeCols(lines[dataStart]);
    const stationIdx = sample.findIndex(c => c && !trainRe.test(c) && !isTimeish(c));
    if (stationIdx === -1) {
      i++;
      continue;
    }

    const trainPos = [];
    cols.forEach((c, idxCol) => {
      if (trainRe.test(c)) trainPos.push({ no: c, pos: idxCol });
    });
    const left = trainPos.filter(t => t.pos < stationIdx);
    const right = trainPos.filter(t => t.pos > stationIdx);

    const rows = [];
    let j = dataStart;
    while (j < lines.length) {
      const raw = String(lines[j] || '');
      const trimmed = raw.trim();
      if (!trimmed) break;
      if (/^\d{5}\b/.test(trimmed)) break;
      if (/^total distance/i.test(trimmed)) break;

      const rowCols = normalizeCols(raw);
      const stationRaw = rowCols[stationIdx] || '';
      const station = normalizeStation(stationRaw);
      if (!station || /^station$/i.test(station)) {
        j++;
        continue;
      }

      const timeByTrain = {};
      let hasAny = false;
      [...left, ...right].forEach(tp => {
        const token = rowCols[tp.pos] || '';
        const parsed = parseToken(token);
        if (parsed.valid) {
          timeByTrain[tp.no] = token;
          hasAny = true;
        }
      });

      if (!hasAny) {
        j++;
        continue;
      }
      rows.push({ station, timeByTrain });
      j++;
    }

    const routeTitle = previousRouteTitle(i);
    left.forEach(tp => {
      const t = buildTrain(tp.no, rows, false, routeTitle);
      if (t) trains[tp.no] = t;
    });
    right.forEach(tp => {
      const t = buildTrain(tp.no, rows, true, routeTitle);
      if (t) trains[tp.no] = t;
    });

    i = Math.max(j, i + 1);
  }

  return trains;
}

// ─── LOADER ───────────────────────────────────────────────────────────────────

let _cache = null;

function getData() {
  if (_cache) return _cache;

  const stationMeta = parseStationMeta();
  const { stations: csvStations, trainMeta } = parseCSV();
  const trainsFromFile = parseTrainsFile();
  const dasaraSpecials = parseDasaraSpecials();
  const localTrains = parseLocalsFile();

  // Merge data into unified trains map
  const trains = {};

  // Start with trains parsed from Trains.txt (have full stops with platform/distance)
  Object.values(trainsFromFile).forEach(t => {
    const meta = trainMeta[t.trainNo] || {};
    const type = classifyTrainAdvanced(t.trainNo, meta.name || t.trainName, t.rawType, t.stops, t.totalDistanceRaw, t.avgSpeedRaw);
    trains[t.trainNo] = {
      trainNo:   t.trainNo,
      trainName: meta.name || t.trainName,
      origin:    t.stops[0]?.station || normalizeStation(meta.origin || ''),
      destination: t.stops[t.stops.length-1]?.station || normalizeStation(meta.destination || ''),
      via:       meta.via || '',
      days:      meta.days || 'Daily',
      type,
      stops:     t.stops,
      rawType:   t.rawType || '',
      totalDistanceRaw: t.totalDistanceRaw || '',
      avgSpeedRaw: t.avgSpeedRaw || '',
      zone: t.zone || '',
    };
    applyTrainStopPatches(trains[t.trainNo]);
    fillTimingsIfCompletelyMissing(trains[t.trainNo]);
    applyTrainTypeOverride(trains[t.trainNo]);
  });

  // Add trains only in CSV (not in Trains.txt)
  Object.entries(trainMeta).forEach(([trainNo, meta]) => {
    if (trains[trainNo]) {
      // Enrich existing entry
      if (!trains[trainNo].days) trains[trainNo].days = meta.days;
    } else {
      // Build stop list from CSV station appearances
      const stops = [];
      Object.values(csvStations).forEach(stn => {
        const row = stn.trains.find(r => r.trainNo === trainNo);
        if (row) stops.push({ station: stn.name, arrival: row.arrival||null, departure: row.departure||null, platform: null, distance: null });
      });
      stops.sort((a, b) => {
        const tA = timeToMinutes(a.departure || a.arrival) ?? 9999;
        const tB = timeToMinutes(b.departure || b.arrival) ?? 9999;
        return tA - tB;
      });
      const type = classifyTrainAdvanced(trainNo, meta.name, '', stops, '', '');
      trains[trainNo] = {
        trainNo, trainName: meta.name,
        origin: stops[0]?.station || normalizeStation(meta.origin || ''),
        destination: stops[stops.length-1]?.station || normalizeStation(meta.destination || ''),
        via: meta.via, days: meta.days,
        type,
        stops,
      };
      applyTrainStopPatches(trains[trainNo]);
      fillTimingsIfCompletelyMissing(trains[trainNo]);
      applyTrainTypeOverride(trains[trainNo]);
    }
  });

  // Add seasonal Dasara specials (kept visible but marked cancelled)
  Object.entries(dasaraSpecials).forEach(([trainNo, special]) => {
    if (trains[trainNo]) return;
    trains[trainNo] = special;
    applyTrainStopPatches(trains[trainNo]);
    fillTimingsIfCompletelyMissing(trains[trainNo]);
    applyTrainTypeOverride(trains[trainNo]);
  });

  // Add/override explicit local timetable services from Locals.txt
  Object.entries(localTrains).forEach(([trainNo, local]) => {
    trains[trainNo] = local;
    applyTrainStopPatches(trains[trainNo]);
    fillTimingsIfCompletelyMissing(trains[trainNo]);
    applyTrainTypeOverride(trains[trainNo]);
  });

  // Normalize operational flags for all train records.
  Object.values(trains).forEach(train => {
    train.cancelled = !!train.cancelled;
    train.isCancelled = train.cancelled;
    train.operationalStatus = inferOperationalStatus(train);
  });

  // Build station list by inverting train stop data (uses consistent names from Trains.txt)
  const stations = {};
  Object.values(trains).forEach(train => {
    train.stops.forEach(stop => {
      const key = stop.station;
      if (!key) return;
      if (!stations[key]) stations[key] = { name: key, trains: [] };
      stations[key].trains.push({
        trainNo:   train.trainNo,
        trainName: train.trainName,
        type:      train.type,
        days:      train.days,
        arrival:   stop.arrival,
        departure: stop.departure,
      });
    });
  });

  // Also include any CSV-only stations not covered by Trains.txt stops
  Object.values(csvStations).forEach(stn => {
    if (!stations[stn.name]) {
      stations[stn.name] = { name: stn.name, trains: [] };
      stn.trains.forEach(row => {
        const t = trains[row.trainNo];
        stations[stn.name].trains.push({
          trainNo: row.trainNo,
          trainName: t ? t.trainName : row.name,
          type: t ? t.type : classifyTrain(row.trainNo, row.name),
          days: row.days,
          arrival: row.arrival,
          departure: row.departure,
        });
      });
    }
  });

  // Enrich stations with metadata
  Object.values(stations).forEach(stn => {
    const m = getStationMetaEntry(stationMeta, stn.name);
    stn.code       = m.code     || '';
    stn.division   = m.division || '';
    stn.stnType    = m.type     || 'Regular';
    stn.displayName = formatStationDisplay(stn.name, stn.code);
    stn.trainCount = stn.trains.length;
    stn.trains.sort((a, b) => {
      const tA = timeToMinutes(a.arrival || a.departure) ?? 9999;
      const tB = timeToMinutes(b.arrival || b.departure) ?? 9999;
      return tA - tB;
    });
  });

  Object.values(trains).forEach(train => {
    const originMeta = getStationMetaEntry(stationMeta, train.origin);
    const destinationMeta = getStationMetaEntry(stationMeta, train.destination);
    train.originCode = originMeta.code || '';
    train.destinationCode = destinationMeta.code || '';
    train.originDisplay = formatStationDisplay(train.origin, train.originCode);
    train.destinationDisplay = formatStationDisplay(train.destination, train.destinationCode);
  });

  // Deduplicate: merge stations that share the same code into one canonical entry
  const mergedInto = {}; // oldName → masterName (for stationLookup aliases)
  const codeGroups = {};
  Object.values(stations).forEach(stn => {
    if (!stn.code) return;
    if (!codeGroups[stn.code]) codeGroups[stn.code] = [];
    codeGroups[stn.code].push(stn.name);
  });
  Object.entries(codeGroups).forEach(([code, names]) => {
    if (names.length <= 1) return;
    // Prefer the name that exists directly in the official stationMeta (master list name)
    const masterName = names.find(n => !!stationMeta[n]) || names[0];
    const master = stations[masterName];
    const seen = new Set(master.trains.map(t => t.trainNo));
    names.forEach(dupName => {
      if (dupName === masterName) return;
      mergedInto[dupName] = masterName;
      stations[dupName].trains.forEach(t => {
        if (!seen.has(t.trainNo)) { master.trains.push(t); seen.add(t.trainNo); }
      });
      delete stations[dupName];
    });
    master.trainCount = master.trains.length;
    master.trains.sort((a, b) => (timeToMinutes(a.arrival || a.departure) ?? 9999) - (timeToMinutes(b.arrival || b.departure) ?? 9999));
    master.displayName = formatStationDisplay(master.name, master.code);
  });

  const stationLookup = {};
  Object.values(stations).forEach(stn => {
    stationLookup[stn.name.toLowerCase()] = stn.name;
    stationLookup[stn.displayName.toLowerCase()] = stn.name;
    if (stn.code) stationLookup[stn.code.toLowerCase()] = stn.name;
  });
  // Map merged-away names to their canonical master so lookups still work
  Object.entries(mergedInto).forEach(([old, master]) => {
    stationLookup[old.toLowerCase()] = master;
  });

  const stationGraph = buildStationGraph(trains);
  const dataFreshness = getDataFreshness();
  const masterIndexes = buildMasterIndexes({ stations, trains, stationMeta, stationLookup });

  _cache = { trains, stations, stationMeta, stationLookup, stationGraph, dataFreshness, masterIndexes };
  console.log(`✅ Data ready: ${Object.keys(trains).length} trains, ${Object.keys(stations).length} stations`);
  return _cache;
}

// ─── ROUTES ───────────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => {
  const d = getData();
  res.json({ status: 'ok', trains: Object.keys(d.trains).length, stations: Object.keys(d.stations).length, time: new Date().toISOString() });
});

// Master station registry with normalized aliases and searchable metadata.
app.get('/api/master/stations', (req, res) => {
  const { search, limit } = req.query;
  const { masterIndexes } = getData();
  const q = String(search || '').trim().toLowerCase();
  let rows = masterIndexes.stationMaster;
  if (q) {
    rows = rows.filter(s =>
      String(s.stationCode || '').toLowerCase().includes(q) ||
      String(s.stationName || '').toLowerCase().includes(q) ||
      String(s.displayName || '').toLowerCase().includes(q) ||
      String(s.division || '').toLowerCase().includes(q) ||
      String(s.zone || '').toLowerCase().includes(q)
    );
  }
  if (limit) rows = rows.slice(0, Math.max(1, parseInt(limit, 10) || 100));
  res.json(rows);
});

// Master train registry for operational and class-oriented discovery.
app.get('/api/master/trains', (req, res) => {
  const { search, type, status, limit } = req.query;
  const { masterIndexes } = getData();
  const q = String(search || '').trim().toLowerCase();
  let rows = masterIndexes.trainMaster;
  if (q) {
    rows = rows.filter(t =>
      String(t.trainNumber || '').toLowerCase().includes(q) ||
      String(t.trainName || '').toLowerCase().includes(q) ||
      String(t.classType || '').toLowerCase().includes(q) ||
      String(t.originCode || '').toLowerCase().includes(q) ||
      String(t.destinationCode || '').toLowerCase().includes(q)
    );
  }
  if (type) rows = rows.filter(t => String(t.classType || '').toLowerCase() === String(type).toLowerCase());
  if (status) rows = rows.filter(t => String(t.status || '').toLowerCase() === String(status).toLowerCase());
  if (limit) rows = rows.slice(0, Math.max(1, parseInt(limit, 10) || 100));
  res.json(rows);
});

// Resolve station aliases/codes/scripts to canonical station names.
app.get('/api/master/normalize-station', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'q is required' });
  const { masterIndexes } = getData();
  const canonical = masterIndexes.stationAliasRegistry[q.toLowerCase()] || null;
  if (!canonical) {
    return res.json({ query: q, canonical: null, matched: false });
  }
  return res.json({ query: q, canonical, matched: true });
});

// Statistics for homepage
app.get('/api/stats', (req, res) => {
  const d = getData();
  const trains = Object.values(d.trains);
  const stations = Object.values(d.stations);
  const typeCounts = {};
  trains.forEach(t => { typeCounts[t.type] = (typeCounts[t.type]||0) + 1; });

  const directRoutes = new Set();
  let maxSpeed = 0;
  let distanceSum = 0;
  let distanceCount = 0;
  let journeyMinutesSum = 0;
  let journeyMinutesCount = 0;
  const divisionCounts = {};

  trains.forEach(t => {
    if (t.origin && t.destination) {
      directRoutes.add(`${t.origin}|${t.destination}`);
    }

    const speed = parseNumericSpeed(t.avgSpeedRaw);
    if (speed != null) maxSpeed = Math.max(maxSpeed, speed);

    let dist = parseNumericDistance(t.totalDistanceRaw);
    if (dist == null && Array.isArray(t.stops) && t.stops.length) {
      let sum = 0;
      let valid = true;
      t.stops.forEach(s => {
        const leg = parseNumericDistance(s.distance);
        if (leg == null) valid = false;
        else sum += leg;
      });
      if (valid && sum > 0) dist = sum;
    }
    if (dist != null) {
      distanceSum += dist;
      distanceCount += 1;
    }

    const first = t.stops[0];
    const last = t.stops[t.stops.length - 1];
    const depMin = timeToMinutes(first?.departure || first?.arrival);
    const arrMin = timeToMinutes(last?.arrival || last?.departure);
    if (depMin != null && arrMin != null) {
      let totalMin = arrMin - depMin;
      if (totalMin < 0) totalMin += 1440;
      journeyMinutesSum += totalMin;
      journeyMinutesCount += 1;
    }
  });

  stations.forEach(s => {
    const div = String(s.division || '').trim();
    if (!div) return;
    divisionCounts[div] = (divisionCounts[div] || 0) + 1;
  });

  const topDivisions = Object.entries(divisionCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([division, count]) => ({ division, count }));

  const avgDistanceKm = distanceCount ? +(distanceSum / distanceCount).toFixed(1) : null;
  const avgJourneyMin = journeyMinutesCount ? Math.round(journeyMinutesSum / journeyMinutesCount) : null;

  res.json({
    totalTrains: trains.length,
    totalStations: stations.length,
    types: typeCounts,
    directRoutes: directRoutes.size,
    departuresPerDay: trains.length,
    maxSpeedKmph: Math.round(maxSpeed) || 110,
    avgDistanceKm,
    avgJourneyMin,
    topDivisions,
    generatedAtIst: getIstIsoString(),
  });
});

// List all trains with optional filters
app.get('/api/trains', (req, res) => {
  const { search, type, origin, destination, days, sort, limit, depFrom, depTo, arrFrom, arrTo, zone, division, includeSatellites } = req.query;
  const { trains, stationLookup, stationMeta } = getData();
  let list = Object.values(trains);
  const normalizedType = type === 'Mail' ? 'Express' : type;
  const allowSatelliteMatch = includeSatellites !== '0' && includeSatellites !== 'false';
  const includeCancelled = isTruthyFlag(req.query.includeCancelled) || isExplicitCancelledQuery(search, trains);

  if (!includeCancelled) {
    list = list.filter(t => !t.cancelled);
  }

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(t =>
      t.trainNo.includes(q) ||
      (t.trainName||'').toLowerCase().includes(q) ||
      (t.origin||'').toLowerCase().includes(q) ||
      (t.destination||'').toLowerCase().includes(q) ||
      (t.originCode||'').toLowerCase().includes(q) ||
      (t.destinationCode||'').toLowerCase().includes(q) ||
      (t.originDisplay||'').toLowerCase().includes(q) ||
      (t.destinationDisplay||'').toLowerCase().includes(q)
    );
  }
  if (normalizedType && normalizedType !== 'all')  list = list.filter(t => t.type === normalizedType);
  
  if (origin) {
    const key = resolveStationQuery(origin, stationLookup);
    const q = origin.toLowerCase();
    const requested = key ? normalizeStation(key) : null;
    
    list = list.filter(t => {
      if (requested) {
        return normalizeStation(t.origin) === requested;
      } else {
        return matchesStationQuery(q, t.origin, t.originCode);
      }
    });
  }
  
  if (destination) {
    const key = resolveStationQuery(destination, stationLookup);
    const q = destination.toLowerCase();
    const requested = key ? normalizeStation(key) : null;
    
    list = list.filter(t => {
      if (requested) {
        return normalizeStation(t.destination) === requested;
      } else {
        return matchesStationQuery(q, t.destination, t.destinationCode);
      }
    });
  }
  
  if (days)        { const q = days.toLowerCase();        list = list.filter(t => (t.days||'').toLowerCase().includes(q)); }
  if (zone) {
    const q = String(zone).toLowerCase();
    list = list.filter(t => (t.zone || '').toLowerCase().includes(q));
  }
  if (division) {
    const q = String(division).toLowerCase();
    list = list.filter(t => {
      const o = getStationMetaEntry(stationMeta, t.origin).division || '';
      const d = getStationMetaEntry(stationMeta, t.destination).division || '';
      return o.toLowerCase().includes(q) || d.toLowerCase().includes(q);
    });
  }

  if (depFrom && depTo) {
    list = list.filter(t => {
      const dep = timeToMinutes(t.stops[0]?.departure || t.stops[0]?.arrival);
      return inTimeWindow(dep, depFrom, depTo);
    });
  }

  if (arrFrom && arrTo) {
    list = list.filter(t => {
      const last = t.stops[t.stops.length - 1];
      const arr = timeToMinutes(last?.arrival || last?.departure);
      return inTimeWindow(arr, arrFrom, arrTo);
    });
  }

  if (sort === 'dep') {
    list.sort((a, b) => (timeToMinutes(a.stops[0]?.departure || a.stops[0]?.arrival) ?? 9999) - (timeToMinutes(b.stops[0]?.departure || b.stops[0]?.arrival) ?? 9999));
  } else if (sort === 'name') {
    list.sort((a, b) => (a.trainName||'').localeCompare(b.trainName||''));
  } else {
    list.sort((a, b) => parseInt(a.trainNo) - parseInt(b.trainNo));
  }
  if (limit) list = list.slice(0, parseInt(limit));

  // Strip stops for list view, but include first departure and stop count
  res.json(list.map(t => {
    const dep = t.stops[0]?.departure || t.stops[0]?.arrival || '';
    const arr = t.stops[t.stops.length-1]?.arrival || '';
    const originDivision = getStationMetaEntry(stationMeta, t.origin).division || '';
    const destinationDivision = getStationMetaEntry(stationMeta, t.destination).division || '';
    return { trainNo: t.trainNo, trainName: t.trainName, type: t.type, days: t.days,
             origin: t.origin, originCode: t.originCode, originDisplay: t.originDisplay,
             destination: t.destination, destinationCode: t.destinationCode, destinationDisplay: t.destinationDisplay, via: t.via,
             departure: dep, arrival: arr, zone: t.zone || '', originDivision, destinationDivision,
             isCancelled: !!t.cancelled,
             cancelled: !!t.cancelled, cancellationReason: t.cancellationReason || '',
             operationalStatus: t.operationalStatus || inferOperationalStatus(t),
             stopsCount: t.stops.length };
  }));
});

// Single train detail
app.get('/api/trains/:no', (req, res) => {
  const { trains, stationMeta } = getData();
  const train = trains[req.params.no];
  if (!train) return res.status(404).json({ error: 'Train not found' });

  // Enrich stops with halt duration and station code
  const stops = train.stops.map(s => {
    const arr  = timeToMinutes(s.arrival);
    const dep  = timeToMinutes(s.departure);
    const halt = (arr != null && dep != null) ? dep - arr : null;
    const code = getStationMetaEntry(stationMeta, s.station).code || '';
    return { ...s, haltMin: halt, code };
  });

  const stats = computeJourneyStats(train);

  const status = train.cancelled
    ? { label: 'Cancelled', cls: 'danger', detail: train.cancellationReason || 'Seasonal service is not currently running' }
    : liveStatus(train.stops);

  res.json({
    ...train,
    isCancelled: !!train.cancelled,
    operationalStatus: train.operationalStatus || inferOperationalStatus(train),
    stops,
    journeyTime:   stats.journeyTime,
    totalDistance: stats.totalDistance,
    avgSpeed:      stats.avgSpeed,
    status,
    coaches: getTrainCoachComposition(train.trainNo, train.type),
  });
});

// Trains between two stations
app.get('/api/between', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'from and to are required' });
  
  const { trains, stationMeta, stationLookup, stations } = getData();
  const fromKey = resolveStationQueryPreferred(from, stationLookup, stations);
  const toKey = resolveStationQueryPreferred(to, stationLookup, stations);
  
  const includeCancelled = isTruthyFlag(req.query.includeCancelled);
  const dateIso = String(req.query.date || '').trim();
  const preference = String(req.query.preference || '').trim().toLowerCase();
  const requestedTypeRaw = String(req.query.type || '').trim();
  const requestedType = requestedTypeRaw === 'Mail' ? 'Express' : requestedTypeRaw;
  const requestedDays = String(req.query.days || '').trim().toLowerCase();
  const depFrom = String(req.query.depFrom || '').trim();
  const depTo = String(req.query.depTo || '').trim();
  const arrFrom = String(req.query.arrFrom || '').trim();
  const arrTo = String(req.query.arrTo || '').trim();
  
  const fromNorm = fromKey ? normalizeStation(fromKey) : null;
  const toNorm = toKey ? normalizeStation(toKey) : null;
  const fl = from.toLowerCase(), tl = to.toLowerCase();

  // Find only direct trains
  const results = Object.values(trains)
    .filter(train => includeCancelled || !train.cancelled)
    .map(train => {
      if (!trainRunsOnDate(train.days, dateIso)) return null;
      
      let bestMatch = null;
      for (let i = 0; i < train.stops.length; i++) {
        const fromStopCandidate = train.stops[i];
        const fromMatched = fromKey
          ? normalizeStation(fromStopCandidate.station) === fromNorm
          : matchesStationQuery(fl, fromStopCandidate.station, getStationMetaEntry(stationMeta, fromStopCandidate.station).code);
        if (!fromMatched) continue;

        for (let j = i + 1; j < train.stops.length; j++) {
          const toStopCandidate = train.stops[j];
          const toMatched = toKey
            ? normalizeStation(toStopCandidate.station) === toNorm
            : matchesStationQuery(tl, toStopCandidate.station, getStationMetaEntry(stationMeta, toStopCandidate.station).code);
          if (!toMatched) continue;

          const depMinCandidate = timeToMinutes(fromStopCandidate?.departure || fromStopCandidate?.arrival);
          const arrMinCandidate = timeToMinutes(toStopCandidate?.arrival || toStopCandidate?.departure);
          let durationCandidate = (depMinCandidate != null && arrMinCandidate != null) ? arrMinCandidate - depMinCandidate : null;
          if (durationCandidate != null && durationCandidate < 0) durationCandidate += 1440;

          if (!bestMatch || (durationCandidate != null && (bestMatch.duration == null || durationCandidate < bestMatch.duration))) {
            bestMatch = { fromStop: fromStopCandidate, toStop: toStopCandidate, duration: durationCandidate };
          }
        }
      }

      if (!bestMatch) return null;

      const { fromStop, toStop } = bestMatch;
      const depMin = timeToMinutes(fromStop?.departure || fromStop?.arrival);
      const arrMin = timeToMinutes(toStop?.arrival || toStop?.departure);
      let duration = (depMin != null && arrMin != null) ? arrMin - depMin : null;
      if (duration != null && duration < 0) duration += 1440;
      
      const fromCode = fromStop ? getStationMetaEntry(stationMeta, fromStop.station).code || '' : '';
      const toCode = toStop ? getStationMetaEntry(stationMeta, toStop.station).code || '' : '';

      return {
        trainNo: train.trainNo,
        trainName: train.trainName,
        type: train.type,
        days: train.days,
        fromStation: fromStop?.station,
        fromCode,
        fromDisplay: formatStationDisplay(fromStop?.station || '', fromCode),
        fromDep: fromStop?.departure || fromStop?.arrival,
        toStation: toStop?.station,
        toCode,
        toDisplay: formatStationDisplay(toStop?.station || '', toCode),
        toArr: toStop?.arrival || toStop?.departure,
        duration,
        stopCount: train.stops.length,
        routeCategory: 'direct',
        isCancelled: !!train.cancelled,
        cancelled: !!train.cancelled,
        cancellationReason: train.cancellationReason || '',
        operationalStatus: train.operationalStatus || inferOperationalStatus(train),
        quota: 'General',
        availabilityStatus: 'Check live availability',
        classComposition: coachComposition(train.type).map(c => c.label),
      };
    })
    .filter(Boolean);

  // Apply filters
  let finalResults = results;
  
  if (requestedType && requestedType !== 'all') {
    finalResults = finalResults.filter(r => String(r.type || '') === requestedType);
  }
  if (requestedDays) {
    finalResults = finalResults.filter(r => String(r.days || '').toLowerCase().includes(requestedDays));
  }
  if (depFrom && depTo) {
    finalResults = finalResults.filter(r => inTimeWindow(timeToMinutes(r.fromDep), depFrom, depTo));
  }
  if (arrFrom && arrTo) {
    finalResults = finalResults.filter(r => inTimeWindow(timeToMinutes(r.toArr), arrFrom, arrTo));
  }

  // Sort results
  if (preference === 'fastest') {
    finalResults.sort((a, b) => (a.duration ?? 9999) - (b.duration ?? 9999));
  } else if (preference === 'latest-departure') {
    finalResults.sort((a, b) => (timeToMinutes(b.fromDep)||0) - (timeToMinutes(a.fromDep)||0));
  } else {
    finalResults.sort((a, b) => (timeToMinutes(a.fromDep)||9999) - (timeToMinutes(b.fromDep)||9999));
  }

  res.json(finalResults);
});

// Unified v2 search endpoint (single mechanism for pair + broad discovery)
app.get('/api/search', (req, res) => {
  const { trains, stationLookup, stationMeta, stations } = getData();

  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  const q = String(req.query.q || req.query.search || '').trim();
  const typeRaw = String(req.query.type || '').trim();
  const type = typeRaw === 'Mail' ? 'Express' : typeRaw;
  const zone = String(req.query.zone || '').trim();
  const division = String(req.query.division || '').trim();
  const days = String(req.query.days || '').trim().toLowerCase();
  const depFrom = String(req.query.depFrom || '').trim();
  const depTo = String(req.query.depTo || '').trim();
  const arrFrom = String(req.query.arrFrom || '').trim();
  const arrTo = String(req.query.arrTo || '').trim();
  const dateIso = String(req.query.date || '').trim();
  const preference = String(req.query.preference || '').trim().toLowerCase();
  const includeCancelled = isTruthyFlag(req.query.includeCancelled) || isExplicitCancelledQuery(q, trains);

  const hasPairQuery = !!from && !!to;
  const mode = hasPairQuery ? 'pair' : 'network';

  let items = [];

  if (hasPairQuery) {
    const fromKey = resolveStationQueryPreferred(from, stationLookup, stations);
    const toKey = resolveStationQueryPreferred(to, stationLookup, stations);
    const fromLooksCode = /^[A-Z0-9]{2,6}$/.test(String(from || '').trim());
    const toLooksCode = /^[A-Z0-9]{2,6}$/.test(String(to || '').trim());
    const fromNorm = normalizeStation(fromLooksCode ? (fromKey || from) : extractStationQuery(from));
    const toNorm = normalizeStation(toLooksCode ? (toKey || to) : extractStationQuery(to));
    const fromCluster = getNeighborCluster(fromNorm);
    const toCluster = getNeighborCluster(toNorm);
    const fromAllowed = fromCluster.members;
    const toAllowed = toCluster.members;

    items = Object.values(trains)
      .filter(train => includeCancelled || !train.cancelled)
      .map(train => {
        if (!trainRunsOnDate(train.days, dateIso)) return null;

        let bestMatch = null;
        for (let i = 0; i < train.stops.length; i++) {
          const fromStopCandidate = train.stops[i];
          const fromStationNorm = normalizeStation(fromStopCandidate.station);
          const fromMatched = fromAllowed.includes(fromStationNorm);
          if (!fromMatched) continue;

          for (let j = i + 1; j < train.stops.length; j++) {
            const toStopCandidate = train.stops[j];
            const toStationNorm = normalizeStation(toStopCandidate.station);
            const toMatched = toAllowed.includes(toStationNorm);
            if (!toMatched) continue;

            const depMinCandidate = timeToMinutes(fromStopCandidate?.departure || fromStopCandidate?.arrival);
            const arrMinCandidate = timeToMinutes(toStopCandidate?.arrival || toStopCandidate?.departure);
            let durationCandidate = (depMinCandidate != null && arrMinCandidate != null) ? arrMinCandidate - depMinCandidate : null;
            if (durationCandidate != null && durationCandidate < 0) durationCandidate += 1440;

            const fromExact = fromStationNorm === fromNorm;
            const toExact = toStationNorm === toNorm;
            const matchScore = (fromExact ? 0 : 1) + (toExact ? 0 : 1);

            if (
              !bestMatch ||
              matchScore < (bestMatch.matchScore ?? 99) ||
              (matchScore === (bestMatch.matchScore ?? 99) && durationCandidate != null && (bestMatch.duration == null || durationCandidate < bestMatch.duration))
            ) {
              bestMatch = {
                fromStop: fromStopCandidate,
                toStop: toStopCandidate,
                duration: durationCandidate,
                matchScore,
              };
            }
          }
        }

        if (!bestMatch) return null;

        const { fromStop, toStop } = bestMatch;
        const depMin = timeToMinutes(fromStop?.departure || fromStop?.arrival);
        const arrMin = timeToMinutes(toStop?.arrival || toStop?.departure);
        let duration = (depMin != null && arrMin != null) ? arrMin - depMin : null;
        if (duration != null && duration < 0) duration += 1440;

        const fromCode = fromStop ? getStationMetaEntry(stationMeta, fromStop.station).code || '' : '';
        const toCode = toStop ? getStationMetaEntry(stationMeta, toStop.station).code || '' : '';

        const actualFrom = normalizeStation(fromStop?.station);
        const actualTo = normalizeStation(toStop?.station);
        const fromViaNeighbor = actualFrom !== fromNorm;
        const toViaNeighbor = actualTo !== toNorm;
        const routeCategory = (!fromViaNeighbor && !toViaNeighbor)
          ? 'direct'
          : (fromViaNeighbor && toViaNeighbor)
            ? 'neighbor-both'
            : fromViaNeighbor
              ? 'neighbor-origin'
              : 'neighbor-destination';

        const fromTransfer = fromViaNeighbor ? getNeighborTransfer(fromCluster.primary, actualFrom, 'from-key') : null;
        const toTransfer = toViaNeighbor ? getNeighborTransfer(toCluster.primary, actualTo, 'to-key') : null;
        const transferPenaltyMin = (fromTransfer?.transferTimeMin || 0) + (toTransfer?.transferTimeMin || 0);
        const totalJourneyMin = duration != null ? duration + transferPenaltyMin : null;
        const transferCount = (fromTransfer ? 1 : 0) + (toTransfer ? 1 : 0);

        return {
          trainNo: train.trainNo,
          trainName: train.trainName,
          type: train.type,
          days: train.days,
          fromStation: fromStop?.station,
          fromCode,
          fromDisplay: formatStationDisplay(fromStop?.station || '', fromCode),
          fromDep: fromStop?.departure || fromStop?.arrival,
          toStation: toStop?.station,
          toCode,
          toDisplay: formatStationDisplay(toStop?.station || '', toCode),
          toArr: toStop?.arrival || toStop?.departure,
          duration,
          stopCount: train.stops.length,
          routeCategory,
          requestedFrom: fromNorm,
          requestedTo: toNorm,
          fromTransfer,
          toTransfer,
          transferCount,
          transferPenaltyMin,
          totalJourneyMin,
          totalFareInr: [fromTransfer, toTransfer]
            .map(t => parseFareInr(t?.fare))
            .reduce((sum, val) => sum + (val || 0), 0),
          isCancelled: !!train.cancelled,
          cancelled: !!train.cancelled,
          cancellationReason: train.cancellationReason || '',
          operationalStatus: train.operationalStatus || inferOperationalStatus(train),
          quota: 'General',
          availabilityStatus: 'Check live availability',
          classComposition: coachComposition(train.type).map(c => c.label),
        };
      })
      .filter(Boolean);

    if (type && type !== 'all') items = items.filter(r => String(r.type || '') === type);
    if (days) items = items.filter(r => String(r.days || '').toLowerCase().includes(days));
    if (depFrom && depTo) items = items.filter(r => inTimeWindow(timeToMinutes(r.fromDep), depFrom, depTo));
    if (arrFrom && arrTo) items = items.filter(r => inTimeWindow(timeToMinutes(r.toArr), arrFrom, arrTo));

    const dedupeByTrainNo = (list) => {
      const bestByTrain = new Map();
      list.forEach(row => {
        const key = String(row.trainNo || '').trim();
        if (!key) return;
        const prev = bestByTrain.get(key);
        if (!prev) {
          bestByTrain.set(key, row);
          return;
        }
        const prevTime = prev.totalJourneyMin ?? prev.duration ?? 9999;
        const currTime = row.totalJourneyMin ?? row.duration ?? 9999;
        if (currTime < prevTime) {
          bestByTrain.set(key, row);
          return;
        }
        if (currTime === prevTime) {
          const prevDep = timeToMinutes(prev.fromDep) ?? 9999;
          const currDep = timeToMinutes(row.fromDep) ?? 9999;
          if (currDep < prevDep) bestByTrain.set(key, row);
        }
      });
      return [...bestByTrain.values()];
    };

    // Direct first, and alternatives always included, but never duplicate a train.
    const directItems = dedupeByTrainNo(items.filter(r => r.routeCategory === 'direct'));
    const directTrainNos = new Set(directItems.map(r => String(r.trainNo || '')));
    const alternateItems = dedupeByTrainNo(items.filter(r => r.routeCategory !== 'direct' && !directTrainNos.has(String(r.trainNo || ''))));
    items = [...directItems, ...alternateItems];

    // Keep direct options first, then assisted neighbor options.
    items.sort((a, b) => {
      const rank = r => (r.routeCategory === 'direct' ? 0 : 1);
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;

      if (preference === 'fastest') {
        return (a.totalJourneyMin ?? a.duration ?? 9999) - (b.totalJourneyMin ?? b.duration ?? 9999);
      }
      if (preference === 'latest-departure') {
        return (timeToMinutes(b.fromDep) || 0) - (timeToMinutes(a.fromDep) || 0);
      }
      return (timeToMinutes(a.fromDep) || 9999) - (timeToMinutes(b.fromDep) || 9999);
    });
  } else {
    items = Object.values(trains).filter(t => includeCancelled || !t.cancelled);

    if (q) {
      const query = q.toLowerCase();
      items = items.filter(t =>
        t.trainNo.includes(query) ||
        (t.trainName || '').toLowerCase().includes(query) ||
        (t.origin || '').toLowerCase().includes(query) ||
        (t.destination || '').toLowerCase().includes(query) ||
        (t.originCode || '').toLowerCase().includes(query) ||
        (t.destinationCode || '').toLowerCase().includes(query)
      );
    }

    if (type && type !== 'all') items = items.filter(t => t.type === type);
    if (days) items = items.filter(t => (t.days || '').toLowerCase().includes(days));
    if (dateIso) items = items.filter(t => trainRunsOnDate(t.days, dateIso));
    if (zone) items = items.filter(t => (t.zone || '').toLowerCase().includes(zone.toLowerCase()));

    if (division) {
      const div = division.toLowerCase();
      items = items.filter(t => {
        const o = getStationMetaEntry(stationMeta, t.origin).division || '';
        const d = getStationMetaEntry(stationMeta, t.destination).division || '';
        return o.toLowerCase().includes(div) || d.toLowerCase().includes(div);
      });
    }

    if (from) {
      const key = resolveStationQueryPreferred(from, stationLookup, stations);
      const requested = key ? normalizeStation(key) : null;
      const fq = from.toLowerCase();
      items = items.filter(t => requested
        ? normalizeStation(t.origin) === requested
        : matchesStationQuery(fq, t.origin, t.originCode));
    }

    if (to) {
      const key = resolveStationQueryPreferred(to, stationLookup, stations);
      const requested = key ? normalizeStation(key) : null;
      const tq = to.toLowerCase();
      items = items.filter(t => requested
        ? normalizeStation(t.destination) === requested
        : matchesStationQuery(tq, t.destination, t.destinationCode));
    }

    if (depFrom && depTo) {
      items = items.filter(t => {
        const dep = timeToMinutes(t.stops[0]?.departure || t.stops[0]?.arrival);
        return inTimeWindow(dep, depFrom, depTo);
      });
    }

    if (arrFrom && arrTo) {
      items = items.filter(t => {
        const last = t.stops[t.stops.length - 1];
        const arr = timeToMinutes(last?.arrival || last?.departure);
        return inTimeWindow(arr, arrFrom, arrTo);
      });
    }

    const sortByNo = () => items.sort((a, b) => parseInt(a.trainNo, 10) - parseInt(b.trainNo, 10));
    const sortByName = () => items.sort((a, b) => (a.trainName || '').localeCompare(b.trainName || ''));
    const sortByDeparture = () => items.sort((a, b) => (timeToMinutes(a.stops[0]?.departure || a.stops[0]?.arrival) ?? 9999) - (timeToMinutes(b.stops[0]?.departure || b.stops[0]?.arrival) ?? 9999));

    if (preference === 'name') sortByName();
    else if (preference === 'departure' || preference === 'earliest-departure') sortByDeparture();
    else sortByNo();

    items = items.map(t => {
      const dep = t.stops[0]?.departure || t.stops[0]?.arrival || '';
      const arr = t.stops[t.stops.length - 1]?.arrival || '';
      const originDivision = getStationMetaEntry(stationMeta, t.origin).division || '';
      const destinationDivision = getStationMetaEntry(stationMeta, t.destination).division || '';
      return {
        trainNo: t.trainNo,
        trainName: t.trainName,
        type: t.type,
        days: t.days,
        origin: t.origin,
        originCode: t.originCode,
        originDisplay: t.originDisplay,
        destination: t.destination,
        destinationCode: t.destinationCode,
        destinationDisplay: t.destinationDisplay,
        departure: dep,
        arrival: arr,
        zone: t.zone || '',
        originDivision,
        destinationDivision,
        isCancelled: !!t.cancelled,
        cancelled: !!t.cancelled,
        cancellationReason: t.cancellationReason || '',
        operationalStatus: t.operationalStatus || inferOperationalStatus(t),
        stopsCount: t.stops.length,
      };
    });
  }

  res.json({
    mechanism: 'mrrts-search-v2',
    mode,
    total: items.length,
    query: {
      from: from || null,
      to: to || null,
      q: q || null,
      type: type || null,
      zone: zone || null,
      division: division || null,
      days: days || null,
      depFrom: depFrom || null,
      depTo: depTo || null,
      arrFrom: arrFrom || null,
      arrTo: arrTo || null,
      date: dateIso || null,
      preference: preference || null,
    },
    items,
  });
});

// List stations
app.get('/api/stations', (req, res) => {
  const { search, limit, includeUncoded } = req.query;
  const showUncoded = includeUncoded === '1' || includeUncoded === 'true';
  const { stations, stationMeta } = getData();
  let list = Object.values(stations);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(s => s.name.toLowerCase().includes(q) || (s.code||'').toLowerCase().includes(q) || (s.displayName||'').toLowerCase().includes(q));
  }
  list.sort((a, b) => a.name.localeCompare(b.name));
  // Filter out invalid station entries and hide uncoded stations by default.
  list = list.filter(s => s.name && s.name !== 'Attribute' && !s.name.includes('\\') && !s.name.includes('/') && s.trainCount > 0 && (showUncoded || !!s.code));
  if (limit) list = list.slice(0, parseInt(limit, 10));
  
  res.json(list.map(s => {
    return {
      name: s.name,
      code: s.code,
      displayName: s.displayName,
      division: s.division,
      stnType: s.stnType,
      trainCount: s.trainCount || s.trains.length,
    };
  }));
});

// Single station detail (trains at station)
app.get('/api/stations/:name', (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const { stations, stationLookup, trains, stationGraph, dataFreshness } = getData();
  const key = resolveStationQuery(name, stationLookup) || Object.keys(stations).find(k => k.toLowerCase() === name.toLowerCase());
  if (!key) return res.status(404).json({ error: 'Station not found' });
  const station = stations[key];
  const profile = STATION_INFO_PROFILES[station.code] || {};
  
  // Build trains at this station
  const trainsAtStation = (station.trains || []).map(row => {
    const t = trains[row.trainNo] || {};
    const status = t.cancelled
      ? { label: 'Cancelled', cls: 'danger', detail: t.cancellationReason || 'Seasonal service is not currently running' }
      : liveStatus(t.stops || []);
    return {
      ...row,
      type: t.type || row.type,
      origin: t.origin || '',
      destination: t.destination || '',
      originCode: t.originCode || '',
      destinationCode: t.destinationCode || '',
      originDisplay: t.originDisplay || formatStationDisplay(t.origin || '', t.originCode || ''),
      destinationDisplay: t.destinationDisplay || formatStationDisplay(t.destination || '', t.destinationCode || ''),
      zone: t.zone || '',
      cancelled: !!t.cancelled,
      cancellationReason: t.cancellationReason || '',
      status,
      haltedAt: station.name,
    };
  });

  const classCounts = {};
  trainsAtStation.forEach(t => {
    const type = t.type || 'Unknown';
    classCounts[type] = (classCounts[type] || 0) + 1;
  });

  const originating = trainsAtStation.filter(t => t.origin === station.name).length;
  const terminating = trainsAtStation.filter(t => t.destination === station.name).length;
  const superfastTrains = (classCounts['SF Express'] || 0) + (classCounts['Rajdhani'] || 0) + (classCounts['Shatabdi'] || 0) + (classCounts['Duronto'] || 0);
  const humsafarTrains = trainsAtStation.filter(t => String(t.trainName || '').toLowerCase().includes('humsafar')).length;
  const vandeBharatTrains = trainsAtStation.filter(t => String(t.trainName || '').toLowerCase().includes('vande bharat')).length;

  const nearby20 = findNearbyStations(stationGraph, station.name, 0, 20).map(item => {
    const s = stations[item.name] || {};
    return { name: item.name, code: s.code || '', displayName: s.displayName || formatStationDisplay(item.name, s.code || ''), distanceKm: item.distanceKm };
  });
  const nearby21to50 = findNearbyStations(stationGraph, station.name, 20.001, 50).map(item => {
    const s = stations[item.name] || {};
    return { name: item.name, code: s.code || '', displayName: s.displayName || formatStationDisplay(item.name, s.code || ''), distanceKm: item.distanceKm };
  });

  const names = profile.names || { en: station.name || '', hi: '', kn: '' };
  const payload = {
    ...station,
    trains: trainsAtStation,
    officialName: station.name,
    names,
    trackInfo: profile.trackInfo || '',
    followers: profile.followers ?? '',
    lastUpdated: dataFreshness.lastUpdatedIso,
    dataFreshness,
    stats: {
      platforms: profile.platforms ?? '',
      haltingTrains: trainsAtStation.length,
      originatingTrains: originating,
      terminatingTrains: terminating,
      classCounts,
      summaryByClass: {
        mailExpressTrains: classCounts['Express'] || 0,
        passengerTrains: classCounts['Local'] || 0,
        memuTrains: classCounts['MEMU'] || 0,
        superfastTrains,
        humsafarTrains,
        vandeBharatTrains,
      },
    },
    address: profile.address || '',
    state: profile.state || '',
    elevationM: profile.elevationM ?? '',
    operational: {
      type: station.stnType || 'Regular',
      category: profile.category || '',
      zoneCode: profile.zoneCode || '',
      zoneName: profile.zoneName || '',
      division: profile.divisionName || station.division || '',
    },
    tips: profile.tips || [],
    recentNews: profile.news || [],
    nearbyStations20: nearby20,
    nearbyStations21to50: nearby21to50,
  };

  res.json(payload);
});

app.get('/station/:code', (req, res) => {
  const code = String(req.params.code || '').trim();
  if (!code) return res.status(400).send('Invalid station code');
  res.redirect(`/#stations?code=${encodeURIComponent(code)}`);
});

// ─── START ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n🚂  MRRTS Info  →  http://localhost:${PORT}\n`);
  getData(); // warm cache
});
