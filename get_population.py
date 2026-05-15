import csv
import json
import requests
import time

def get_station_names():
    names = []
    with open('MRRTS Stn List.txt', 'r', encoding='utf-8') as f:
        lines = f.readlines()
        for line in lines[2:]: # skip header and empty line
            parts = line.strip().split('\t')
            if len(parts) >= 2:
                name = parts[1].strip()
                # Clean up names like 'Kallahalli (M)' -> 'Kallahalli'
                name = name.split('(')[0].strip()
                if name:
                    names.append(name)
    return names

stations = get_station_names()

print(f"Total stations to search: {len(stations)}")

chunk_size = 30
populations = {}

def build_query(names_chunk):
    values = " ".join([f'"{name}"@en' for name in names_chunk])
    query = f"""
    SELECT ?itemLabel (MAX(?pop) as ?population) WHERE {{
      VALUES ?itemLabel {{ {values} }}
      ?item wdt:P131* wd:Q1185.
      ?item rdfs:label ?itemLabel.
      ?item wdt:P1082 ?pop.
    }} GROUP BY ?itemLabel
    """
    return query

url = 'https://query.wikidata.org/sparql'

for i in range(0, len(stations), chunk_size):
    chunk = stations[i:i+chunk_size]
    query = build_query(chunk)
    try:
        r = requests.get(url, params={'format': 'json', 'query': query}, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
        if r.status_code == 200:
            data = r.json()
            for result in data['results']['bindings']:
                name = result['itemLabel']['value']
                pop = result['population']['value']
                populations[name] = pop
        else:
            print(f"Error {r.status_code} on chunk {i}")
    except Exception as e:
        print("Error on chunk:", e)
    time.sleep(1.5)

with open('MRRTS Stn Population.txt', 'w', encoding='utf-8') as f:
    f.write("Station Name\tPopulation\n")
    for name in stations:
        f.write(f"{name}\t{populations.get(name, 'Not Found')}\n")

print(f"Found population for {len(populations)} stations.")
