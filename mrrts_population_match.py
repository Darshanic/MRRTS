#!/usr/bin/env python3
"""Improved MRRTS matching: parse station list, query Census geosearch, write Markdown report.

Writes: MRRTS_Station_Populations_2011.md (overwrites)
"""
import re
import time
from pathlib import Path
import requests
from difflib import SequenceMatcher
import urllib3

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

ROOT = Path(__file__).resolve().parent
INPUT = ROOT / 'MRRTS Stn List.txt'
OUT_MD = ROOT / 'MRRTS_Station_Populations_2011.md'

API = 'https://censusindia.gov.in/nada/index.php/api/tables/geosearch/2011'

# Lightweight alias map (expand as you review results)
alias_map = {
    'Mysuru': 'Mysore',
    'Kollegal': 'Kollegal',
}

# District preference (bias queries) near MRRTS; used as additional query terms
district_hints = ['Mandya','Mysore','Ramanagara','Tumkur','Chamarajanagar','Hassan','Bangalore Rural','Bengaluru Rural','Bengaluru']

def split_columns(line: str):
    if '\t' in line:
        return [c.strip() for c in line.split('\t') if c.strip()]
    # fallback: split on multiple spaces
    parts = re.split(r'\s{2,}', line.strip())
    if len(parts) > 1:
        return parts
    # last resort: single-space split
    return [p.strip() for p in line.split(' ') if p.strip()]

def extract_station_name(raw: str):
    cols = split_columns(raw)
    # Common layout: [SlNo, Station Name, Code, Division, Type]
    if len(cols) >= 2:
        return cols[1]
    return cols[0]

def clean(s: str) -> str:
    if not s: return ''
    s = s.strip()
    s = re.sub(r"[(),]", ' ', s)
    return ' '.join(s.split())

def score(a: str, b: str) -> float:
    return SequenceMatcher(None, (a or '').lower(), (b or '').lower()).ratio()

def geosearch(q: str):
    try:
        r = requests.get(API, params={'search': q}, timeout=30, verify=False)
        r.raise_for_status()
        return r.json()
    except Exception:
        return None

def pick_best(results, target):
    best = None; best_s = 0.0
    for m in results:
        # Census API uses 'areaname' for place name in many responses
        name = m.get('areaname') or m.get('name') or ''
        s = score(target, name)
        if s > best_s:
            best_s = s; best = (m,s)
    return best

def get_population_from_meta(meta: dict):
    if not meta: return ''
    # try common keys
    for k in ('population','Population','POPULATION'):
        if k in meta and meta[k]:
            return meta[k]
    attrs = meta.get('attributes') or {}
    for k in ('POPULATION','TotPop','Total_Population','TOT_POP','TOTAL_POP','TOTAL'):
        if k in attrs and attrs[k]:
            return attrs[k]
    return ''

def main():
    lines = []
    with INPUT.open(encoding='utf-8', errors='ignore') as fh:
        for line in fh:
            t = line.strip()
            if t:
                lines.append(t)

    records = []
    for i, raw in enumerate(lines, start=1):
        name = extract_station_name(raw)
        clean_name = clean(name)
        query = alias_map.get(clean_name, clean_name)

        # try several query variants: name, name + district hints
        candidates = []
        # primary
        js = geosearch(query)
        time.sleep(0.12)
        if js and js.get('results'):
            candidates.extend(js['results'])

        # try biasing with district hints
        for d in district_hints:
            q2 = f"{query} {d}"
            js2 = geosearch(q2)
            time.sleep(0.08)
            if js2 and js2.get('results'):
                candidates.extend(js2['results'])

        matched = ''
        level = district = state = pop = ''
        score_val = 0.0
        status = 'Not Matched'

        if candidates:
            best = pick_best(candidates, query)
            if best:
                m, s = best
                matched = m.get('areaname') or m.get('name') or ''
                level = m.get('level') or ''
                district = m.get('district') or m.get('districtname') or ''
                state = m.get('state') or m.get('statename') or ''
                pop = m.get('population') or m.get('pop') or ''
                score_val = s
                if pop:
                    status = 'Matched'
                elif s >= 0.70:
                    status = 'Matched (no pop in meta)'
                else:
                    status = 'Matched (low confidence)'

        records.append({'Station Raw': raw, 'Station': name, 'Clean': clean_name, 'Matched': matched, 'Level': level, 'District': district, 'State': state, 'Population': pop, 'Score': f"{score_val:.3f}", 'Status': status})
        if i % 50 == 0:
            print(f'Processed {i}/{len(lines)}')

    # write Markdown
    with OUT_MD.open('w', encoding='utf-8') as fh:
        fh.write('# MRRTS Station Populations (Census 2011)\n\n')
        fh.write('Automated matching using Census of India geosearch API.\n\n')
        fh.write(f'- Stations processed: {len(records)}\n')
        matched_count = sum(1 for r in records if r['Status'].startswith('Matched'))
        fh.write(f'- Matched (any confidence): {matched_count}\n\n')
        fh.write('| Station | Matched Place | Level | District | State | Population (2011) | Score | Status |\n')
        fh.write('| --- | --- | --- | --- | --- | ---: | ---: | --- |\n')
        for r in records:
            pop = r['Population'] if r['Population'] is not None else ''
            fh.write(f"| {r['Station']} | {r['Matched']} | {r['Level']} | {r['District']} | {r['State']} | {pop} | {r['Score']} | {r['Status']} |\n")

    print('WROTE', OUT_MD)

if __name__ == '__main__':
    main()
