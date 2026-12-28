# Solar Eclipses

Every solar eclipse from 1901 to 2100 on a globe: the Moon's shadow crossing the Earth, the path of totality or of the ring, and the eclipse seen from any place, with its times.

[![Screenshot: the eclipse of 8 April 2024 seen from Montreal, 40 minutes before totality there](screenshot.jpg)](https://fbastin.github.io/SolarEclipses/)

**[Live demo](https://fbastin.github.io/SolarEclipses/)** — or serve the folder yourself (see below).

- **The globe** (WebGL): the Moon's shadow at any moment, the darkness of each point computed from the part of the Sun hidden there; the limits of the path and its central line with the time every 10 minutes (UT), the limits of the partial eclipse, and lines of equal magnitude where the maximum can be seen. Drag to turn it, scroll or pinch to zoom, or watch it from the Sun
- **A place**: search 34,000 towns, click the globe, or use your location. The sky seen from there (through a solar filter, the corona at totality, the diamond ring, the horizon when the Sun is low), how much of the Sun is hidden from start to end, and the times of the contacts in local time and in UT, with the Sun's height, the magnitude, the duration of totality or of the ring and the distance from the central line. The *Wide view* button shows 120° of sky around the Sun, with the horizon: in totality, the planets and the brightest stars come out, where they are that day
- **The eclipse as a whole**: type, greatest eclipse (time, place, gamma, magnitude, duration, path width), when the penumbra and the umbra touch the Earth, the saros series and the previous and next eclipses in it
- **The catalogue**: the 452 eclipses of 1901–2100, by type, and those seen from the chosen place, with how much of the Sun is hidden there
- **The fundamental plane**: the Earth seen along the shadow axis, where the Besselian elements live: the axis's track with the hours, the penumbra and the umbra, and the place carried along by the Earth's turning
- In English and in French: `?lang=en` or `?lang=fr` in the URL, otherwise the FR/EN button's last choice, otherwise the browser's language. `?e=2024-04-08` opens an eclipse, `&p=` a town (its GeoNames id in base 36)

To run it yourself, open it through a web server, not straight from the disk (the browser then refuses the Earth's imagery to WebGL):

    python3 -m http.server   # then http://localhost:8000/

## How it is computed

For each eclipse, the positions of the Sun and the Moon given by [PyEphem](https://rhodesmill.org/pyephem/) become the [Besselian elements](https://eclipse.gsfc.nasa.gov/SEcat5/beselm.html): the Moon's shadow described in the plane through the Earth's centre perpendicular to the shadow axis, fitted with cubic polynomials over eight hours (`tools/besselian.py`, which finds the eclipses itself among the new moons of 1901–2100). Everything else comes from them, in `calc.js`, by the method of the *Explanatory Supplement to the Astronomical Almanac*: the shadow on the globe (also in the fragment shader of `app.js`), the limits of the path, the local circumstances anywhere. The Earth is the WGS 84 ellipsoid; heights above sea level are left out and the Moon's edge is a circle.

For the wide view, `tools/besselian.py` also stores, for each eclipse, the positions of the Sun and of the five planets seen with the naked eye at t0 (they move less than a quarter of a degree in three hours), and the 22 brightest stars of PyEphem's catalogue, which `app.js` carries from J2000 to the date by precession (J. Meeus, *Astronomical Algorithms*, 21.2–21.4).

The Moon's radius is 0.2725076 Earth radii for the penumbra and 0.272281 for the umbra and the antumbra, as at NASA. Times are in Universal Time with PyEphem's ΔT, which can only be guessed for the coming decades: towards 2100, times may be off by a minute or more, and the path shifted east or west by some tens of kilometres.

## Checking it

    node tools/check.js

compares every eclipse with NASA's catalogue (`tools/nasa-1901-2100.json`, read from the catalogue's pages by `tools/nasa_catalogue.py`): the same 452 eclipses, with the same type and saros series; at greatest eclipse, the time within 5 s (in Terrestrial Time, since NASA's ΔT is not PyEphem's), gamma within 0.0001, the magnitude within 0.0005, the duration within 0.7 s, the place within NASA's rounding to a degree, and the path width within 3 km where the Sun is above 30° (lower, the path crosses the ground obliquely and its width depends on how it is measured). Then, at 34 places (`tools/local-reference.json`), the contacts agree within 0.2 s, the magnitude within 0.001 and the duration of totality within 0.4 s with a calculation made straight from PyEphem's topocentric positions of the Sun and the Moon, without the Besselian elements.

Last, the curves drawn on the map: the central line runs to the very points where the Sun is on the horizon, the limits of the path and the outlines of the shadow to within 0.6° of it (about 60 km); the limits are right to a few metres, and the distance from a place to the central line to about 4 km; near the ends of the path, a total or annular eclipse is announced only where the Sun is up during that phase.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page and its style |
| `app.js` | The globe (WebGL), the overlay, the sky, the curve, the fundamental plane, the catalogue, the search |
| `calc.js` | The calculations, from the Besselian elements; also runs in Node |
| `data/eclipses.js` | The 452 eclipses, their Besselian elements and the planets at each one; the brightest stars (made by `tools/besselian.py`) |
| `data/places.js` | 34,000 towns with their time zones (made by `tools/places.py`), loaded when needed |
| `images/` | The Earth by day and by night, the corona |
| `tools/` | The generators, NASA's catalogue as JSON, the checks |

## Rebuilding the data

    python3 tools/besselian.py                  # data/eclipses.js, about 5 seconds
    python3 tools/nasa_catalogue.py             # tools/nasa-1901-2100.json, from NASA's pages
    python3 tools/places.py GEONAMES [PLACES]   # data/places.js

`GEONAMES` is a folder with `cities15000.txt` and `admin1CodesASCII.txt` from [GeoNames](https://download.geonames.org/export/dump/); `PLACES`, optional, is `data/places.json` of the [Earth](https://github.com/fbastin/Earth) project, for the towns' French names.

## Sources

| What | Source | Licence |
| --- | --- | --- |
| Positions of the Sun, the Moon and the planets, ΔT | [PyEphem](https://rhodesmill.org/pyephem/), B. Rhodes | used to compute; MIT |
| The brightest stars | PyEphem's catalogue of 115 bright stars, from the [Hipparcos](https://www.cosmos.esa.int/web/hipparcos) catalogue (ESA, 1997) | MIT (PyEphem) |
| The catalogue used for checking | F. Espenak and J. Meeus, [Five Millennium Catalog of Solar Eclipses](https://eclipse.gsfc.nasa.gov/SEcat5/SEcatalog.html), NASA GSFC | NASA, not copyrighted |
| Method | S. E. Urban and P. K. Seidelmann (eds.), *Explanatory Supplement to the Astronomical Almanac*, 3rd ed., 2013; J. Meeus, *Elements of Solar Eclipses 1951–2200*, 1989 | |
| Towns and time zones | [GeoNames](https://www.geonames.org/), towns of 15,000 people or more | CC BY 4.0 |
| `images/earth-day.jpg` | NASA [Blue Marble](https://science.nasa.gov/earth/earth-observatory/collections/blue-marble/), NASA Earth Observatory, through NASA's GIBS | NASA, not copyrighted; credit requested |
| `images/earth-night.jpg` | NASA [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/night-light-maps-open-up-new-applications-90008/): NASA Earth Observatory images by Joshua Stevens, using Suomi NPP VIIRS data from Miguel Román (NASA GSFC), through NASA's GIBS | NASA, not copyrighted; credit requested |
| `images/corona.jpg` | [NASA/Aubrey Gemignani](https://images.nasa.gov/details/NHQ201708210100), total eclipse of 21 August 2017, Madras, Oregon; cropped | NASA, not copyrighted; credit requested |

We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).

## Serving it on another site

Copy the files as they are. To add something that follows the language, such as a link back to your site in the top-left panel (`#header`), add a script after the page's own: `Site.lang` is the current language (`'en'` or `'fr'`) and `Site.onLang(fn)` calls `fn` with the new one on every switch.

    ./deploy.sh path/to/folder

copies the files the page needs (not `tools/`) into a folder of a site.

## License

[MIT](LICENSE)
