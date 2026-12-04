"""Finds every solar eclipse from 1901 to 2100 and writes its Besselian elements to data/eclipses.js.

    python3 tools/besselian.py

Needs PyEphem (pip install ephem, or the Debian/Ubuntu package python3-ephem) and numpy.

The Besselian elements describe the Moon's shadow in the "fundamental plane": the plane through the
Earth's centre perpendicular to the shadow axis, the line through the centres of the Sun and the
Moon. Unit: the Earth's equatorial radius. At time t (hours since t0, Universal Time):
    x, y      the shadow axis in that plane (x towards the east, y towards the north)
    d, mu     the declination of the axis and its Greenwich hour angle (degrees)
    l1, l2    the radii of the penumbra and of the umbra in the plane (l2 < 0: the umbra reaches
              the Earth, the eclipse is total there; l2 > 0: annular)
    tf1, tf2  the tangents of the half-angles of the penumbral and umbral cones
Method: Explanatory Supplement to the Astronomical Almanac (3rd ed., 2013), chapter 11, and
J. Meeus, Elements of Solar Eclipses 1951-2200 (1989). The positions are PyEphem's apparent
geocentric positions and the hour angle comes from apparent sidereal time, so the elements are in
Universal Time with PyEphem's own value of ΔT.

The Moon's radius is k1 = 0.2725076 Earth radii for the penumbra and for l2; calc.js turns l2
into the umbra of a total eclipse, k2 = 0.272281, as NASA does. Sun: 959.63" at 1 au.

Each eclipse gets cubic polynomials fitted from t0 - 4 h to t0 + 4 h, t0 being the whole hour
nearest greatest eclipse (when the axis passes closest to the Earth's centre). Its saros series
comes from its lunation number: eclipses 223 lunations apart are in the same series, and one inex
(358 lunations) later is the next series.
"""
import math, json, sys, datetime
from pathlib import Path
sys.dont_write_bytecode = True
import ephem
import ephem.stars
import numpy as np

AU = 149597870.7                                  # km
A = 6378.137                                      # the Earth's equatorial radius, km
R_SUN = math.radians(959.63 / 3600) * AU / A      # the Sun's radius, in Earth radii
K1 = 0.2725076
E2 = 0.00669438                                   # the square of the Earth's eccentricity
SUN, MOON = ephem.Sun(), ephem.Moon()
PLANETS = [ephem.Mercury(), ephem.Venus(), ephem.Mars(), ephem.Jupiter(), ephem.Saturn()]
STAR_MAG = 1.5                                    # the stars of the sky view: as bright as this, or brighter
STAR_DUPLICATES = {'Agena', 'Formalhaut', 'Adara'}  # other spellings or names of Hadar, Fomalhaut, Adhara
GW = ephem.Observer(); GW.lat = GW.lon = '0'; GW.pressure = 0
START, END = '1901/1/1', '2101/1/1'
REF_LUNATION, REF_SAROS = 300, 139                # 2024 April 8: lunation 300 (Meeus' numbering), saros 139


def raw(t):
    """The Besselian elements at PyEphem date t, from the positions."""
    SUN.compute(ephem.Date(t)); MOON.compute(ephem.Date(t))
    rs, rm = SUN.earth_distance * AU / A, MOON.earth_distance * AU / A
    S = rs * np.array([math.cos(SUN.g_dec) * math.cos(SUN.g_ra), math.cos(SUN.g_dec) * math.sin(SUN.g_ra), math.sin(SUN.g_dec)])
    am, dm = float(MOON.g_ra), float(MOON.g_dec)
    M = rm * np.array([math.cos(dm) * math.cos(am), math.cos(dm) * math.sin(am), math.sin(dm)])
    G = S - M
    g = np.linalg.norm(G)
    a, d = math.atan2(G[1], G[0]), math.asin(G[2] / g)
    x = rm * math.cos(dm) * math.sin(am - a)
    y = rm * (math.sin(dm) * math.cos(d) - math.cos(dm) * math.sin(d) * math.cos(am - a))
    z = rm * (math.sin(dm) * math.sin(d) + math.cos(dm) * math.cos(d) * math.cos(am - a))
    f1, f2 = math.asin((R_SUN + K1) / g), math.asin((R_SUN - K1) / g)
    GW.date = ephem.Date(t)
    return {'x': x, 'y': y, 'd': math.degrees(d), 'mu': math.degrees((float(GW.sidereal_time()) - a) % (2 * math.pi)),
            'l1': z * math.tan(f1) + K1 / math.cos(f1), 'l2': z * math.tan(f2) - K1 / math.cos(f2),
            'tf1': math.tan(f1), 'tf2': math.tan(f2)}


def golden(f, a, b, tol=0.1 / 86400):
    g = (math.sqrt(5) - 1) / 2
    c, d = b - g * (b - a), a + g * (b - a)
    fc, fd = f(c), f(d)
    while b - a > tol:
        if fc < fd: b, d, fd = d, c, fc; c = b - g * (b - a); fc = f(c)
        else: a, c, fc = c, d, fd; d = a + g * (b - a); fd = f(d)
    return (a + b) / 2


# Decimals kept for each coefficient (c0, c1, c2, c3): about a metre on the ground over ±4 h.
DECIMALS = {'x': (7, 7, 8, 9), 'y': (7, 7, 8, 9), 'd': (6, 6, 7, 8), 'mu': (6, 6, 7, 8),
            'l1': (7, 8, 9, 10), 'l2': (7, 8, 9, 10)}


def fit(t0):
    """Cubic polynomials in t (hours since t0), from t0 - 4 h to t0 + 4 h, and the largest fitting error."""
    ts = np.arange(-4, 4.0001, 1 / 12)
    rows = [raw(t0 + h / 24) for h in ts]
    el, err = [], 0
    for k in ('x', 'y', 'd', 'mu', 'l1', 'l2'):
        v = np.array([r[k] for r in rows])
        if k == 'mu': v = np.unwrap(np.radians(v)) * 180 / math.pi
        c = np.polyfit(ts, v, 3)[::-1]
        c = [round(float(a), n) for a, n in zip(c, DECIMALS[k])]
        err = max(err, float(np.max(np.abs(np.polyval(c[::-1], ts) - v))) * (math.pi / 180 if k in ('d', 'mu') else 1))
        el += c
    el += [float(f"{np.mean([r['tf1'] for r in rows]):.8g}"), float(f"{np.mean([r['tf2'] for r in rows]):.8g}")]
    return el, err


def saros(lunation):
    """The saros series of the eclipse at this lunation: L = 223 a + 358 b, series = REF_SAROS + b."""
    b = ((lunation - REF_LUNATION) * pow(358, -1, 223)) % 223
    return REF_SAROS + (b - 223 if b > 111 else b)


def sky(t0):
    """For the sky view, at t0: the Sun's right ascension, then the right ascension, declination and
    magnitude of Mercury, Venus, Mars, Jupiter and Saturn (apparent, geocentric, of the date; degrees)."""
    SUN.compute(t0)
    out = [round(math.degrees(SUN.g_ra), 3)]
    for p in PLANETS:
        p.compute(t0)
        out += [round(math.degrees(p.g_ra), 2), round(math.degrees(p.g_dec), 2), round(p.mag, 1)]
    return out


def stars():
    """The brightest stars of PyEphem's catalogue (from Hipparcos): name, right ascension and declination
    (J2000, degrees) and magnitude, brightest first."""
    out = []
    for name in ephem.stars.stars:
        if name in STAR_DUPLICATES:
            continue
        s = ephem.star(name)
        s.compute('2000/1/1.5', epoch='2000')
        if s.mag <= STAR_MAG:
            out.append([name, round(math.degrees(s.a_ra), 3), round(math.degrees(s.a_dec), 3), round(s.mag, 2)])
    return sorted(out, key=lambda r: r[3])


def find():
    out = []
    nm = ephem.next_new_moon(START)
    while nm < ephem.Date(END):
        b = raw(nm)
        if math.hypot(b['x'], b['y']) < 2.3:
            tm = golden(lambda t: (lambda r: r['x'] ** 2 + r['y'] ** 2)(raw(t)), nm - 0.25, nm + 0.25)
            b = raw(tm)
            # The Earth's outline in the plane is the ellipse x² + (y/ρ1)² = 1: is the penumbra on it?
            rho1 = math.sqrt(1 - E2 * math.cos(math.radians(b['d'])) ** 2)
            D = math.hypot(b['x'], b['y'])
            if D - 1 / math.hypot(b['x'] / D, b['y'] / D / rho1) < b['l1']:
                h = ephem.Date(tm).datetime() + datetime.timedelta(minutes=30)
                t0 = ephem.Date(h.replace(minute=0, second=0, microsecond=0))
                el, err = fit(t0)
                lunation = round((nm + 2415020 - 2451550.09766) / 29.530588861)
                dt = ephem.delta_t(ephem.Date(tm))
                out.append({'date': ephem.Date(tm).datetime().strftime('%Y-%m-%d'),
                            't0': h.strftime('%Y-%m-%dT%H:00:00Z'),
                            'tm': round((tm - t0) * 24, 6), 'saros': saros(lunation), 'dt': round(dt, 1), 'el': el,
                            'sky': sky(t0), 'err': err})
        nm = ephem.next_new_moon(nm + 1)
    return out


def main():
    found = find()
    path = Path(__file__).resolve().parent.parent / 'data' / 'eclipses.js'
    lines = [json.dumps({k: e[k] for k in ('date', 't0', 'tm', 'saros', 'dt', 'el', 'sky')}, separators=(',', ':')) for e in found]
    path.write_text('// Made by tools/besselian.py: do not edit by hand.\n'
                    '// Every solar eclipse from 1901 to 2100: its date (of greatest eclipse, UT), t0 (UT), greatest\n'
                    '// eclipse in hours since t0, its saros series, PyEphem\'s ΔT in seconds, and its Besselian\n'
                    '// elements: x, y, d, mu, l1, l2 (four coefficients each, t in hours since t0), then tan f1, tan f2;\n'
                    '// sky, at t0: the Sun\'s right ascension, then the right ascension, declination and magnitude of\n'
                    '// Mercury, Venus, Mars, Jupiter and Saturn (degrees, apparent, of the date).\n'
                    'window.ECLIPSES = [\n' + ',\n'.join(lines) + '\n];\n'
                    '// The stars brighter than magnitude ' + str(STAR_MAG) + ' (PyEphem\'s catalogue, from Hipparcos): name,\n'
                    '// right ascension and declination (J2000, degrees), magnitude.\n'
                    'window.BRIGHT_STARS = ' + json.dumps(stars(), separators=(',', ':'), ensure_ascii=False) + ';\n',
                    encoding='utf-8')
    print(f'{len(found)} eclipses, largest fitting error {max(e["err"] for e in found):.1e} Earth radii; wrote {path}')


if __name__ == '__main__':
    main()
