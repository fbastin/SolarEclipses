"""Builds data/places.js, the places the page can search for, from GeoNames.

    python3 tools/places.py GEONAMES_FOLDER [EARTH_PLACES_JSON]

GEONAMES_FOLDER holds cities15000.txt (unzipped) and admin1CodesASCII.txt, from
https://download.geonames.org/export/dump/ : every place of 15,000 people or more, and every
capital, with its time zone. EARTH_PLACES_JSON, optional, is data/places.json of the Earth project
(https://github.com/fbastin/Earth), whose cities carry their French names (also from GeoNames).

Each place is one line, the most populous first: its GeoNames id in base 36, its name, its French
name if different, its country (ISO code), its first-level division (an index into admins), its
latitude and longitude (two decimals: about a kilometre), its time zone (an index into zones).
"""
import json, sys, unicodedata
from pathlib import Path


def fold(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')


def b36(n):
    s = ''
    while True:
        n, r = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if not n: return s


def main():
    src = Path(sys.argv[1])
    admin1 = {}
    for line in (src / 'admin1CodesASCII.txt').read_text(encoding='utf-8').splitlines():
        f = line.split('\t')
        admin1[f[0]] = f[1]
    fr = {}
    if len(sys.argv) > 2:
        for c in json.loads(Path(sys.argv[2]).read_text(encoding='utf-8'))['cities']:
            name_fr, name_en, lat, lon = c[0], c[1] or c[0], c[3], c[4]
            if name_fr != name_en:
                fr.setdefault((round(lat), round(lon)), []).append((lat, lon, fold(name_en), name_fr))
    rows = []
    for line in (src / 'cities15000.txt').read_text(encoding='utf-8').splitlines():
        f = line.split('\t')
        gid, name, ascii_name, lat, lon, cc, adm, pop, tz = int(f[0]), f[1], f[2], float(f[4]), float(f[5]), f[8], f[10], int(f[14] or 0), f[17]
        name_fr = ''
        keys = {fold(name), fold(ascii_name)}
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for la, lo, en, nf in fr.get((round(lat) + a, round(lon) + b), ()):
                    if abs(la - lat) < 0.2 and abs(lo - lon) < 0.2 and en in keys:
                        name_fr = nf
        rows.append((pop, gid, name, name_fr if name_fr != name else '', cc, admin1.get(f'{cc}.{adm}', ''), lat, lon, tz))
    rows.sort(key=lambda r: -r[0])
    zones = sorted({r[8] for r in rows})
    admins = sorted({r[5] for r in rows})
    zi, ai = {z: i for i, z in enumerate(zones)}, {a: i for i, a in enumerate(admins)}
    lines = [f'{b36(gid)}|{name}|{nf}|{cc}|{b36(ai[adm])}|{lat:.2f}|{lon:.2f}|{b36(zi[tz])}'.replace('|0.', '|.').replace('|-0.', '|-.')
             for _, gid, name, nf, cc, adm, lat, lon, tz in rows]
    out = Path(__file__).resolve().parent.parent / 'data' / 'places.js'
    out.write_text('// Made by tools/places.py from GeoNames (https://www.geonames.org/, CC BY 4.0): do not edit by hand.\n'
                   '// Lines: GeoNames id (base 36) | name | French name | country | division (base 36) | latitude | longitude | time zone (base 36)\n'
                   'window.PLACES = {\nzones: ' + json.dumps(zones, separators=(',', ':')) + ',\nadmins: ' + json.dumps(admins, ensure_ascii=False, separators=(',', ':')) +
                   ',\nrows: ' + json.dumps('\n'.join(lines), ensure_ascii=False) + '\n};\n', encoding='utf-8')
    print(f'{len(rows)} places, {sum(1 for r in rows if r[3])} with a French name, {len(zones)} time zones; wrote {out}')


if __name__ == '__main__':
    main()
