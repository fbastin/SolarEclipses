"""Reads NASA's catalogue of solar eclipses for 1901-2100 into tools/nasa-1901-2100.json, for tools/check.js.

    python3 tools/nasa_catalogue.py

Source: F. Espenak and J. Meeus, Five Millennium Catalog of Solar Eclipses, NASA GSFC,
https://eclipse.gsfc.nasa.gov/SEcat5/SE1901-2000.html and SE2001-2100.html. For each eclipse:
the date and Terrestrial Dynamical Time of greatest eclipse, ΔT (s), the saros series, the type
(P partial, A annular, T total, H hybrid; a second letter for non-central eclipses and the like),
gamma, the magnitude at greatest eclipse, where it is (latitude, longitude), the Sun's altitude
there, the path width (km) and the central duration (s).
"""
import json, re, urllib.request
from pathlib import Path

PAGES = ['https://eclipse.gsfc.nasa.gov/SEcat5/SE1901-2000.html', 'https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html']
MONTHS = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
ROW = re.compile(r'^\s*\d{5}\s+(\d{4}) (\w{3}) (\d\d)\s+(\d\d:\d\d:\d\d)\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\S+)\s+\S+\s+'
                 r'(-?\d\.\d+)\s+(\d\.\d+)\s+(\d+)([NS])\s+(\d+)([EW])\s+(\d+)(?:\s+(\d+|-))?(?:\s+(\d\d)m(\d\d)s)?')


def main():
    rows = []
    for url in PAGES:
        with urllib.request.urlopen(url, timeout=60) as r:
            text = re.sub(r'<[^>]*>', '', r.read().decode('latin-1'))
        for line in text.splitlines():
            m = ROW.match(line)
            if not m: continue
            y, mo, d, td, dt, _, saros, typ, gamma, mag, la, ns, lo, ew, alt, width, mm, ss = m.groups()
            rows.append({'date': f'{y}-{MONTHS[mo]:02d}-{d}', 'td': td, 'dt': int(dt), 'saros': int(saros), 'type': typ,
                         'gamma': float(gamma), 'mag': float(mag), 'lat': int(la) * (1 if ns == 'N' else -1),
                         'lon': int(lo) * (1 if ew == 'E' else -1), 'alt': int(alt),
                         'width': int(width) if width and width != '-' else None,
                         'dur': int(mm) * 60 + int(ss) if mm else None})
    out = Path(__file__).resolve().parent / 'nasa-1901-2100.json'
    out.write_text('[\n' + ',\n'.join(json.dumps(r, separators=(',', ':')) for r in rows) + '\n]\n', encoding='utf-8')
    print(len(rows), 'eclipses; wrote', out)


if __name__ == '__main__':
    main()
