# MRRTS — Rake Register & Coach Composition Chart
**Railway Safety and Security Council | Mandya Regional Rail Transit System**
*Compiled: 2026-03-15 | Effective: 2026-03-14 (includes newly introduced trains)*

---

## Coach Code Reference

| Code | Full Name | Class |
|------|-----------|-------|
| LOMG | Loco + Manager + General (unreserved end coach) | End coach — used when GS coaches present in rake |
| LOMC | Loco + Manager + Chair Car (reserved end coach) | End coach — used when Chair Car rake, not fully AC 3-tier |
| LOMB | Loco + Manager + 3-tier AC (reserved, fully AC, long-dist end) | End coach — used for fully AC rakes with B coaches |
| GS | General/Unreserved | Unreserved |
| S | Sleeper Class | Non-AC Sleeper |
| B | 3-tier AC | 3A |
| A | 2-tier AC | 2A |
| H | 1st AC | 1A |
| HA | 1st AC cum 2-tier | 1A+2A combined |
| AB | 2-tier cum 3-tier | 2A+3A combined |
| C | Chair Car (AC) | AC Chair |
| E | Executive Chair Car | Executive AC Chair |
| D | Chair Car (Non-AC) | Non-AC Chair |
| BC | 3-tier cum Chair Car (AC) | 3A+CC combined |
| SD | Sleeper cum Chair Car (Non-AC) | SL+Non-AC Chair combined |

### AC Allocation Priority Rule

For all trains with running distance greater than 35 km, at least one AC coach is mandatory.
AC coach type must follow this priority and eligibility rule:
1. 1st AC (`H`) only if that train already carries `H` class in its category pattern.
2. 2-tier AC (`A`) only if that train already carries `A` class in its category pattern.
3. 2-tier cum 3-tier AC (`AB`) where applicable in existing pattern.
4. 3-tier AC (`B`) as default AC allocation for Mail/Express long-distance mixed rakes.
5. AC Chair Car (`C`/`E`) for day intercity and short-corridor chair-car oriented services.

---

## RSA Groups

Rake Sharing Arrangement (RSA) means multiple train numbers operate using the **same physical rake** in a carefully scheduled cycle through the day.
Policy lock: all trains sharing an RSA group must have identical rake composition and coach sequence (reverse order only in opposite direction). No intra-group composition changes are permitted.

### RSA Group A — Chunchanagiri Long-Haul Pair
**Trains:** 20101 / 20102
**Rakes Allocated: 1**

Daily cycle:
```
20101  Chunchanagiri → Kaveri        06:00 — 09:28
20102  Kaveri         → Chunchanagiri 15:00 — 18:39
```
This pair now runs with a long-haul mixed comfort rake (includes 3-tier AC + Sleeper), so it is separated from the former six-service shared pool.

---

### RSA Group B — Hosagavi Division
**Trains:** 20107 / 20108 / 20135 / 20136
**Rakes Allocated: 1**

Daily cycle:
```
20107  Mysuru         → Channapattana  06:00 — 09:01
20136  Channapattana  → Induvalu       09:30 — 10:49
20135  Induvalu       → Channapattana  11:20 — 12:32
20108  Channapattana  → Mysuru         16:30 — 18:55
```
One rake covers all four services. Rests at Channapattana from 12:32 to 16:30 (3h 58m).

---

## Complete Train-wise Rake Compositions

Rakes are listed **from origin-end to destination-end** for the UP/first-numbered direction.
The return working uses the same rake in physical reverse.
Newly introduced trains are marked **[NEW]**.

---

### 20xxx Series — Passenger / Mail / Express

---

#### 20101 / 20102 — Chunchanagiri - Kaveri Terminal Mail
**RSA Group A** | Mail/Express | Chunchanagiri Division | 170.3 km
**Rakes Allocated: 1** (dedicated pair RSA)

| # | Code | Class | Notes |
|---|------|-------|-------|
| 1 | LOMG | End Coach | Loco + Manager + GS |
| 2 | GS | General | Unreserved |
| 3 | B | 3-tier AC | Long-haul AC quota (priority rule) |
| 4 | S | Sleeper | |
| 5 | S | Sleeper | |
| 6 | GS | General | Unreserved |
| 7 | GS | General | Unreserved |
| 8 | LOMG | End Coach | Loco + Manager + GS |

**Formation:** LOMG · GS · B · S · S · GS · GS · LOMG | **8 coaches**

---

#### 20103 / 20104 — Chunchanagiri - Chennapattana Mail
**No RSA** | Mail/Express | Hosagavi Division | 147.2 km
**Rakes Allocated: 1**

*Turnaround at Channapattana: 2h 01m (20103 arr 14:29 → 20104 dep 16:30)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | B | 3-tier AC |
| 4 | S | Sleeper |
| 5 | S | Sleeper |
| 6 | GS | General |
| 7 | LOMG | End Coach |

**Formation:** LOMG · GS · B · S · S · GS · LOMG | **7 coaches**

---

#### 20105 / 20106 — Mysuru - Chunchanagiri Mail
**No RSA** | Mail/Express | Mysuru Division | 167.5 km
**Rakes Allocated: 1**

*Turnaround at Chunchanagiri: 6h 00m (20105 arr 10:00 → 20106 dep 16:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | B | 3-tier AC |
| 4 | S | Sleeper |
| 5 | S | Sleeper |
| 6 | S | Sleeper |
| 7 | GS | General |
| 8 | LOMG | End Coach |

**Formation:** LOMG · GS · B · S · S · S · GS · LOMG | **8 coaches**

---

#### 20107 / 20108 — Mysuru - Chennapattana Mail
**RSA Group B** | Mail/Express | Mysuru Division | 109.6 km
**Rakes Allocated: 1** (shared across RSA Group B)

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | B | 3-tier AC |
| 3 | S | Sleeper |
| 4 | S | Sleeper |
| 5 | GS | General |
| 6 | LOMG | End Coach |

**Formation:** LOMG · B · S · S · GS · LOMG | **6 coaches**

---

#### 20109 / 20110 — Mandya ↔ Mysuru Vishweshwaraiah Express
**No RSA** | Mail/Express | Mandya Division | 46.6 km
**Rakes Allocated: 1**

*Short suburban corridor via Arakere. Revised to include one AC Chair Car while retaining commuter-focused seating mix.*
*Turnaround at Mysuru: 8h 38m (20109 arr 08:22 → 20110 dep 17:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | C | Chair Car (AC) |
| 4 | D | Chair Car (Non-AC) |
| 5 | GS | General |
| 6 | LOMG | End Coach |

**Formation:** LOMG · GS · C · D · GS · LOMG | **6 coaches**

---

#### 20111 / 20112 — Mandya ↔ K R Pete Melukote Express
**No RSA** | Express | K R Pete Division | 71 km
**Rakes Allocated: 1**

*Very tight turnaround at K R Pete: 15 min (20111 arr 10:25 → 20112 dep 10:40)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | B | 3-tier AC |
| 3 | S | Sleeper |
| 4 | GS | General |
| 5 | LOMG | End Coach |

**Formation:** LOMG · B · S · GS · LOMG | **5 coaches**

---

#### 20113 / 20114 — Kaveri ↔ K R Pete Gokula Express
**No RSA** | Express | Kaveri Division | 134.2 km
**Rakes Allocated: 1**

*Turnaround at K R Pete: 51 min (20113 arr 12:59 → 20114 dep 13:50)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | B | 3-tier AC |
| 4 | S | Sleeper |
| 5 | S | Sleeper |
| 6 | GS | General |
| 7 | LOMG | End Coach |

**Formation:** LOMG · GS · B · S · S · GS · LOMG | **7 coaches**

---

#### 20115 / 20116 — Kaveri ↔ Krishnarajasagara Kaveri Express
**No RSA** | Express | KRS Division | 121.3 km
**Rakes Allocated: 1**

*Turnaround at KRS: 34 min (20115 arr 14:21 → 20116 dep 14:55)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | B | 3-tier AC |
| 4 | S | Sleeper |
| 5 | S | Sleeper |
| 6 | GS | General |
| 7 | LOMG | End Coach |

**Formation:** LOMG · GS · B · S · S · GS · LOMG | **7 coaches**

---

#### 20117 / 20118 — Mandya - Krishnarajapete Express
**No RSA** | Express | Mandya Division | 101 km
**Rakes Allocated: 1**

*Turnaround at K R Pete: 30 min (20117 arr 13:17 → 20118 dep 13:47)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | B | 3-tier AC |
| 3 | S | Sleeper |
| 4 | S | Sleeper |
| 5 | GS | General |
| 6 | LOMG | End Coach |

**Formation:** LOMG · B · S · S · GS · LOMG | **6 coaches**

---

#### 20119 / 20120 — Kadakola ↔ Kowdle Varuna Express
**No RSA** | Mail/Express | Mysuru Division | 163.3 km
**Rakes Allocated: 1**

*Longest non-RSA Express on the network. Turnaround at Kowdle: 24 min (20119 arr 11:16 → 20120 dep 11:40)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | B | 3-tier AC |
| 4 | S | Sleeper |
| 5 | S | Sleeper |
| 6 | S | Sleeper |
| 7 | GS | General |
| 8 | LOMG | End Coach |

**Formation:** LOMG · GS · B · S · S · S · GS · LOMG | **8 coaches**

---

#### 20121 / 20122 — Mysuru - Kowdle Express (Via: Arakere)
**No RSA** | Express | Hosagavi Division | 117.7 km
**Rakes Allocated: 1**

*Turnaround at Kowdle: 40 min (20121 arr 13:17 → 20122 dep 13:57)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | B | 3-tier AC |
| 4 | S | Sleeper |
| 5 | S | Sleeper |
| 6 | GS | General |
| 7 | LOMG | End Coach |

**Formation:** LOMG · GS · B · S · S · GS · LOMG | **7 coaches**

---

#### 20123 / 20124 — Induvalu ↔ Belagola Krishna Express
**No RSA** | Express | Induvalu Division | 52 km
**Rakes Allocated: 1**

*Short express, serves KRS heritage cluster. Turnaround at Belagola: 30 min (20123 arr 12:24 → 20124 dep 12:54)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | B | 3-tier AC |
| 3 | S | Sleeper |
| 4 | GS | General |
| 5 | LOMG | End Coach |

**Formation:** LOMG · B · S · GS · LOMG | **5 coaches**

---

#### 20133 / 20134 — Induvalu ↔ Chunchanagiri Aditya Express
**No RSA** | Mail/Express | Chunchanagiri Division | 104.6 km
**Rakes Allocated: 1**

*Runs as a dedicated pair with medium-distance Express composition (includes one 3-tier AC coach).*

**Formation:** LOMG · GS · B · S · S · GS · GS · LOMG | **8 coaches**

---

#### 20135 / 20136 — Induvalu ↔ Channapattana Kanva Express
**RSA Group B** | Express | Mysuru Division | 52.6 km
**Rakes Allocated: 1** (shared across RSA Group B — same rake as 20107/20108)

*Same physical rake as 20107/20108. Composition identical.*

**Formation:** LOMG · B · S · S · GS · LOMG | **6 coaches**

---

#### 20137 / 20138 — Induvalu ↔ Kaveri Navayuga Express
**No RSA** | Mail/Express | Chunchanagiri Division | 76.7 km
**Rakes Allocated: 1**

*Runs as a dedicated pair with medium-distance Express composition (includes one 3-tier AC coach).*

**Formation:** LOMG · GS · B · S · S · GS · GS · LOMG | **8 coaches**

---

### 22xxx Series — Superfast Express

22xxx services are mixed Superfast operations: premium corridors remain mostly AC, while selected corridors carry GS unreserved coaches along with mandatory AC accommodation.

---

#### 22101 / 22102 — Mandya ↔ Mysuru Maharaja SF Express
**No RSA** | Superfast | Mandya Division | 61.5 km
**Rakes Allocated: 1**

*Turnaround at Mysuru: 10h 17m (22101 arr 07:43 → 22102 dep 18:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · LOMC | **7 coaches**

---

#### 22103 / 22104 — Kollegala ↔ Srirangapattana SF Express
**No RSA** | AC Express | Kaveri Division | 109.4 km
**Rakes Allocated: 1**

*Long-distance AC corridor with one Sleeper coach added for overnight-capable demand. Turnaround at Srirangapattana: 1h 14m (22103 arr 08:06 → 22104 dep 09:20)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | C | Chair Car (AC) |
| 3 | C | Chair Car (AC) |
| 4 | S | Sleeper |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | C | Chair Car (AC) |
| 8 | LOMC | End Coach |

**Formation:** LOMC · C · C · S · C · C · C · LOMC | **8 coaches**

---

#### 22106 / 22107 — Induvalu ↔ T Narsipura Suvarna SF Express
**No RSA** | SF Express | Induvalu Division | 67.1 km
**Rakes Allocated: 1**

*Tight turnaround at T Narsipura: 22 min (22106 arr 09:33 → 22107 dep 09:55)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · LOMC | **7 coaches**

---

#### 22124 / 22125 — Mandya ↔ Krishnarajasagara Paschima SF Express
**No RSA** | Superfast | Mandya Division | 48.9 km
**Rakes Allocated: 1**

*Shortest Superfast on network with mixed reserved/unreserved load profile. Turnaround at KRS: 31 min (22124 arr 12:14 → 22125 dep 12:45)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | C | Chair Car (AC) |
| 4 | GS | General |
| 5 | LOMG | End Coach |

**Formation:** LOMG · GS · C · GS · LOMG | **5 coaches**

---

#### 22126 / 22127 — Mandya ↔ Krishnarajapete Prerna SF Express
**No RSA** | Superfast | K R Pete Division | 66.8 km
**Rakes Allocated: 1**

*Mixed Superfast rake with unreserved demand coverage while retaining AC Executive/Chair capacity. Turnaround at K R Pete: 54 min (22126 arr 15:08 → 22127 dep 16:02)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | E | Executive Chair Car |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | GS | General |
| 7 | LOMG | End Coach |

**Formation:** LOMG · GS · E · C · C · GS · LOMG | **7 coaches**

---

#### 22128 / 22129 — Mandya ↔ Mysuru Chamundi SF Express
**No RSA** | Superfast | Mandya Division | 61.5 km
**Rakes Allocated: 1**

*Turnaround at Mysuru: 10h 27m (22128 arr 07:33 → 22129 dep 18:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · LOMC | **7 coaches**

---

#### 22130 / 22131 — Induvalu ↔ Kowdle Shimsha SF Express
**No RSA** | SF Express | Hosagavi Division | 72.6 km
**Rakes Allocated: 1**

*Mixed Superfast rake with unreserved coverage for intermediate demand. Tight turnaround at Kowdle: 20 min (22130 arr 10:25 → 22131 dep 10:45)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | E | Executive Chair Car |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | GS | General |
| 7 | LOMG | End Coach |

**Formation:** LOMG · GS · E · C · C · GS · LOMG | **7 coaches**

---

### 14xxx Series — Rajdhani Express

All Rajdhani trains are fully AC — LOMB end coaches used throughout.

---

#### 14001 / 14002 — Mandya ↔ Mysuru Rajdhani Express (Via: Srirangapattana)
**No RSA** | Rajdhani | Mandya Division | 61.5 km
**Rakes Allocated: 1**

*Turnaround at Mysuru: 3h 22m (14001 arr 11:08 → 14002 dep 14:30)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | HA | 1A + 2A |
| 3 | A | 2-tier AC |
| 4 | B | 3-tier AC |
| 5 | B | 3-tier AC |
| 6 | LOMB | End Coach |

**Formation:** LOMB · HA · A · B · B · LOMB | **6 coaches**

---

#### 14003 / 14004 — Mandya ↔ Kowdle Rajdhani Express
**No RSA** | Rajdhani | Hosagavi Division | 67.1 km
**Rakes Allocated: 1**

*Tight turnaround at Kowdle: 33 min (14003 arr 07:07 → 14004 dep 07:40)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | HA | 1A + 2A |
| 3 | A | 2-tier AC |
| 4 | B | 3-tier AC |
| 5 | B | 3-tier AC |
| 6 | B | 3-tier AC |
| 7 | LOMB | End Coach |

**Formation:** LOMB · HA · A · B · B · B · LOMB | **7 coaches**

---

#### 14005 / 14006 — Induvalu - Chunchanagiri Rajdhani Express (Via: Mandya Bypass)
**No RSA** | Rajdhani | Mandya Division | 102.7 km
**Rakes Allocated: 1**

*Longest Rajdhani on network. Turnaround at Chunchanagiri: 10h 22m (14005 arr 07:38 → 14006 dep 18:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | H | 1st AC |
| 3 | HA | 1A + 2A |
| 4 | A | 2-tier AC |
| 5 | B | 3-tier AC |
| 6 | B | 3-tier AC |
| 7 | B | 3-tier AC |
| 8 | B | 3-tier AC |
| 9 | LOMB | End Coach |

**Formation:** LOMB · H · HA · A · B · B · B · B · LOMB | **9 coaches**

---

#### 14007 / 14008 — Induvalu ↔ Mysuru Rajdhani Express (Via: Arakere)
**No RSA** | Rajdhani | Induvalu Division | 41.2 km
**Rakes Allocated: 1**

*Shortest Rajdhani on network. Turnaround at Mysuru: 11h 18m (14007 arr 06:42 → 14008 dep 18:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | HA | 1A + 2A |
| 3 | B | 3-tier AC |
| 4 | B | 3-tier AC |
| 5 | LOMB | End Coach |

**Formation:** LOMB · HA · B · B · LOMB | **5 coaches**

---

#### 14009 / 14010 — Induvalu ↔ Krishnarajapete Rajdhani Express (Via: Pandavapura) ★ NEW
**No RSA** | Rajdhani | K R Pete Division | 61.4 km
**Rakes Allocated: 1**

*Longest rake on the network — 10 coaches. Turnaround at K R Pete: 8h 01m (14009 arr 08:59 → 14010 dep 17:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | H | 1st AC |
| 3 | HA | 1A + 2A |
| 4 | A | 2-tier AC |
| 5 | A | 2-tier AC |
| 6 | B | 3-tier AC |
| 7 | B | 3-tier AC |
| 8 | B | 3-tier AC |
| 9 | B | 3-tier AC |
| 10 | LOMB | End Coach |

**Formation:** LOMB · H · HA · A · A · B · B · B · B · LOMB | **10 coaches**

---

#### 14011 / 14012 — Induvalu ↔ Belagola Rajdhani Express ★ NEW
**No RSA** | Rajdhani | Mysuru Division | 49.1 km
**Rakes Allocated: 1**

*Heritage corridor via KRS. Turnaround at Belagola: 6h 34m (14011 arr 09:56 → 14012 dep 16:30)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | HA | 1A + 2A |
| 3 | A | 2-tier AC |
| 4 | A | 2-tier AC |
| 5 | B | 3-tier AC |
| 6 | B | 3-tier AC |
| 7 | B | 3-tier AC |
| 8 | LOMB | End Coach |

**Formation:** LOMB · HA · A · A · B · B · B · LOMB | **8 coaches**

---

### 12xxx Series — Shatabdi Express

All Shatabdi trains are Chair Car (AC) — LOMC end coaches.

---

#### 12001 / 12002 — Mandya - Kaveri Terminal Shatabdi Express (Via: Kirugavalu)
**No RSA** | Shatabdi | Kaveri Division | 67.2 km
**Rakes Allocated: 1**

*Turnaround at Kaveri: 5h 45m (12001 arr 11:00 → 12002 dep 16:45)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · LOMC | **7 coaches**

---

#### 12006 / 12007 — Induvalu ↔ Melukote Shatabdi Express ★ NEW
**No RSA** | Shatabdi | Induvalu Division | 47.2 km
**Rakes Allocated: 1**

*Serves Melukote pilgrimage branch. Turnaround at Melukote: 54 min (12006 arr 16:06 → 12007 dep 17:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · LOMC | **7 coaches**

---

#### 12008 / 12009 — Induvalu ↔ Krishnarajapete Shatabdi Express
**No RSA** | Shatabdi | Induvalu Division | 70.6 km
**Rakes Allocated: 1**

*Turnaround at K R Pete: 34 min (12008 arr 11:56 → 12009 dep 12:30)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · LOMC | **7 coaches**

---

#### 12010 / 12011 — Induvalu ↔ Krishnarajasagara Shatabdi Express ★ NEW
**No RSA** | Shatabdi | Mysuru Division | 43.5 km
**Rakes Allocated: 1**

*Fastest and shortest Shatabdi on network (41 min). Turnaround at KRS: 39 min (12010 arr 10:31 → 12011 dep 11:10)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · LOMC | **5 coaches**

---

#### 12013 / 12014 — Induvalu ↔ Nagamangala Shatabdi Express ★ NEW
**No RSA** | Shatabdi | Induvalu Division | 62.6 km
**Rakes Allocated: 1**

*Longest Shatabdi on network. Provides first daytime Shatabdi service on Nagamangala branch (only previously served by 20133/34 Aditya Express at night).
UP direction is 12013 (Induvalu→Nagamangala), DOWN is 12014 (Nagamangala→Induvalu).*
*Turnaround at Nagamangala: 14h 52m (12014 arr 14:13 → 12013 dep next cycle)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | E | Executive Chair Car |
| 3 | C | Chair Car (AC) |
| 4 | C | Chair Car (AC) |
| 5 | C | Chair Car (AC) |
| 6 | C | Chair Car (AC) |
| 7 | C | Chair Car (AC) |
| 8 | C | Chair Car (AC) |
| 9 | LOMC | End Coach |

**Formation:** LOMC · E · C · C · C · C · C · C · LOMC | **9 coaches**

---

### 11xxx Series — Duronto Express

---

#### 11001 / 11002 — Krishnarajapete - Chennapattana Duronto Express
**No RSA** | Duronto | Induvalu Division | 118.2 km
**Rakes Allocated: 1**

*Mixed reserved rake — SL + 3A + 2A. Not fully AC, hence LOMC end coaches.
Turnaround at Channapattana: 27 min (11001 arr 10:58 → 11002 dep 11:25)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMC | End Coach |
| 2 | S | Sleeper |
| 3 | S | Sleeper |
| 4 | B | 3-tier AC |
| 5 | B | 3-tier AC |
| 6 | A | 2-tier AC |
| 7 | HA | 1A + 2A |
| 8 | LOMC | End Coach |

**Formation:** LOMC · S · S · B · B · A · HA · LOMC | **8 coaches**

---

### 13xxx Series — Garib Rath Express

---

#### 13001 / 13002 — Kowdle - Belagola Garib Rath Express
**No RSA** | Garib Rath | KRS Division | 108.8 km
**Rakes Allocated: 1**

*Garib Rath is a fully AC economy long-distance service. No non-AC coach is provided.
Turnaround at Belagola: 1h 51m (13001 arr 13:09 → 13002 dep 15:00)*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | B | 3-tier AC |
| 3 | B | 3-tier AC |
| 4 | B | 3-tier AC |
| 5 | B | 3-tier AC |
| 6 | B | 3-tier AC |
| 7 | LOMB | End Coach |

**Formation:** LOMB · B · B · B · B · B · LOMB | **7 coaches**

---

### 15xxx Series — Humsafar Express

---

#### 15005 / 15006 — Kunigal - Tirumakudalu Narsipura Humsafar Express
**No RSA** | Humsafar | T Narsipura Division | 200.9 km
**Rakes Allocated: 2**

*Longest service on the entire MRRTS network at 200.9 km. Humsafar is maintained as a fully AC long-distance service with only 3-tier AC accommodation.
15006 (T.Narsipura→Kunigal 10:35→14:31) and 15005 (Kunigal→T.Narsipura 14:25→18:01) overlap at Kunigal by 6 minutes — **two separate rakes are mandatory**.*

| # | Code | Class |
|---|------|-------|
| 1 | LOMB | End Coach |
| 2 | B | 3-tier AC |
| 3 | B | 3-tier AC |
| 4 | B | 3-tier AC |
| 5 | B | 3-tier AC |
| 6 | B | 3-tier AC |
| 7 | B | 3-tier AC |
| 8 | B | 3-tier AC |
| 9 | B | 3-tier AC |
| 10 | LOMB | End Coach |

**Formation:** LOMB · B · B · B · B · B · B · B · B · LOMB | **10 coaches**

---

### 90xxx Series — Local (MEMU)

All local trains are unreserved — LOMG end coaches with GS coaches only.

---

#### 90551–90568 — Tubinakere ↔ Hanakere Local (via Mandya)
**No RSA** | Local | Mandya Division | ~21 km
**Rakes Allocated: 3**

*9 trip pairs per day (06:05 first departure → 23:35 last return). With ~45 min journey time and ~2 hr frequency, 3 rakes comfortably cover all 9 UP + 9 DN trips with maintenance margin.*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | GS | General |
| 4 | GS | General |
| 5 | LOMG | End Coach |

**Formation:** LOMG · GS · GS · GS · LOMG | **5 coaches**

---

#### 90651–90664 — Kodiyala ↔ Chamalapura Local (via Mandya)
**No RSA** | Local | Mandya Division | ~21 km
**Rakes Allocated: 2**

*7 trip pairs per day (07:20 first departure → 22:57 last return). 2 rakes are sufficient for frequency and maintenance.*

| # | Code | Class |
|---|------|-------|
| 1 | LOMG | End Coach |
| 2 | GS | General |
| 3 | GS | General |
| 4 | GS | General |
| 5 | LOMG | End Coach |

**Formation:** LOMG · GS · GS · GS · LOMG | **5 coaches**

---

## Summary Table — All Trains

| Train No | Name | Route | Type | Zone | Dist (km) | Coaches | Formation (brief) | RSA | Rakes |
|----------|------|-------|------|------|-----------|---------|-------------------|-----|-------|
| 20101/02 | Chunchanagiri - Kaveri Terminal Mail | Chunchanagiri ↔ Kaveri Terminal | Mail/Exp | Chunchanagiri | 170.3 | 8 | LOMG·GS·B·S·S·GS·GS·LOMG | Group A | 1 |
| 20103/04 | Chunchanagiri - Chennapattana Mail | Chunchanagiri ↔ Chennapattana | Mail/Exp | Hosagavi | 147.2 | 7 | LOMG·GS·B·S·S·GS·LOMG | None | 1 |
| 20105/06 | Mysuru - Chunchanagiri Mail | Mysuru ↔ Chunchanagiri | Mail/Exp | Mysuru | 167.5 | 8 | LOMG·GS·B·S·S·S·GS·LOMG | None | 1 |
| 20107/08 | Mysuru - Chennapattana Mail | Mysuru ↔ Chennapattana | Mail/Exp | Mysuru | 109.6 | 6 | LOMG·B·S·S·GS·LOMG | Group B | 1 |
| 20109/10 | Vishweshwaraiah Exp | Mandya ↔ Mysuru (via ARA) | Mail/Exp | Mandya | 46.6 | 6 | LOMG·GS·C·D·GS·LOMG | None | 1 |
| 20111/12 | Melukote Exp | Mandya ↔ K R Pete | Express | K R Pete | 71.0 | 5 | LOMG·B·S·GS·LOMG | None | 1 |
| 20113/14 | Gokula Exp | Kaveri ↔ K R Pete | Express | Kaveri | 134.2 | 7 | LOMG·GS·B·S·S·GS·LOMG | None | 1 |
| 20115/16 | Kaveri Exp | Kaveri ↔ KRS | Express | KRS | 121.3 | 7 | LOMG·GS·B·S·S·GS·LOMG | None | 1 |
| 20117/18 | Mandya - Krishnarajapete Express | Mandya ↔ Krishnarajapete | Express | Mandya | 101.0 | 6 | LOMG·B·S·S·GS·LOMG | None | 1 |
| 20119/20 | Varuna Exp | Kadakola ↔ Kowdle | Mail/Exp | Mysuru | 163.3 | 8 | LOMG·GS·B·S·S·S·GS·LOMG | None | 1 |
| 20121/22 | Mysuru - Kowdle Express (Via: Arakere) | Mysuru ↔ Kowdle | Express | Hosagavi | 117.7 | 7 | LOMG·GS·B·S·S·GS·LOMG | None | 1 |
| 20123/24 | Krishna Exp | Induvalu ↔ Belagola | Express | Induvalu | 52.0 | 5 | LOMG·B·S·GS·LOMG | None | 1 |
| 20133/34 | Aditya Exp | Induvalu ↔ Chunchanagiri | Mail/Exp | Chunchanagiri | 104.6 | 8 | LOMG·GS·B·S·S·GS·GS·LOMG | None | 1 |
| 20135/36 | Kanva Exp | Induvalu ↔ Channapattana | Express | Mysuru | 52.6 | 6 | LOMG·B·S·S·GS·LOMG | Group B | 1 |
| 20137/38 | Navayuga Exp | Induvalu ↔ Kaveri | Mail/Exp | Chunchanagiri | 76.7 | 8 | LOMG·GS·B·S·S·GS·GS·LOMG | None | 1 |
| 22101/02 | Maharaja SF Express | Mandya ↔ Mysuru | Superfast | Mandya | 61.5 | 7 | LOMC·E·C·C·C·C·LOMC | None | 1 |
| 22103/04 | Kollegala - Srirangapattana SF Express | Kollegala ↔ Srirangapattana | AC Exp | Kaveri | 109.4 | 8 | LOMC·C·C·S·C·C·C·LOMC | None | 1 |
| 22106/07 | Suvarna SF Express | Induvalu ↔ T Narsipura | SF Exp | Induvalu | 67.1 | 7 | LOMC·E·C·C·C·C·LOMC | None | 1 |
| 22124/25 | Paschima SF Express | Mandya ↔ KRS | Superfast | Mandya | 48.9 | 5 | LOMG·GS·C·GS·LOMG | None | 1 |
| 22126/27 | Prerna SF Express | Mandya ↔ K R Pete | Superfast | K R Pete | 66.8 | 7 | LOMG·GS·E·C·C·GS·LOMG | None | 1 |
| 22128/29 | Chamundi SF Express | Mandya ↔ Mysuru | Superfast | Mandya | 61.5 | 7 | LOMC·E·C·C·C·C·LOMC | None | 1 |
| 22130/31 | Shimsha SF Express | Induvalu ↔ Kowdle | SF Exp | Hosagavi | 72.6 | 7 | LOMG·GS·E·C·C·GS·LOMG | None | 1 |
| 14001/02 | Mandya - Mysuru Rajdhani Express (Via: Srirangapattana) | Mandya ↔ Mysuru | Rajdhani | Mandya | 61.5 | 6 | LOMB·HA·A·B·B·LOMB | None | 1 |
| 14003/04 | Mandya - Kowdle Rajdhani Express | Mandya ↔ Kowdle | Rajdhani | Hosagavi | 67.1 | 7 | LOMB·HA·A·B·B·B·LOMB | None | 1 |
| 14005/06 | Induvalu - Chunchanagiri Rajdhani Express (Via: Mandya Bypass) | Induvalu ↔ Chunchanagiri | Rajdhani | Mandya | 102.7 | 9 | LOMB·H·HA·A·B·B·B·B·LOMB | None | 1 |
| 14007/08 | Induvalu - Mysuru Rajdhani Express (Via: Arakere) | Induvalu ↔ Mysuru | Rajdhani | Induvalu | 41.2 | 5 | LOMB·HA·B·B·LOMB | None | 1 |
| 14009/10 ★ | Induvalu - Krishnarajapete Rajdhani Express (Via: Pandavapura) | Induvalu ↔ Krishnarajapete | Rajdhani | K R Pete | 61.4 | **10** | LOMB·H·HA·A·A·B·B·B·B·LOMB | None | 1 |
| 14011/12 ★ | Induvalu - Belagola Rajdhani Express | Induvalu ↔ Belagola | Rajdhani | Mysuru | 49.1 | 8 | LOMB·HA·A·A·B·B·B·LOMB | None | 1 |
| 12001/02 | Mandya - Kaveri Terminal Shatabdi Express (Via: Kirugavalu) | Mandya ↔ Kaveri Terminal | Shatabdi | Kaveri | 67.2 | 7 | LOMC·E·C·C·C·C·LOMC | None | 1 |
| 12006/07 ★ | Induvalu - Melukote Shatabdi Express | Induvalu ↔ Melukote | Shatabdi | Induvalu | 47.2 | 7 | LOMC·E·C·C·C·C·LOMC | None | 1 |
| 12008/09 | Induvalu - Krishnarajapete Shatabdi Express | Induvalu ↔ Krishnarajapete | Shatabdi | Induvalu | 70.6 | 7 | LOMC·E·C·C·C·C·LOMC | None | 1 |
| 12010/11 ★ | Induvalu - Krishnarajasagara Shatabdi Express | Induvalu ↔ Krishnarajasagara | Shatabdi | Mysuru | 43.5 | **5** | LOMC·E·C·C·LOMC | None | 1 |
| 12013/14 ★ | Induvalu - Nagamangala Shatabdi Express | Induvalu ↔ Nagamangala | Shatabdi | Induvalu | 62.6 | 9 | LOMC·E·C·C·C·C·C·C·LOMC | None | 1 |
| 11001/02 | Krishnarajapete - Chennapattana Duronto Express | Krishnarajapete ↔ Chennapattana | Duronto | Induvalu | 118.2 | 8 | LOMC·S·S·B·B·A·HA·LOMC | None | 1 |
| 13001/02 | Kowdle - Belagola Garib Rath Express | Kowdle ↔ Belagola | Garib Rath | KRS | 108.8 | 7 | LOMB·B·B·B·B·B·LOMB | None | 1 |
| 15005/06 | Kunigal - Tirumakudalu Narsipura Humsafar Express | Kunigal ↔ Tirumakudalu Narsipura | Humsafar | T Narsipura | 200.9 | **10** | LOMB·B·B·B·B·B·B·B·B·LOMB | None | **2** |
| 90551–68 | Local | Tubinakere ↔ Hanakere | Local | Mandya | ~21 | 5 | LOMG·GS·GS·GS·LOMG | None | **3** |
| 90651–64 | Local | Kodiyala ↔ Chamalapura | Local | Mandya | ~21 | 5 | LOMG·GS·GS·GS·LOMG | None | **2** |

★ = Newly introduced train (effective 2026-03-14)

---

## Fleet Count Summary

| Category | Train Pairs | Rakes Required |
|---|---|---|
| Passenger / Mail / Express (20xxx) | 15 pairs | 14 rakes (RSA Group A pair uses 1, Group B shares 1 across two pairs) |
| Superfast Express (22xxx) | 7 pairs | 7 rakes |
| Rajdhani Express (14xxx) | 6 pairs | 6 rakes |
| Shatabdi Express (12xxx) | 5 pairs | 5 rakes |
| Duronto Express (11xxx) | 1 pair | 1 rake |
| Garib Rath Express (13xxx) | 1 pair | 1 rake |
| Humsafar Express (15xxx) | 1 pair | 2 rakes |
| Local / MEMU (90xxx) | 2 services | 5 rakes |
| **TOTAL** | **38 services** | **41 rakes** |

> Current RSA savings are concentrated in Group B (4 train services on 1 rake), while 20101/02 runs a dedicated long-haul pair RSA due to upgraded AC mix.
