// Solar Eclipses 1901–2100: the page. calc.js computes, this file draws and answers the controls.
//
//   the globe      WebGL: each pixel of the Earth gets the part of the Sun hidden there, from the
//                  Besselian elements (the same formulas as calc.js, in the fragment shader)
//   the overlay    a 2D canvas over the globe: the limits of the path, the places, the shadow's edges
//   the side panel the eclipse seen from the chosen place: the sky, the curve, the times
//   the catalogue  the 452 eclipses, by type, and those seen from the chosen place
//   the plane      the fundamental plane, where the Besselian elements live
//
// Site.lang is the current language, Site.onLang(fn) calls fn('fr' | 'en') on every switch: for a
// page that serves this one and adds something that follows the language.
(function () {
  'use strict';

  const ECL = window.ECL, RAD = ECL.RAD, TAU = 2 * Math.PI, KF = ECL.KF;
  const LIST = ECL.prepare(window.ECLIPSES);
  const $ = s => document.querySelector(s);

  // ---- Language ----
  const T = {
    en: {
      title: 'Solar Eclipses', catTitle: 'Every eclipse, 1901–2100', catBtn: 'Catalogue', sideBtn: 'Place',
      placeTitle: 'Where you watch from', search: 'Find a city…', locate: 'My location', hint: 'Or click the globe.',
      skyTitle: 'The eclipse seen from there', eclTitle: 'The eclipse as a whole',
      fpTitle: 'The fundamental plane',
      fpText: 'The Earth seen along the Moon’s shadow axis: the axis at x, y and the radii l₁ and l₂ of the penumbra and the umbra, in Earth radii — the Besselian elements. The red dot is the place, carried along by the Earth’s turning.',
      legPath: 'limits of the path', legPen: 'limits of the partial eclipse', legMag: 'magnitude 0.2, 0.4, 0.6, 0.8', legRise: 'the eclipse begins or ends at sunrise or sunset',
      tPath: 'Path', tMag: 'Magnitudes', tGrid: 'Grid', tSun: 'Sun’s view', tFP: 'Fundamental plane',
      kind: { T: 'Total eclipse', A: 'Annular eclipse', H: 'Hybrid eclipse', P: 'Partial eclipse' },
      kindShort: { T: 'total', A: 'annular', H: 'hybrid', P: 'partial' },
      of: d => ` of ${d}`,
      filters: { all: 'All', T: 'Total', A: 'Annular', H: 'Hybrid', P: 'Partial' }, seenHere: 'Seen from here', future: 'From today',
      none: 'No eclipse matches.',
      here: { total: 'total here', annular: 'annular here', partial: 'here' },
      speeds: [['Real time', 1], ['×10', 10], ['1 min/s', 60], ['5 min/s', 300], ['20 min/s', 1200]],
      slow: 'slowed down: totality', slowRing: 'slowed down: the ring',
      play: 'Play', pause: 'Pause', goGE: 'Greatest eclipse',
      ut: 'UT', local: 'local time', utOnly: 'times in UT: no time zone out here',
      th: ['', 'Local time', 'UT', 'Sun'], thUT: ['', 'UT', '', 'Sun'],
      c: { c1: 'Start', c2: 'Totality begins', c2a: 'Ring begins', max: 'Maximum', c3: 'Totality ends', c3a: 'Ring ends', c4: 'End',
           rise: 'Sunrise', set: 'Sunset' },
      jump: { c1: 'C1', c2: 'C2', max: 'Max', c3: 'C3', c4: 'C4' },
      lf: { here: 'Here', mag: 'Magnitude', hid: 'Sun hidden', tot: 'Totality', ring: 'Ring', line: 'From the central line' },
      hereKind: { total: 'total eclipse', annular: 'annular eclipse', partial: 'partial eclipse' },
      north: 'north', south: 'south', inPath: 'inside the path', outPath: 'outside the path',
      noEcl: 'No eclipse here: the Moon’s penumbra does not reach this place.',
      night: 'Here the eclipse happens at night: the Sun stays below the horizon.',
      rises: 'The Sun rises eclipsed.', sets: 'The Sun sets eclipsed.', risesSets: 'The Sun rises and sets during the eclipse.',
      ef: { type: 'Type', ge: 'Greatest eclipse', at: 'Where', gamma: 'Gamma', mag: 'Magnitude', dur: 'Duration there',
            width: 'Path width', pen: 'Penumbra on Earth', umb: 'Umbra on Earth', ant: 'Antumbra on Earth', saros: 'Saros series', dt: 'ΔT' },
      central: 'central', nonCentral: 'non-central',
      prevSaros: n => `Previous eclipse of saros ${n}`, nextSaros: n => `Next eclipse of saros ${n}`,
      sky: { lens: 'Through a solar filter', naked: 'Totality: no filter, the corona', ring: 'The diamond ring',
             below: 'The Sun is below the horizon', none: 'No eclipse at this moment',
             wide: 'Wide view', close: 'Close-up', wideTotal: 'Totality: the planets and the brightest stars' },
      planets: ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'],
      curveNone: 'No eclipse here', ge: 'Greatest eclipse point', me: 'My location', point: 'Chosen point',
      near: (n, d) => `${d} km from ${n}`, at: 'at', noGL: 'This page needs WebGL 2, which this browser does not offer (or has turned off).',
      locFail: 'Your location is not available.', km: 'km', s: 's', min: 'min', h: 'h',
      fpNums: ['x', 'y', 'd', 'μ', 'l₁', 'l₂'],
      notes: `
<h2>What the globe shows</h2>
<p>The Moon’s shadow on the Earth at the time of the slider. The darker the ground, the more of the Sun is hidden there; the umbra, where the eclipse is total, is the black spot, and the antumbra of an annular eclipse the dark one with a lighter centre. The orange lines bound the path of totality or of the ring, the dotted ones the region where the eclipse is partial. The blue lines join the places where the largest part of the Sun’s diameter covered that can be seen, the magnitude, is 0.2, 0.4, 0.6 and 0.8; they end where the eclipse is under way at sunrise or at sunset.</p>
<p>The panel on the right shows the eclipse seen from the place: the Sun through a solar filter, the corona in totality. Its “Wide view” button widens it to 120° of sky around the Sun, with the horizon: in totality, the planets and the brightest stars come out, where they are that day.</p>
<p>Drag to turn the globe, scroll or pinch to zoom, click to watch from a place. The keyboard: Space plays or pauses, the arrows move by a minute (by ten seconds with Shift).</p>
<h2>The calculation</h2>
<p>For each eclipse, the positions of the Sun and the Moon given by <a href="https://rhodesmill.org/pyephem/">PyEphem</a> become the <a href="https://eclipse.gsfc.nasa.gov/SEcat5/beselm.html">Besselian elements</a>: the Moon’s shadow described in the plane through the Earth’s centre perpendicular to the shadow axis, fitted with cubic polynomials over eight hours. Everything on the page comes from them: the shadow on the globe, the limits, the times at any place (contacts, maximum, duration), by the method of the <i>Explanatory Supplement to the Astronomical Almanac</i>. The Earth is the WGS 84 ellipsoid; heights above sea level are left out, and the edge of the Moon is a circle: its mountains and valleys move the contacts near the edge of the path by a second or two.</p>
<p>The Moon’s radius is 0.2725076 Earth radii for the partial phases and 0.272281 for the umbra and the antumbra, as at NASA. Times are in Universal Time (UT). They depend on ΔT, the slow drift of the Earth’s rotation, which can only be guessed for the coming decades: towards 2100 the times may be off by a minute or more, and the path shifted east or west by some tens of kilometres. Local times use the time zone of the nearest town in the place list, with the summer time rules the browser knows; at sea, UT only.</p>
<h2>Accuracy</h2>
<p>The 452 eclipses of NASA’s catalogue are all here, with the same type and saros series. At greatest eclipse the times agree within 5 seconds, the magnitude within 0.0005 and the duration of totality or of the ring within a second. At 34 places, the contacts agree within 0.2 s with a calculation made straight from the positions of the Sun and the Moon.</p>
<h2>Sources</h2>
<ul>
<li>Positions: <a href="https://rhodesmill.org/pyephem/">PyEphem</a> (B. Rhodes), and its ΔT; the planets too.</li>
<li>Stars: the 22 brightest of PyEphem’s catalogue, from the <a href="https://www.cosmos.esa.int/web/hipparcos">Hipparcos</a> catalogue (ESA, 1997).</li>
<li>For checking: F. Espenak and J. Meeus, <a href="https://eclipse.gsfc.nasa.gov/SEcat5/SEcatalog.html">Five Millennium Catalog of Solar Eclipses</a>, NASA.</li>
<li>Method: S. E. Urban and P. K. Seidelmann (eds.), <i>Explanatory Supplement to the Astronomical Almanac</i>, 3rd ed., 2013; J. Meeus, <i>Elements of Solar Eclipses 1951–2200</i>, 1989.</li>
<li>Places and time zones: <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0), towns of 15,000 people or more.</li>
<li>The Earth: <a href="https://science.nasa.gov/earth/earth-observatory/collections/blue-marble/">Blue Marble</a> and <a href="https://science.nasa.gov/earth/earth-observatory/night-light-maps-open-up-new-applications-90008/">Black Marble 2016</a>, NASA Earth Observatory, through NASA’s GIBS.</li>
<li>The corona: <a href="https://images.nasa.gov/details/NHQ201708210100">NASA/Aubrey Gemignani</a>, 21 August 2017.</li>
</ul>`,
    },
    fr: {
      title: 'Éclipses de Soleil', catTitle: 'Toutes les éclipses, 1901–2100', catBtn: 'Catalogue', sideBtn: 'Lieu',
      placeTitle: 'Lieu d’observation', search: 'Chercher une ville…', locate: 'Ma position', hint: 'Ou cliquez sur le globe.',
      skyTitle: 'L’éclipse vue de là', eclTitle: 'L’éclipse dans son ensemble',
      fpTitle: 'Le plan fondamental',
      fpText: 'La Terre vue le long de l’axe de l’ombre de la Lune : l’axe en x, y et les rayons l₁ et l₂ de la pénombre et de l’ombre, en rayons terrestres, les éléments de Bessel. Le point rouge est le lieu, que la rotation de la Terre emporte.',
      legPath: 'limites de la bande', legPen: 'limites de l’éclipse partielle', legMag: 'grandeur 0,2, 0,4, 0,6, 0,8', legRise: 'l’éclipse commence ou finit au lever ou au coucher du Soleil',
      tPath: 'Bande', tMag: 'Grandeurs', tGrid: 'Grille', tSun: 'Vue du Soleil', tFP: 'Plan fondamental',
      kind: { T: 'Éclipse totale', A: 'Éclipse annulaire', H: 'Éclipse hybride', P: 'Éclipse partielle' },
      kindShort: { T: 'totale', A: 'annulaire', H: 'hybride', P: 'partielle' },
      of: d => ` du ${d}`,
      filters: { all: 'Toutes', T: 'Totales', A: 'Annulaires', H: 'Hybrides', P: 'Partielles' }, seenHere: 'Visibles d’ici', future: 'À venir',
      none: 'Aucune éclipse ne correspond.',
      here: { total: 'totale ici', annular: 'annulaire ici', partial: 'ici' },
      speeds: [['Temps réel', 1], ['× 10', 10], ['1 min/s', 60], ['5 min/s', 300], ['20 min/s', 1200]],
      slow: 'ralenti : la totalité', slowRing: 'ralenti : l’anneau',
      play: 'Lancer', pause: 'Pause', goGE: 'Maximum global',
      ut: 'TU', local: 'heure locale', utOnly: 'heures en TU : pas de fuseau horaire ici',
      th: ['', 'Heure locale', 'TU', 'Soleil'], thUT: ['', 'TU', '', 'Soleil'],
      c: { c1: 'Début', c2: 'Début de la totalité', c2a: 'Début de l’anneau', max: 'Maximum', c3: 'Fin de la totalité', c3a: 'Fin de l’anneau',
           c4: 'Fin', rise: 'Lever du Soleil', set: 'Coucher du Soleil' },
      jump: { c1: 'C1', c2: 'C2', max: 'Max', c3: 'C3', c4: 'C4' },
      lf: { here: 'Ici', mag: 'Grandeur', hid: 'Soleil caché', tot: 'Totalité', ring: 'Anneau', line: 'Écart à la ligne centrale' },
      hereKind: { total: 'éclipse totale', annular: 'éclipse annulaire', partial: 'éclipse partielle' },
      north: 'au nord', south: 'au sud', inPath: 'dans la bande', outPath: 'hors de la bande',
      noEcl: 'Pas d’éclipse ici : la pénombre de la Lune n’atteint pas ce lieu.',
      night: 'Ici, l’éclipse a lieu la nuit : le Soleil reste sous l’horizon.',
      rises: 'Le Soleil se lève éclipsé.', sets: 'Le Soleil se couche éclipsé.', risesSets: 'Le Soleil se lève et se couche pendant l’éclipse.',
      ef: { type: 'Type', ge: 'Maximum', at: 'Lieu', gamma: 'Gamma', mag: 'Grandeur', dur: 'Durée à cet endroit',
            width: 'Largeur de la bande', pen: 'Pénombre sur la Terre', umb: 'Ombre sur la Terre', ant: 'Anti-ombre sur la Terre', saros: 'Série de saros', dt: 'ΔT' },
      central: 'centrale', nonCentral: 'non centrale',
      prevSaros: n => `Éclipse précédente du saros ${n}`, nextSaros: n => `Éclipse suivante du saros ${n}`,
      sky: { lens: 'À travers un filtre solaire', naked: 'Totalité : sans filtre, la couronne', ring: 'L’anneau de diamant',
             below: 'Le Soleil est sous l’horizon', none: 'Pas d’éclipse en ce moment',
             wide: 'Vue large', close: 'Gros plan', wideTotal: 'Totalité : les planètes et les étoiles brillantes' },
      planets: ['Mercure', 'Vénus', 'Mars', 'Jupiter', 'Saturne'],
      stars: { 'Rigil Kentaurus': 'Alpha du Centaure', Vega: 'Véga', Betelgeuse: 'Bételgeuse', Altair: 'Altaïr',
               Aldebaran: 'Aldébaran', Antares: 'Antarès', Regulus: 'Régulus', Spica: 'L’Épi' },
      curveNone: 'Pas d’éclipse ici', ge: 'Point de l’éclipse maximale', me: 'Ma position', point: 'Point choisi',
      near: (n, d) => `à ${d} km de ${n}`, at: 'à', noGL: 'Cette page a besoin de WebGL 2, que ce navigateur n’offre pas (ou a désactivé).',
      locFail: 'Votre position n’est pas disponible.', km: 'km', s: 's', min: 'min', h: 'h',
      fpNums: ['x', 'y', 'd', 'μ', 'l₁', 'l₂'],
      notes: `
<h2>Ce que montre le globe</h2>
<p>L’ombre de la Lune sur la Terre à l’heure du curseur. Plus le sol est sombre, plus le Soleil y est caché ; l’ombre, où l’éclipse est totale, est la tache noire, et l’anti-ombre d’une éclipse annulaire la tache sombre au centre plus clair. Les lignes orange bordent la bande de totalité ou de l’anneau, les pointillés la région où l’éclipse est partielle. Les lignes bleues joignent les lieux où la plus grande part du diamètre du Soleil cachée qu’on peut voir, la grandeur, vaut 0,2, 0,4, 0,6 et 0,8 ; elles s’arrêtent là où l’éclipse est en cours au lever ou au coucher du Soleil.</p>
<p>Le panneau de droite montre l’éclipse vue du lieu : le Soleil à travers un filtre solaire, la couronne pendant la totalité. Son bouton « Vue large » l’élargit à 120° de ciel autour du Soleil, avec l’horizon : pendant la totalité, les planètes et les étoiles les plus brillantes apparaissent, là où elles sont ce jour-là.</p>
<p>Faites glisser pour tourner le globe, utilisez la molette ou pincez pour zoomer, cliquez pour regarder depuis un lieu. Au clavier : Espace lance ou arrête, les flèches avancent ou reculent d’une minute (de dix secondes avec Maj).</p>
<h2>Le calcul</h2>
<p>Pour chaque éclipse, les positions du Soleil et de la Lune données par <a href="https://rhodesmill.org/pyephem/">PyEphem</a> deviennent les <a href="https://eclipse.gsfc.nasa.gov/SEcat5/beselm.html">éléments de Bessel</a> : l’ombre de la Lune décrite dans le plan qui passe par le centre de la Terre, perpendiculaire à l’axe de l’ombre, ajustée par des polynômes de degré 3 sur huit heures. Tout le reste en découle : l’ombre sur le globe, les limites, les heures en tout lieu (contacts, maximum, durée), selon la méthode de l’<i>Explanatory Supplement to the Astronomical Almanac</i>. La Terre est l’ellipsoïde WGS 84 ; l’altitude est négligée, et le bord de la Lune est un cercle : ses montagnes et ses vallées décalent d’une seconde ou deux les contacts près du bord de la bande.</p>
<p>Le rayon de la Lune vaut 0,2725076 rayon terrestre pour les phases partielles et 0,272281 pour l’ombre et l’anti-ombre, comme à la NASA. Les heures sont en temps universel (TU). Elles dépendent de ΔT, la lente dérive de la rotation de la Terre, qu’on ne peut qu’estimer pour les décennies à venir : vers 2100, les heures peuvent être fausses d’une minute ou plus, et la bande décalée de quelques dizaines de kilomètres vers l’est ou l’ouest. L’heure locale est celle du fuseau de la ville la plus proche de la liste des lieux, avec les règles d’heure d’été que le navigateur connaît ; en mer, le TU seulement.</p>
<h2>La précision</h2>
<p>Les 452 éclipses du catalogue de la NASA sont toutes là, avec le même type et la même série de saros. Au maximum, les heures concordent à 5 secondes près, la grandeur à 0,0005 près et la durée de la totalité ou de l’anneau à une seconde près. En 34 lieux, les contacts concordent à 0,2 s près avec un calcul fait directement à partir des positions du Soleil et de la Lune.</p>
<h2>Sources</h2>
<ul>
<li>Positions : <a href="https://rhodesmill.org/pyephem/">PyEphem</a> (B. Rhodes), et son ΔT ; celles des planètes aussi.</li>
<li>Étoiles : les 22 plus brillantes du catalogue de PyEphem, tirées du catalogue <a href="https://www.cosmos.esa.int/web/hipparcos">Hipparcos</a> (ESA, 1997).</li>
<li>Vérification : F. Espenak et J. Meeus, <a href="https://eclipse.gsfc.nasa.gov/SEcat5/SEcatalog.html">Five Millennium Catalog of Solar Eclipses</a>, NASA.</li>
<li>Méthode : S. E. Urban et P. K. Seidelmann (dir.), <i>Explanatory Supplement to the Astronomical Almanac</i>, 3<sup>e</sup> éd., 2013 ; J. Meeus, <i>Elements of Solar Eclipses 1951–2200</i>, 1989.</li>
<li>Lieux et fuseaux horaires : <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0), les villes de 15 000 habitants ou plus.</li>
<li>La Terre : <a href="https://science.nasa.gov/earth/earth-observatory/collections/blue-marble/">Blue Marble</a> et <a href="https://science.nasa.gov/earth/earth-observatory/night-light-maps-open-up-new-applications-90008/">Black Marble 2016</a>, NASA Earth Observatory, par le service GIBS de la NASA.</li>
<li>La couronne : <a href="https://images.nasa.gov/details/NHQ201708210100">NASA/Aubrey Gemignani</a>, 21 août 2017.</li>
</ul>`,
    },
  };

  const params = new URLSearchParams(location.search);
  let lang = (() => {
    const q = params.get('lang');
    if (q === 'fr' || q === 'en') return q;
    try { const s = localStorage.getItem('solareclipses-lang'); if (s === 'fr' || s === 'en') return s; } catch (e) { /* storage blocked */ }
    return (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  })();
  const L = () => T[lang];
  const langListeners = [];
  const Site = window.Site = { lang, onLang: fn => { langListeners.push(fn); } };

  // ---- Numbers, dates and times ----
  const num = (x, d) => { const s = x.toFixed(d); return lang === 'fr' ? s.replace('.', ',').replace('-', '−') : s.replace('-', '−'); };
  const fmts = {};
  function fmt(kind, tz) {
    const key = `${lang}|${kind}|${tz}`;
    if (!fmts[key]) {
      const o = { timeZone: tz || 'UTC' };
      if (kind === 'hms') Object.assign(o, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
      if (kind === 'hm') Object.assign(o, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      if (kind === 'date') Object.assign(o, { day: 'numeric', month: 'long', year: 'numeric' });
      if (kind === 'short') Object.assign(o, { day: 'numeric', month: 'short' });
      if (kind === 'off') Object.assign(o, { timeZoneName: 'shortOffset', hour: '2-digit' });
      try { fmts[key] = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-GB', o); }
      catch (e) { o.timeZone = 'UTC'; delete o.timeZoneName; fmts[key] = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-GB', o); }
    }
    return fmts[key];
  }
  const ms = (Ec, h) => Ec.t0 + h * 3600e3;
  function clock(Ec, h, tz, sec) {
    const parts = fmt(sec === false ? 'hm' : 'hms', tz).formatToParts(ms(Ec, h)), v = k => (parts.find(x => x.type === k) || {}).value;
    return [v('hour'), v('minute'), sec === false ? null : v('second')].filter(Boolean).join(':');
  }
  const dateOf = Ec => fmt('date', 'UTC').format(ms(Ec, Ec.tm)).replace(/^1 /, lang === 'fr' ? '1er ' : '1 ');
  const shortDate = Ec => fmt('short', 'UTC').format(ms(Ec, Ec.tm)).replace(/\.$/, '');
  function offset(Ec, h, tz) {
    try {
      const p = fmt('off', tz).formatToParts(ms(Ec, h)).find(x => x.type === 'timeZoneName');
      return p ? p.value.replace('GMT', 'UTC').replace('-', '−') : '';
    } catch (e) { return ''; }
  }
  function duration(sec) {
    const s = Math.round(sec), m = Math.floor(s / 60), r = s % 60;
    return m ? `${m} ${L().min} ${String(r).padStart(2, '0')} ${L().s}` : `${r} ${L().s}`;
  }
  const deg = (x, d) => `${num(x, d === undefined ? 0 : d)}°`;
  const latlon = (lat, lon) => `${num(Math.abs(lat), 2)}° ${lat >= 0 ? 'N' : 'S'}, ${num(Math.abs(lon), 2)}° ${lon >= 0 ? 'E' : (lang === 'fr' ? 'O' : 'W')}`;
  const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---- State ----
  let E = null, S = null, lines = null;   // the eclipse, its summary, the lines of its map
  let t = 0;                               // hours since E.t0
  let place = null, P = null, circ = null, samples = null;
  let playing = false, speed = 300, slowNow = '';
  const view = { lat: 20, lon: 0, zoom: 1 };
  const show = { path: true, mag: true, grid: false, sun: false, fp: false };
  let filter = 'all', seenOnly = false, futureOnly = false, seen = null;
  let dirty = true, panelsDirty = true;

  // ---- WebGL: the globe ----
  const globe = $('#globe'), overlay = $('#overlay'), octx = overlay.getContext('2d');
  const gl = globe.getContext('webgl2', { antialias: false, alpha: false });
  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uC; uniform float uR; uniform mat3 uRot;
uniform vec4 uB1; uniform vec4 uB2; uniform vec2 uMu; uniform vec4 uShow;
uniform sampler2D uDay, uNight, uMag, uPath;
out vec4 o;
const float PI = 3.14159265358979, KF = ${KF.toFixed(9)}, DK = ${(0.2725076 - 0.272281).toFixed(7)};
float hiddenPart(float s, float k) {
  if (s >= 1.0 + k) return 0.0;
  if (s <= abs(1.0 - k)) return k < 1.0 ? k * k : 1.0;
  float a = acos(clamp((s * s + 1.0 - k * k) / (2.0 * s), -1.0, 1.0));
  float b = acos(clamp((s * s + k * k - 1.0) / (2.0 * s * k), -1.0, 1.0));
  float area = a + k * k * b - 0.5 * sqrt(max(0.0, (-s + 1.0 + k) * (s + 1.0 - k) * (s - 1.0 + k) * (s + 1.0 + k)));
  return clamp(area / PI, 0.0, 1.0);
}
float gridLine(float v, float step) {
  float w = fwidth(v) / step;
  if (w > 0.4) return 0.0;
  float d = abs(fract(v / step + 0.5) - 0.5) / max(w, 1e-5);
  return 1.0 - smoothstep(0.5, 1.5, d);
}
void main() {
  vec2 p = (gl_FragCoord.xy - uC) / uR;
  float q = dot(p, p);
  if (q > 1.0) {
    float h = (sqrt(q) - 1.0) * uR;
    float a = exp(-h / (0.035 * uR + 2.0));
    o = vec4(mix(vec3(0.016, 0.024, 0.047), vec3(0.35, 0.55, 0.95), a * 0.55), 1.0);
    return;
  }
  vec3 v = vec3(p, sqrt(1.0 - q));
  vec3 e = normalize(uRot * v);
  float psi = asin(clamp(e.z, -1.0, 1.0)), lon = atan(e.y, e.x);
  float cp = cos(psi), sp = sin(psi);
  vec3 P = e / sqrt(cp * cp + sp * sp * KF);
  float lat = atan(sp * KF, cp);
  float u1 = lon / (2.0 * PI) + 0.5, u2 = fract(u1 + 0.5), tv = 0.5 - lat / PI;
  vec2 dx = vec2(dFdx(u1), dFdx(tv)), dy = vec2(dFdy(u1), dFdy(tv));
  if (abs(dFdx(u2)) < abs(dx.x)) dx.x = dFdx(u2);
  if (abs(dFdy(u2)) < abs(dy.x)) dy.x = dFdy(u2);
  vec2 uv = vec2(u1, tv);
  vec3 day = pow(textureGrad(uDay, uv, dx, dy).rgb, vec3(0.8)) * 1.12;
  vec3 night = textureGrad(uNight, uv, dx, dy).rgb;
  // the fundamental plane: xi east, eta north, zeta towards the Sun
  float xi = P.x * uMu.x + P.y * uMu.y, C = P.x * uMu.y - P.y * uMu.x;
  float eta = P.z * uB2.w - C * uB2.z, zeta = P.z * uB2.z + C * uB2.w;
  float sunH = zeta / length(P);
  float dayF = smoothstep(-0.105, 0.03, sunH);
  float light = 1.0, umbra = 0.0;
  float L1 = uB1.z - zeta * uB2.x, L2 = uB1.w - zeta * uB2.y, m = length(vec2(uB1.x - xi, uB1.y - eta));
  if (m < L1) {
    float L2t = L2 + DK;
    if (L2t < 0.0 && m < -L2t) { light = 0.0; umbra = 1.0; }
    else light = 1.0 - hiddenPart(m / ((L1 + L2) * 0.5), (L1 - L2) / (L1 + L2));
  }
  float shade = mix(0.035, 1.0, pow(light, 0.55));
  vec3 col = day * dayF * shade * (0.62 + 0.38 * sqrt(v.z)) + night * (1.0 - dayF) * 0.95 + vec3(0.02, 0.03, 0.07) * (1.0 - dayF);
  col = mix(col, vec3(0.012, 0.012, 0.03), umbra * dayF * 0.9);
  col += vec3(0.35, 0.5, 0.9) * pow(1.0 - v.z, 3.0) * 0.35 * dayF;
  if (uShow.x > 0.5) {
    float a = texture(uPath, uv).r;
    col = mix(col, vec3(1.0, 0.62, 0.25), a * 0.28);
  }
  if (uShow.y > 0.5) {
    // the magnitude at maximum: lines at 0.2, 0.4, 0.6 and 0.8 where that maximum can be seen; a
    // line where it comes at sunrise or sunset, and one where the eclipse begins or ends then
    vec4 mg = texture(uMag, uv);
    float g = mg.r;
    if (g > 0.1 && g < 0.9) {
      float lv = g * 5.0, w = fwidth(lv);
      float d = abs(fract(lv + 0.5) - 0.5) / max(w, 1e-4);
      float line = (1.0 - smoothstep(0.45, 1.25, d)) * (w < 0.8 ? 1.0 : 0.0) * smoothstep(0.35, 0.65, mg.g);
      col = mix(col, vec3(0.63, 0.8, 1.0), line * 0.55);
    }
    if (g > 0.0) {
      for (int c = 1; c <= 2; c++) {
        float f = c == 1 ? mg.g : mg.b, w = fwidth(f);
        float d = abs(f - 0.5) / max(w, 1e-4);
        float line = (1.0 - smoothstep(0.5, 1.4, d)) * (w > 0.0 ? 1.0 : 0.0);
        col = mix(col, c == 1 ? vec3(0.63, 0.8, 1.0) : vec3(1.0, 0.93, 0.67), line * (c == 1 ? 0.45 : 0.6));
      }
    }
  }
  if (uShow.z > 0.5) {
    float lonD = lon * 180.0 / PI, latD = lat * 180.0 / PI;
    float w = fwidth(lonD) > 100.0 ? fwidth(latD) : fwidth(lonD);
    float gl = max(gridLine(latD, 15.0), (w / 15.0 < 0.4 ? 1.0 - smoothstep(0.5, 1.5, abs(fract(lonD / 15.0 + 0.5) - 0.5) / max(w / 15.0, 1e-5)) : 0.0) * step(abs(latD), 80.0));
    col = mix(col, vec3(0.8, 0.85, 1.0), gl * 0.22);
  }
  o = vec4(col, 1.0);
}`;
  let prog = null, U = {}, tex = {};
  function initGL() {
    if (!gl) return false;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uC', 'uR', 'uRot', 'uB1', 'uB2', 'uMu', 'uShow', 'uDay', 'uNight', 'uMag', 'uPath']) U[n] = gl.getUniformLocation(prog, n);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const make = (unit, wrapS) => {
      const tx = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS || gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tx;
    };
    tex.day = make(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([22, 40, 78, 255]));
    tex.night = make(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([2, 3, 8, 255]));
    tex.mag = make(2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([-1, 0, 0, 0]));
    tex.path = make(3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
    gl.uniform1i(U.uDay, 0); gl.uniform1i(U.uNight, 1); gl.uniform1i(U.uMag, 2); gl.uniform1i(U.uPath, 3);
    const load = (src, unit, tx) => {
      const img = new Image();
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        const af = gl.getExtension('EXT_texture_filter_anisotropic');
        if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        dirty = true;
      };
      img.src = src;
    };
    load('images/earth-day.jpg', 0, tex.day);
    load('images/earth-night.jpg', 1, tex.night);
    return true;
  }

  // The magnitude map: computed a few rows at a time, so that the page stays responsive.
  const MW = 540, MH = 270;
  let magJob = 0;
  function startMagnitudes() {
    const job = ++magJob, Ec = E, data = new Float32Array(4 * MW * MH);
    let r = 0;
    const step = () => {
      if (job !== magJob) return;
      const r1 = Math.min(MH, r + 30);
      ECL.magnitudeMap(Ec, MW, MH, r, r1, data);
      r = r1;
      if (r >= MH) {
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.mag);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, MW, MH, 0, gl.RGBA, gl.FLOAT, data);
        dirty = true;
      } else setTimeout(step, 0);
    };
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.mag);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([-1, 0, 0, 0]));
    setTimeout(step, 30);
  }

  // The path of totality or of the ring: the umbra drawn every 20 seconds on a map of the Earth.
  function buildPath() {
    const W = 2048, H = 1024, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    const sp = ECL.span(E).umb;
    if (sp) {
      const [a, z] = sp, n = Math.max(2, Math.ceil((z - a) * 180));
      for (let i = 0; i <= n; i++) {
        const pts = ECL.edge(E, a + (z - a) * i / n, 48, false).filter(Boolean);
        if (pts.length < 3) continue;
        const xy = [];
        let prev = pts[0].lon, acc = 0;
        for (const p of pts) {
          let dl = p.lon - prev; dl -= 360 * Math.round(dl / 360); acc += dl; prev = p.lon;
          xy.push([(pts[0].lon + acc + 180) / 360 * W, (90 - p.lat) / 180 * H]);
        }
        let close = pts[0].lon - prev; close -= 360 * Math.round(close / 360);
        const turn = acc + close;                     // ±360: the umbra goes around a pole
        if (Math.abs(turn) > 180) {
          const poleY = pts[0].lat > 0 ? 0 : H, x1 = xy[0][0] + turn / 360 * W;
          xy.push([x1, xy[0][1]], [x1, poleY], [xy[0][0], poleY]);
        }
        for (const off of [-2 * W, -W, 0, W]) {
          g.beginPath();
          xy.forEach(([X, Y], j) => j ? g.lineTo(X + off, Y) : g.moveTo(X + off, Y));
          g.closePath(); g.fill();
        }
      }
    }
    const d = g.getImageData(0, 0, W, H).data, a8 = new Uint8Array(W * H);
    for (let i = 0; i < a8.length; i++) a8[i] = d[4 * i + 3];
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.path);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, a8);
  }

  // ---- The view ----
  // The screen's x (right), y (up) and z (towards us), as directions from the Earth's centre.
  function basis() {
    const f = view.lat * RAD, l = view.lon * RAD, cf = Math.cos(f), sf = Math.sin(f), cl = Math.cos(l), sl = Math.sin(l);
    return { e: [-sl, cl, 0], n: [-sf * cl, -sf * sl, cf], c: [cf * cl, cf * sl, sf] };
  }
  // The room the panels leave for the globe: measured when the window or the panels change.
  let geo = { W: 1, H: 1, R: 1, dpr: 1, B: basis() }, room = null;
  function measure() {
    const W = innerWidth, H = innerHeight, narrow = W <= 760;
    const side = $('#side'), ctl = $('#controls').getBoundingClientRect(), head = $('#header').getBoundingClientRect();
    const sideOn = getComputedStyle(side).display !== 'none';
    const right = !narrow && sideOn ? side.getBoundingClientRect().left - 8 : W;
    const top = narrow ? head.bottom + 4 : 8, bottom = (narrow && sideOn ? side.getBoundingClientRect().top : ctl.top) - 6;
    room = { left: 8, right, top, bottom };
  }
  function sizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    for (const c of [globe, overlay]) {
      const w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    if (!room) measure();
    const cx = (room.left + room.right) / 2, cy = (room.top + room.bottom) / 2;
    const R = Math.max(40, Math.min(room.right - room.left, room.bottom - room.top) * 0.46) * view.zoom;
    geo = { W, H, R, cx, cy, dpr, B: basis() };
  }
  // Where a place is on the screen (CSS pixels), and whether it faces us.
  function project(lat, lon) {
    const psi = Math.atan(Math.tan(lat * RAD) / KF), l = lon * RAD;
    const v = [Math.cos(psi) * Math.cos(l), Math.cos(psi) * Math.sin(l), Math.sin(psi)], B = geo.B;
    const x = v[0] * B.e[0] + v[1] * B.e[1] + v[2] * B.e[2], y = v[0] * B.n[0] + v[1] * B.n[1] + v[2] * B.n[2];
    const z = v[0] * B.c[0] + v[1] * B.c[1] + v[2] * B.c[2];
    return { x: geo.cx + x * geo.R, y: geo.cy - y * geo.R, vis: z > 0 };
  }
  function unproject(sx, sy) {
    const px = (sx - geo.cx) / geo.R, py = (geo.cy - sy) / geo.R, q = px * px + py * py;
    if (q >= 1) return null;
    const z = Math.sqrt(1 - q), B = geo.B, v = [0, 1, 2].map(i => px * B.e[i] + py * B.n[i] + z * B.c[i]);
    const psi = Math.asin(Math.max(-1, Math.min(1, v[2])));
    return { lat: Math.atan(Math.tan(psi) * KF) / RAD, lon: Math.atan2(v[1], v[0]) / RAD };
  }
  function centreOn(lat, lon) { view.lat = Math.max(-80, Math.min(80, Math.atan(Math.tan(lat * RAD) / KF) / RAD)); view.lon = lon; }

  function renderGlobe(b) {
    if (show.sun) { view.lat = b.d / RAD; view.lon = -b.mu / RAD; view.lon -= 360 * Math.round(view.lon / 360); }
    sizeCanvases();
    const { dpr, B } = geo;
    gl.viewport(0, 0, globe.width, globe.height);
    gl.uniform2f(U.uC, geo.cx * dpr, (geo.H - geo.cy) * dpr);
    gl.uniform1f(U.uR, geo.R * dpr);
    gl.uniformMatrix3fv(U.uRot, false, new Float32Array([...B.e, ...B.n, ...B.c]));
    gl.uniform4f(U.uB1, b.x, b.y, b.l1, b.l2);
    gl.uniform4f(U.uB2, b.tf1, b.tf2, Math.sin(b.d), Math.cos(b.d));
    gl.uniform2f(U.uMu, Math.sin(b.mu), Math.cos(b.mu));
    gl.uniform4f(U.uShow, show.path ? 1 : 0, show.mag ? 1 : 0, show.grid ? 1 : 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---- The overlay: lines, places, the edges of the shadow ----
  function stroke(pts, close) {
    const ctx = octx;
    ctx.beginPath();
    let pen = false, last = null;
    const list = close && pts.length ? pts.concat(pts.slice(0, 1)) : pts;
    for (const p of list) {
      const s = p && project(p.lat, p.lon);
      if (!s || !s.vis || (last && Math.hypot(s.x - last.x, s.y - last.y) > geo.R * 0.5)) { pen = false; last = null; if (!s || !s.vis) continue; }
      if (pen) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
      pen = true; last = s;
    }
    ctx.stroke();
  }
  function label(text, x, y, color, right) {
    const ctx = octx;
    ctx.font = '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    const w = ctx.measureText(text).width, tx = right === false || x + 12 + w > geo.W - 8 ? x - 12 - w : x + 12;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0, 0, 0, .75)'; ctx.lineJoin = 'round';
    ctx.strokeText(text, tx, y + 4.5);
    ctx.fillStyle = color || '#fff'; ctx.fillText(text, tx, y + 4.5);
  }
  function drawOverlay() {
    const ctx = octx, dpr = geo.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, geo.W, geo.H);
    if (show.path && lines) {
      ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255, 236, 170, .8)'; ctx.setLineDash([2, 4]);
      stroke(lines.penN); stroke(lines.penS);
      ctx.setLineDash([]);
      ctx.lineWidth = 1.8; ctx.strokeStyle = '#ffb15e';
      stroke(lines.north); stroke(lines.south);
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255, 177, 94, .8)'; ctx.setLineDash([6, 4]);
      stroke(lines.central);
      ctx.setLineDash([]);
      // the time along the central line, every 10 minutes (UT), and a label every 30
      ctx.fillStyle = '#ffb15e';
      const here = place && place.kind !== 'ge' ? project(place.lat, place.lon) : null;
      let lastLab = here && here.vis ? { x: here.x + 30, y: here.y } : null;
      const umb = ECL.span(E).umb;
      if (umb) for (let m = Math.ceil(ms(E, umb[0]) / 600e3) * 10; m * 60e3 <= ms(E, umb[1]); m += 10) {
        const h = (m * 60e3 - E.t0) / 3600e3, c = ECL.centre(E, h), s = c && project(c.lat, c.lon);
        if (!s || !s.vis) continue;
        ctx.beginPath(); ctx.arc(s.x, s.y, 2.4, 0, TAU); ctx.fill();
        if (m % 30 === 0 && (!lastLab || Math.hypot(s.x - lastLab.x, s.y - lastLab.y) > 60) && (!here || !here.vis || Math.hypot(s.x - here.x - 30, s.y - here.y) > 60)) {
          label(clock(E, h, 'UTC', false), s.x, s.y, '#ffd9a8');
          ctx.fillStyle = '#ffb15e'; lastLab = s;
        }
      }
    }
    // the shadow now: the edge of the penumbra, dashed, and the umbra's
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(235, 240, 255, .65)'; ctx.setLineDash([5, 4]);
    stroke(ECL.edge(E, t, 120, true), true);
    ctx.setLineDash([]);
    const um = ECL.edge(E, t, 48, false);
    if (um.some(Boolean)) { ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255, 255, 255, .9)'; stroke(um, true); }
    // greatest eclipse
    const g = project(S.lat, S.lon);
    if (g.vis) {
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffc857'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1;
      ctx.fillRect(-4, -4, 8, 8); ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();
    }
    // the place
    if (place) {
      const s = project(place.lat, place.lon);
      if (s.vis) {
        ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, TAU);
        ctx.fillStyle = '#e0412f'; ctx.fill();
        ctx.lineWidth = 2.2; ctx.strokeStyle = '#fff'; ctx.stroke();
        if (place.kind !== 'ge') label(placeLabel(), s.x, s.y);
      }
    }
  }

  // ---- The sky seen from the place ----
  const sky = $('#sky'), sctx = sky.getContext('2d'), curve = $('#curve'), cctx = curve.getContext('2d');
  const corona = new Image();
  corona.onload = () => { dirty = true; };
  corona.src = 'images/corona.jpg';
  const CORONA_SUN = 103.6;              // the Sun's radius in corona.jpg, in pixels
  const SUN_DEG = 0.267;
  const refraction = h => h > -1.5 ? 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60 : 0.6;
  const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const STARS = [[0.12, 0.10, 1.4], [0.83, 0.16, 1.1], [0.30, 0.22, 0.9], [0.70, 0.08, 1.0], [0.92, 0.40, 1.2],
                 [0.06, 0.45, 0.9], [0.62, 0.28, 0.8], [0.22, 0.62, 0.8], [0.78, 0.58, 0.9], [0.42, 0.05, 1.8]];
  function fit(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return dpr;
  }
  function drawSky() {
    const dpr = fit(sky), W = sky.width, H = sky.height, ctx = sctx;
    const r = ECL.local(E, P, t);
    const alt = r.alt / RAD, altA = alt + refraction(alt);
    const R = Math.min(W, H) * 0.2, cx = W / 2, cy = H * 0.46;
    const down = altA < -SUN_DEG;
    const horizonY = down ? H * 0.72 : cy + altA / SUN_DEG * R;
    const mx = cx - Math.sin(r.pa) * r.sep * R, my = cy - Math.cos(r.pa) * r.sep * R, mr = r.k * R;
    const remaining = 1 - r.hid, total = r.kind === 'total';
    const diamond = !total && circ && circ.kind === 'total' && r.kind === 'partial' && remaining < 0.004;
    const bright = total ? 0 : Math.max(0, Math.min(1, 1 + Math.log10(Math.max(remaining, 1e-5)) / 3.5));
    const sunF = smooth(-7, 6, altA), lowF = 1 - smooth(1, 16, altA);
    const lum = sunF * (0.05 + 0.95 * bright);
    if (wideSky) {
      drawWide(ctx, W, H, dpr, lum, sunF, total, diamond);
      skyLabel(ctx, W, H, dpr, down ? L().sky.below : total ? L().sky.wideTotal : r.kind === 'none' ? L().sky.none : '',
            `${deg(altA, 1)} · ${compass(r.az / RAD)}`);
      return r;
    }
    const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
    const top = mix([4, 7, 18], mix([52, 112, 196], [40, 62, 120], lowF * 0.7), lum);
    let low = mix([10, 15, 34], mix([140, 186, 230], [222, 146, 88], lowF), lum);
    if (total || diamond) low = mix(low, [190, 116, 66], 0.5 * sunF);
    const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, H));
    grad.addColorStop(0, `rgb(${top})`); grad.addColorStop(1, `rgb(${low})`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    const starA = Math.max(0, Math.min(1, (0.35 - lum) * 3));
    if (starA > 0) {
      ctx.fillStyle = '#fff';
      for (const [sx, sy, sr] of STARS) {
        const X = sx * W, Y = sy * H;
        if (Y > horizonY || Math.hypot(X - cx, Y - cy) < R * 2.2) continue;
        ctx.globalAlpha = starA; ctx.beginPath(); ctx.arc(X, Y, sr * dpr, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    let text = down ? L().sky.below : r.kind === 'none' ? L().sky.none : '';
    if (!down && (total || diamond)) {
      text = total ? L().sky.naked : L().sky.ring;
      if (corona.complete && corona.naturalWidth) {
        const s = R / CORONA_SUN, Sz = corona.naturalWidth * s;
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = total ? 1 : 0.55;
        ctx.translate(cx, cy); ctx.rotate(0.5); ctx.drawImage(corona, -Sz / 2, -Sz / 2, Sz, Sz);
        ctx.restore();
      }
      for (const [a, h] of [[0.7, 0.07], [2.6, 0.05], [4.3, 0.08], [5.4, 0.045]]) {
        const px = cx + Math.cos(a) * R * 1.01, py = cy - Math.sin(a) * R * 1.01;
        const pg = ctx.createRadialGradient(px, py, 0, px, py, R * h * 1.4);
        pg.addColorStop(0, 'rgba(255, 90, 120, .95)'); pg.addColorStop(1, 'rgba(255, 90, 120, 0)');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, R * h * 1.4, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#020306'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      if (diamond) {
        let dx = cx - mx, dy = cy - my; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const bx = cx + dx * R, by = cy + dy * R, f = Math.max(0.3, Math.min(1, remaining / 0.004));
        const bg = ctx.createRadialGradient(bx, by, 0, bx, by, R * 0.9 * f);
        bg.addColorStop(0, 'rgba(255,255,255,1)'); bg.addColorStop(0.12, 'rgba(255,250,235,.9)'); bg.addColorStop(1, 'rgba(255,245,220,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, R * 0.9 * f, 0, TAU); ctx.fill();
      }
      ground(ctx, W, H, horizonY, R, lum);
    } else {
      ground(ctx, W, H, horizonY, R, lum);
      if (!down) {
        // through a solar filter: only the Sun shows, orange on black
        if (r.kind !== 'none') text = L().sky.lens;
        const LR = R * 1.75;
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, LR, 0, TAU); ctx.clip();
        ctx.fillStyle = '#0a0a0b'; ctx.fillRect(cx - LR, cy - LR, 2 * LR, 2 * LR);
        const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        sg.addColorStop(0, '#ffd66e'); sg.addColorStop(0.75, '#f9a93a'); sg.addColorStop(1, '#e0761a');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0a0a0b'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
        if (horizonY < cy + LR) ctx.fillRect(cx - LR, horizonY, 2 * LR, 2 * LR);
        ctx.restore();
        ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = 'rgba(255, 255, 255, .18)';
        ctx.beginPath(); ctx.arc(cx, cy, LR, 0, TAU); ctx.stroke();
      }
    }
    skyLabel(ctx, W, H, dpr, text, `${deg(altA, 1)} · ${compass(r.az / RAD)}`);
    return r;
  }
  // what the view is, top left; the Sun's height and direction, bottom right
  function skyLabel(ctx, W, H, dpr, text, dir) {
    ctx.font = `600 ${12 * dpr}px system-ui, sans-serif`;
    if (text) {
      const w = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(8, 11, 20, .72)'; round(ctx, 7 * dpr, 7 * dpr, w + 14 * dpr, 22 * dpr, 11 * dpr); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(text, 14 * dpr, 22.5 * dpr);
    }
    ctx.font = `${11.5 * dpr}px system-ui, sans-serif`;
    const w2 = ctx.measureText(dir).width;
    ctx.fillStyle = 'rgba(8, 11, 20, .6)'; round(ctx, W - w2 - 21 * dpr, H - 27 * dpr, w2 + 14 * dpr, 20 * dpr, 10 * dpr); ctx.fill();
    ctx.fillStyle = '#dfe6f5'; ctx.fillText(dir, W - w2 - 14 * dpr, H - 13 * dpr);
  }

  // ---- The wide view: the sky around the Sun, 120° across, with the horizon, and the planets and the
  // brightest stars when the sky is dark enough to show them ----
  // Every body is placed with the hour angle of the shadow axis, which is the Sun's to a hundredth of a
  // degree: its own hour angle is that one plus the difference of right ascensions. The planets are those
  // of the eclipse's t0 (data/eclipses.js: they move less than a quarter of a degree in three hours); the
  // stars are carried from J2000 to the date by precession.
  let wideSky = false, skyBuf = null;
  const wideBtn = $('#skyWide');
  function wideLabel() {
    wideBtn.textContent = wideSky ? L().sky.close : L().sky.wide;
    wideBtn.classList.toggle('active', wideSky); $('#skyBox').classList.toggle('wide', wideSky);
  }
  wideBtn.addEventListener('click', () => { wideSky = !wideSky; wideLabel(); dirty = true; });
  const WIDE = 120 * RAD;
  function altaz(phi, h, dec) {
    const sp = Math.sin(phi), cp = Math.cos(phi), sd = Math.sin(dec), cd = Math.cos(dec), ch = Math.cos(h);
    return [Math.asin(Math.max(-1, Math.min(1, sp * sd + cp * cd * ch))), Math.atan2(-cd * Math.sin(h), sd * cp - cd * ch * sp)];
  }
  function precess(ra, dec, jd) {
    // J2000 to the date (J. Meeus, Astronomical Algorithms, 21.2 to 21.4), radians
    const T = (jd - 2451545) / 36525, as = RAD / 3600;
    const z0 = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T * T * T) * as;
    const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T * T * T) * as;
    const th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T * T * T) * as;
    const A = Math.cos(dec) * Math.sin(ra + z0);
    const B = Math.cos(th) * Math.cos(dec) * Math.cos(ra + z0) - Math.sin(th) * Math.sin(dec);
    const C = Math.sin(th) * Math.cos(dec) * Math.cos(ra + z0) + Math.cos(th) * Math.sin(dec);
    return [Math.atan2(A, B) + z, Math.asin(Math.max(-1, Math.min(1, C)))];
  }
  const apparent = a => a + refraction(a / RAD) * RAD;
  const vec = (alt, az) => [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
  function skyBodies(b) {
    const h0 = b.mu + P.lam, aSun = (E.sky[0] + 0.0411 * t) * RAD;
    const jd = E.t0 / 864e5 + 2440587.5 + t / 24;
    const out = [];
    for (let i = 0; i < 5; i++) {
      const [alt, az] = altaz(P.phi, h0 + aSun - E.sky[1 + 3 * i] * RAD, E.sky[2 + 3 * i] * RAD);
      out.push({ name: L().planets[i], alt: apparent(alt), az, mag: E.sky[3 + 3 * i], planet: true });
    }
    for (const [name, ra0, dec0, mag] of window.BRIGHT_STARS || []) {
      const [ra, dec] = precess(ra0 * RAD, dec0 * RAD, jd);
      const [alt, az] = altaz(P.phi, h0 + aSun - ra, dec);
      out.push({ name: (L().stars || {})[name] || name, alt: apparent(alt), az, mag });
    }
    return out.sort((p, q) => p.mag - q.mag);
  }
  function drawWide(ctx, W, H, dpr, lum, sunF, total, diamond) {
    const b = ECL.at(E, t);
    const [sa0, saz] = altaz(P.phi, b.mu + P.lam, b.d), sa = apparent(sa0);
    // the view: centred on the Sun, or above it when it is low, the zenith up; stereographic
    const f = vec(Math.max(sa, 10 * RAD), saz);
    let rgt = [f[1], -f[0], 0];
    const n = Math.hypot(rgt[0], rgt[1]);
    rgt = n < 1e-6 ? [1, 0, 0] : [rgt[0] / n, rgt[1] / n, 0];
    const up = [rgt[1] * f[2] - rgt[2] * f[1], rgt[2] * f[0] - rgt[0] * f[2], rgt[0] * f[1] - rgt[1] * f[0]];
    const S = W / 2 / (2 * Math.tan(WIDE / 4));
    const proj = v => {
      const c = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
      if (c < -0.3) return null;
      const k = 2 / (1 + c);
      return [W / 2 + S * k * (v[0] * rgt[0] + v[1] * rgt[1] + v[2] * rgt[2]), H / 2 - S * k * (v[0] * up[0] + v[1] * up[1] + v[2] * up[2])];
    };
    // the sky and the ground, a pixel in four, then smoothed; the ground blends into the sky over a pixel
    const bw = Math.ceil(W / 4), bh = Math.ceil(H / 4), pix = W / bw / S;
    if (!skyBuf) skyBuf = document.createElement('canvas');
    if (skyBuf.width !== bw || skyBuf.height !== bh) { skyBuf.width = bw; skyBuf.height = bh; }
    const bctx = skyBuf.getContext('2d'), img = bctx.createImageData(bw, bh), px = img.data;
    const lowF = 1 - smooth(1, 16, sa / RAD), glow = (total || diamond) ? 0.5 * sunF : 0;
    const mix = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
    const top = mix([4, 7, 18], mix([52, 112, 196], [40, 62, 120], lowF * 0.7), lum);
    const low = mix(mix([10, 15, 34], mix([140, 186, 230], [222, 146, 88], lowF), lum), [190, 116, 66], glow);
    const soil = [8 + 36 * lum, 11 + 56 * lum, 15 + 30 * lum];
    const sun = vec(sa, saz);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const X = ((i + 0.5) * W / bw - W / 2) / S, Y = (H / 2 - (j + 0.5) * H / bh) / S, q = X * X + Y * Y;
      const a = (4 - q) / (4 + q), c = 4 / (4 + q);
      const v = [a * f[0] + c * (X * rgt[0] + Y * up[0]), a * f[1] + c * (X * rgt[1] + Y * up[1]), a * f[2] + c * (X * rgt[2] + Y * up[2])];
      const h = Math.asin(v[2]);
      let col = mix(low, top, Math.sqrt(Math.min(1, Math.max(0, h) / (40 * RAD))));
      const g = lum * Math.exp(-(1 - (v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2])) * 300) * 0.9;
      col = mix(mix(col, [255, 246, 222], g), soil, Math.min(1, Math.max(0, 0.5 - h / pix)));
      const o = 4 * (j * bw + i);
      px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
    }
    bctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(skyBuf, 0, 0, W, H);
    // the horizon and the cardinal points
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.25 + 0.2 * (1 - lum)})`; ctx.lineWidth = 1 * dpr; ctx.beginPath();
    let pen = false;
    for (let az = 0; az <= 360; az += 1) {
      const q = proj(vec(0, az * RAD));
      if (q) { if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true; } else pen = false;
    }
    ctx.stroke();
    ctx.font = `600 ${10.5 * dpr}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, .6)';
    const POINTS = lang === 'fr' ? ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    POINTS.forEach((name, k) => {
      const q = proj(vec(0, k * 45 * RAD));
      if (q && q[0] > 10 * dpr && q[0] < W - 10 * dpr && q[1] > 0 && q[1] < H) ctx.fillText(name, q[0], q[1] + 13 * dpr);
    });
    ctx.textAlign = 'left';
    // the Sun: the corona around the Moon in totality, a bright disc otherwise (larger than it is)
    const sq = proj(sun), R = 6 * dpr;
    if (sq && sa > -1 * RAD) {
      if (total || diamond) {
        if (corona.complete && corona.naturalWidth) {
          const k = R / CORONA_SUN, Sz = corona.naturalWidth * k;
          ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = total ? 1 : 0.55;
          ctx.translate(sq[0], sq[1]); ctx.rotate(0.5); ctx.drawImage(corona, -Sz / 2, -Sz / 2, Sz, Sz); ctx.restore();
        }
        ctx.fillStyle = '#020306'; ctx.beginPath(); ctx.arc(sq[0], sq[1], R, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = '#fff8e2'; ctx.beginPath(); ctx.arc(sq[0], sq[1], R, 0, TAU); ctx.fill();
      }
    }
    // the planets and the stars bright enough for the sky: all of them in totality, Venus alone when
    // nearly all the Sun is hidden; at night, all of them too
    const limit = total || lum < 0.03 ? 1.6 : diamond || lum < 0.08 ? 1 : lum < 0.2 ? -3 : -9;
    // names stay clear of the labels, top and bottom
    const boxes = [[0, 0, W, 32 * dpr], [0, H - 32 * dpr, W, H]];
    ctx.font = `${10.5 * dpr}px system-ui, sans-serif`;
    for (const o of skyBodies(b)) {
      if (o.mag > limit || o.alt < 0) continue;
      const q = proj(vec(o.alt, o.az));
      if (!q || q[0] < -5 || q[0] > W + 5 || q[1] < -5 || q[1] > H + 5) continue;
      const rad = Math.max(0.9, 2.4 - 0.45 * o.mag) * dpr;
      ctx.fillStyle = o.planet ? '#ffe7b0' : '#e8efff';
      ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, TAU); ctx.fill();
      const w = ctx.measureText(o.name).width, x = q[0] + rad + 3 * dpr, y = q[1] + 3.5 * dpr;
      const box = [x, y - 10 * dpr, x + w, y + 2 * dpr];
      if (x + w > W - 4 * dpr || boxes.some(c => c[0] < box[2] && box[0] < c[2] && c[1] < box[3] && box[1] < c[3])) continue;
      boxes.push(box);
      ctx.fillStyle = o.planet ? 'rgba(255, 231, 176, .9)' : 'rgba(232, 239, 255, .75)';
      ctx.fillText(o.name, x, y);
    }
  }
  function compass(az) {
    const fr = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
    const en = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return `${(lang === 'fr' ? fr : en)[Math.round(((az % 360) + 360) % 360 / 22.5) % 16]} (${num(((az % 360) + 360) % 360, 0)}°)`;
  }
  function ground(ctx, W, H, y, R, lum) {
    if (y >= H) return;
    ctx.fillStyle = `rgb(${[Math.round(8 + 36 * lum), Math.round(11 + 56 * lum), Math.round(15 + 30 * lum)]})`;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += W / 60) ctx.lineTo(x, y - R * 0.035 * (Math.sin(x / W * 17) * 0.6 + Math.sin(x / W * 41 + 1.3) * 0.4));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  function round(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---- The curve: how much of the Sun is hidden, from start to end ----
  function drawCurve() {
    const dpr = fit(curve), W = curve.width, H = curve.height, ctx = cctx;
    ctx.clearRect(0, 0, W, H);
    ctx.font = `${11 * dpr}px system-ui, sans-serif`;
    if (!circ) {
      ctx.fillStyle = '#8f9ab3'; ctx.textAlign = 'center'; ctx.fillText(L().curveNone, W / 2, H / 2 + 4 * dpr); ctx.textAlign = 'left';
      return;
    }
    const a = circ.c1 - 0.08, z = circ.c4 + 0.08, pl = 6 * dpr, pr = 6 * dpr, pt = 6 * dpr, pb = 18 * dpr;
    const X = tt => pl + (tt - a) / (z - a) * (W - pl - pr), Y = h => H - pb - h * (H - pt - pb);
    ctx.fillStyle = 'rgba(0, 0, 0, .35)';
    for (let i = 0; i < samples.length - 1; i++) if (samples[i].down) ctx.fillRect(X(samples[i].t), pt, X(samples[i + 1].t) - X(samples[i].t) + 0.5, H - pt - pb);
    if (circ.c2 !== undefined) {
      ctx.fillStyle = circ.kind === 'total' ? 'rgba(255, 122, 102, .45)' : 'rgba(255, 200, 87, .35)';
      ctx.fillRect(X(circ.c2), pt, Math.max(1.5 * dpr, X(circ.c3) - X(circ.c2)), H - pt - pb);
    }
    ctx.beginPath(); ctx.moveTo(X(samples[0].t), Y(0));
    for (const s of samples) ctx.lineTo(X(s.t), Y(s.hid));
    ctx.lineTo(X(samples[samples.length - 1].t), Y(0)); ctx.closePath();
    ctx.fillStyle = 'rgba(255, 200, 87, .14)'; ctx.fill();
    ctx.beginPath();
    samples.forEach((s, i) => i ? ctx.lineTo(X(s.t), Y(s.hid)) : ctx.moveTo(X(s.t), Y(s.hid)));
    ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 1.8 * dpr; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, .2)'; ctx.lineWidth = 1 * dpr;
    ctx.beginPath(); ctx.moveTo(pl, Y(0) + 0.5); ctx.lineTo(W - pr, Y(0) + 0.5); ctx.stroke();
    ctx.fillStyle = '#8f9ab3';
    const tz = place.tz;
    ctx.fillText(clock(E, circ.c1, tz, false), X(circ.c1) - 4 * dpr, H - 4 * dpr);
    const end = clock(E, circ.c4, tz, false);
    ctx.fillText(end, Math.min(X(circ.c4), W - pr) - ctx.measureText(end).width + 4 * dpr, H - 4 * dpr);
    ctx.fillText(lang === 'fr' ? '100 %' : '100%', pl + 2 * dpr, pt + 9 * dpr);
    if (t >= a && t <= z) {
      const x = X(t), h = ECL.local(E, P, t).hid;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, H - pb); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, Y(h), 3.5 * dpr, 0, TAU); ctx.fill();
    }
  }

  // ---- The fundamental plane ----
  const fp = $('#fp'), fctx = fp.getContext('2d');
  function drawFP(b) {
    const dpr = fit(fp), W = fp.width, H = fp.height, ctx = fctx;
    ctx.clearRect(0, 0, W, H);
    const s = Math.min(W, H) / 2 / 1.72, cx = W / 2, cy = H / 2;
    const X = x => cx + x * s, Y = y => cy - y * s;
    const sd = Math.sin(b.d), cd = Math.cos(b.d), rho1 = Math.sqrt(1 - 0.00669438 * cd * cd);
    // the Earth, its parallels and meridians on the side facing the Sun
    ctx.fillStyle = '#0d1a33'; ctx.beginPath(); ctx.ellipse(cx, cy, s, s * rho1, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(160, 190, 255, .22)'; ctx.lineWidth = 1 * dpr;
    const pt = (lat, lon) => { const p = ECL.place(lat, lon), H2 = b.mu + p.lam;
      return [p.rc * Math.sin(H2), p.rs * cd - p.rc * Math.cos(H2) * sd, p.rs * sd + p.rc * Math.cos(H2) * cd]; };
    const curveTo = list => { ctx.beginPath(); let pen = false;
      for (const [x, y, z] of list) { if (z < 0) { pen = false; continue; } if (pen) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y)); pen = true; }
      ctx.stroke(); };
    for (let lat = -60; lat <= 60; lat += 30) { const l = []; for (let lon = -180; lon <= 180; lon += 5) l.push(pt(lat, lon)); curveTo(l); }
    for (let lon = -180; lon < 180; lon += 30) { const l = []; for (let lat = -90; lat <= 90; lat += 5) l.push(pt(lat, lon)); curveTo(l); }
    ctx.strokeStyle = 'rgba(160, 190, 255, .55)';
    ctx.beginPath(); ctx.ellipse(cx, cy, s, s * rho1, 0, 0, TAU); ctx.stroke();
    // the axes
    ctx.strokeStyle = 'rgba(255, 255, 255, .18)'; ctx.beginPath();
    ctx.moveTo(X(-1.7), cy); ctx.lineTo(X(1.7), cy); ctx.moveTo(cx, Y(-1.7)); ctx.lineTo(cx, Y(1.7)); ctx.stroke();
    ctx.fillStyle = '#8f9ab3'; ctx.font = `${10.5 * dpr}px system-ui, sans-serif`;
    ctx.fillText('x', X(1.62), cy - 4 * dpr); ctx.fillText('y', cx + 4 * dpr, Y(1.6));
    // the axis's track, with the hours (UT)
    const sp = ECL.span(E).pen;
    ctx.strokeStyle = 'rgba(255, 200, 87, .6)'; ctx.lineWidth = 1.2 * dpr; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const q = ECL.at(E, sp[0] + (sp[1] - sp[0]) * i / 60); if (i) ctx.lineTo(X(q.x), Y(q.y)); else ctx.moveTo(X(q.x), Y(q.y)); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 200, 87, .9)';
    const h0 = Math.ceil((ms(E, sp[0]) / 3600e3)), h1 = Math.floor(ms(E, sp[1]) / 3600e3);
    for (let h = h0; h <= h1; h++) {
      const q = ECL.at(E, (h * 3600e3 - E.t0) / 3600e3);
      ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), 2.2 * dpr, 0, TAU); ctx.fill();
      ctx.fillText(`${((h % 24) + 24) % 24} h`, X(q.x) + 4 * dpr, Y(q.y) - 4 * dpr);
    }
    // the penumbra and the umbra
    ctx.fillStyle = 'rgba(0, 0, 0, .35)'; ctx.strokeStyle = 'rgba(235, 240, 255, .7)'; ctx.setLineDash([4 * dpr, 3 * dpr]);
    ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), b.l1 * s, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    const u = ECL.umbra(b.l2);
    ctx.fillStyle = u.kind === 'total' ? '#000' : 'rgba(0, 0, 0, .7)'; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), Math.max(1.5 * dpr, u.r * s), 0, TAU); ctx.fill(); ctx.stroke();
    // the place, and its path through the plane during the eclipse
    if (P) {
      if (circ) {
        ctx.strokeStyle = 'rgba(224, 65, 47, .7)'; ctx.lineWidth = 1.2 * dpr; ctx.beginPath();
        for (let i = 0; i <= 40; i++) { const r = ECL.local(E, P, circ.c1 + (circ.c4 - circ.c1) * i / 40); if (i) ctx.lineTo(X(r.xi), Y(r.eta)); else ctx.moveTo(X(r.xi), Y(r.eta)); }
        ctx.stroke();
      }
      const r = ECL.local(E, P, t, b);
      ctx.beginPath(); ctx.arc(X(r.xi), Y(r.eta), 3.5 * dpr, 0, TAU);
      if (r.zeta >= 0) { ctx.fillStyle = '#e0412f'; ctx.fill(); } else { ctx.strokeStyle = '#e0412f'; ctx.lineWidth = 1.5 * dpr; ctx.stroke(); }
    }
    const v = [b.x, b.y, b.d / RAD, ((b.mu / RAD) % 360 + 360) % 360, b.l1, b.l2], d = [4, 4, 3, 3, 4, 4];
    $('#fpNums').innerHTML = L().fpNums.map((n, i) => `<span>${n} <b>${num(v[i], d[i])}${i === 2 || i === 3 ? '°' : ''}</b></span>`).join('');
  }

  // ---- Places ----
  let PL = null, plLoading = null;
  function loadPlaces() {
    if (PL) return Promise.resolve(PL);
    if (!plLoading) plLoading = new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'data/places.js';
      s.onload = () => {
        const raw = window.PLACES, rows = raw.rows.split('\n'), n = rows.length;
        PL = { n, id: new Array(n), name: new Array(n), fr: new Array(n), cc: new Array(n), adm: new Uint16Array(n),
               lat: new Float32Array(n), lon: new Float32Array(n), tz: new Uint16Array(n), key: new Array(n),
               zones: raw.zones, admins: raw.admins };
        rows.forEach((r, i) => {
          const f = r.split('|');
          PL.id[i] = f[0]; PL.name[i] = f[1]; PL.fr[i] = f[2]; PL.cc[i] = f[3]; PL.adm[i] = parseInt(f[4], 36);
          PL.lat[i] = +f[5]; PL.lon[i] = +f[6]; PL.tz[i] = parseInt(f[7], 36);
          PL.key[i] = ' ' + fold(f[1]) + (f[2] ? ' | ' + fold(f[2]) : '');
        });
        delete window.PLACES;
        ok(PL);
      };
      s.onerror = e => { plLoading = null; s.remove(); ko(e); };   // the next call tries again
      document.head.appendChild(s);
    });
    return plLoading;
  }
  let regionNames = null;
  function country(cc) {
    try { if (!regionNames || regionNames.lang !== lang) { regionNames = new Intl.DisplayNames([lang], { type: 'region' }); regionNames.lang = lang; } return regionNames.of(cc); }
    catch (e) { return cc; }
  }
  const cityName = i => (lang === 'fr' && PL.fr[i]) || PL.name[i];
  function cityPlace(i) {
    const adm = PL.admins[PL.adm[i]];
    return { kind: 'city', id: PL.id[i], i, name: cityName(i), sub: [adm, country(PL.cc[i])].filter(Boolean).join(', '),
             lat: PL.lat[i], lon: PL.lon[i], tz: PL.zones[PL.tz[i]] };
  }
  function nearestCity(lat, lon) {
    let best = -1, bd = Infinity;
    const cl = Math.cos(lat * RAD);
    for (let i = 0; i < PL.n; i++) {
      let dl = PL.lon[i] - lon; dl -= 360 * Math.round(dl / 360);
      const d = (PL.lat[i] - lat) ** 2 + (dl * cl) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best < 0 ? null : { i: best, km: ECL.km({ lat, lon }, { lat: PL.lat[best], lon: PL.lon[best] }) };
  }
  // A point of the globe (or the user's position): the time zone of the nearest town within 400 km.
  function pointPlace(lat, lon, kind) {
    const p = { kind, lat, lon, tz: null, name: kind === 'me' ? L().me : kind === 'ge' ? L().ge : L().point, sub: latlon(lat, lon) };
    if (PL) {
      const nc = nearestCity(lat, lon);
      if (nc && nc.km < 400) {
        p.tz = PL.zones[PL.tz[nc.i]];
        if (kind !== 'ge') p.sub = `${latlon(lat, lon)} · ${L().near(cityName(nc.i), Math.round(nc.km))}`;
        p.near = nc.i;
      }
    }
    return p;
  }
  function placeLabel() { return place.kind === 'city' ? place.name : place.near !== undefined && place.kind === 'point' ? `${L().near(cityName(place.near), Math.round(ECL.km(place, { lat: PL.lat[place.near], lon: PL.lon[place.near] })))}` : place.name; }

  // ---- The search ----
  const search = $('#search'), results = $('#results');
  let found = [], sel = -1;
  function doSearch() {
    const q = fold(search.value.trim());
    if (q.length < 2) { found = []; sel = -1; results.hidden = true; return; }
    loadPlaces().then(() => {
      if (fold(search.value.trim()) !== q) return;
      found = [];
      const k1 = ' ' + q, k2 = '-' + q;
      for (let i = 0; i < PL.n && found.length < 8; i++) if (PL.key[i].includes(k1) || PL.key[i].includes(k2)) found.push(i);
      sel = found.length ? 0 : -1;
      results.innerHTML = found.length ? found.map((i, j) => `<li data-j="${j}"${j === sel ? ' class="on"' : ''}>${esc(cityName(i))} <small>${esc([PL.admins[PL.adm[i]], country(PL.cc[i])].filter(Boolean).join(', '))}</small></li>`).join('')
        : `<li class="muted">—</li>`;
      results.hidden = false;
    }).catch(() => { found = []; sel = -1; results.hidden = true; });
  }
  function pick(j) {
    if (j < 0 || j >= found.length) return;
    setPlace(cityPlace(found[j]), true);
    found = []; sel = -1;
    search.value = ''; results.hidden = true; search.blur();
  }
  search.addEventListener('input', doSearch);
  search.addEventListener('focus', () => { loadPlaces().catch(() => null); });
  search.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!found.length) return;
      sel = (sel + (ev.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length;
      [...results.children].forEach((li, j) => li.classList.toggle('on', j === sel));
    } else if (ev.key === 'Enter') { ev.preventDefault(); pick(sel); }
    else if (ev.key === 'Escape') { results.hidden = true; search.blur(); }
  });
  results.addEventListener('mousedown', ev => { const li = ev.target.closest('li[data-j]'); if (li) { ev.preventDefault(); pick(+li.dataset.j); } });
  search.addEventListener('blur', () => setTimeout(() => { results.hidden = true; }, 150));
  $('#locate').addEventListener('click', () => {
    if (!navigator.geolocation) { alert(L().locFail); return; }
    navigator.geolocation.getCurrentPosition(pos => {
      loadPlaces().catch(() => null).then(() => setPlace(pointPlace(pos.coords.latitude, pos.coords.longitude, 'me'), true));
    }, () => alert(L().locFail), { maximumAge: 600000, timeout: 15000 });
  });

  // ---- The eclipse and the place ----
  function setEclipse(Ec, keepTime) {
    E = Ec; S = ECL.summary(E, true); lines = ECL.lines(E);
    if (glOK) { buildPath(); startMagnitudes(); }
    const sp = ECL.span(E).pen;
    slider.min = (sp[0] - 0.1).toFixed(4); slider.max = (sp[1] + 0.1).toFixed(4);
    const moved = !place || place.kind === 'ge';     // no place chosen: the point of greatest eclipse
    if (moved) { place = pointPlace(S.lat, S.lon, 'ge'); seen = null; }
    updatePlace();
    if (!keepTime) t = circ && circ.visible ? (circ.vt !== null ? circ.vt : circ.max) : E.tm;
    t = Math.max(+slider.min, Math.min(+slider.max, t));
    if (!show.sun) {
      if (circ && circ.visible && place.kind !== 'ge') centreOn(place.lat, place.lon);
      else centreOn(S.lat, S.lon);
    }
    setPlaying(false);
    panelsDirty = true; dirty = true;
    saveState();
    if (catOpen && moved) {
      const inList = rowsEl.contains(document.activeElement);
      computeSeen(); renderCatalog();
      const b = inList && rowsEl.querySelector('button.sel');
      if (b) b.focus({ preventScroll: true });       // the rows are new: keep the keyboard's place
    } else if (catOpen) markCatalog();
  }
  function setPlace(p, recentre) {
    place = p; updatePlace();
    if (p.kind === 'city' || p.kind === 'point') {
      try { localStorage.setItem('solareclipses-place', JSON.stringify(p.kind === 'city' ? { id: p.id } : { lat: +p.lat.toFixed(3), lon: +p.lon.toFixed(3) })); } catch (e) { /* storage blocked */ }
    }
    if (circ && circ.visible) t = circ.vt !== null ? circ.vt : circ.max;
    t = Math.max(+slider.min, Math.min(+slider.max, t));
    if (recentre && !show.sun) { const s = project(p.lat, p.lon); if (!s.vis || Math.hypot(s.x - geo.cx, s.y - geo.cy) > geo.R * 0.75) centreOn(p.lat, p.lon); }
    seen = null;
    if (catOpen) { computeSeen(); renderCatalog(); }
    setPlaying(false);
    panelsDirty = true; dirty = true;
    saveState();
  }
  function updatePlace() {
    P = ECL.place(place.lat, place.lon);
    circ = ECL.circumstances(E, P);
    samples = null;
    if (circ) {
      samples = [];
      const a = circ.c1 - 0.08, z = circ.c4 + 0.08;
      for (let i = 0; i <= 240; i++) {
        const tt = a + (z - a) * i / 240, r = ECL.local(E, P, tt);
        samples.push({ t: tt, hid: r.kind === 'none' ? 0 : r.hid, down: r.alt < ECL.H0 });
      }
    }
  }
  function saveState() {
    const q = new URLSearchParams();
    q.set('lang', lang); q.set('e', E.date);
    if (place && place.kind === 'city') q.set('p', place.id);
    history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
  }

  // ---- The panels ----
  function kindName(Ec, s) { return `${L().kind[s.type]}${L().of(dateOf(Ec))}`; }
  function updatePanels() {
    panelsDirty = false;
    $('#eclName').innerHTML = `<span class="badge ${S.type}">${S.type}</span><span>${esc(kindName(E, S))}</span>`;
    // the place
    $('#placeName').textContent = place.name;
    $('#placeSub').textContent = place.kind === 'city' ? `${place.sub} · ${latlon(place.lat, place.lon)}` : place.sub;
    // the contacts
    const tz = place.tz, rows = [];
    const head = tz ? L().th : L().thUT;
    if (circ) {
      const ann = circ.kind === 'annular';
      const ev = [['c1', circ.c1], ['c2', circ.c2], ['max', circ.max], ['c3', circ.c3], ['c4', circ.c4], ['rise', circ.rise], ['set', circ.set]]
        .filter(([, v]) => v !== undefined).sort((x, y) => x[1] - y[1]);
      for (const [k, v] of ev) {
        const name = L().c[(k === 'c2' || k === 'c3') && ann ? k + 'a' : k] + (k[0] === 'c' ? ` (${k.toUpperCase()})` : '');
        const alt = ECL.local(E, P, v).alt / RAD, up = alt > -0.833;
        rows.push(`<tr class="go" data-at="${v}"><td>${esc(name)}</td>` + (tz ? `<td class="r">${clock(E, v, tz)}</td>` : '') +
          `<td class="r muted">${clock(E, v, 'UTC')}</td>${tz ? '' : '<td></td>'}<td class="r${up ? '' : ' muted'}">${deg(alt + (alt > -2 ? refraction(alt) : 0))}</td></tr>`);
      }
      $('#contacts').innerHTML = `<tr>${head.map((h, i) => `<th${i ? ' class="r"' : ''}>${h}</th>`).join('')}</tr>` + rows.join('');
    } else $('#contacts').innerHTML = '';
    let note = '';
    if (!circ) note = L().noEcl;
    else if (!circ.visible) note = L().night;
    else if (circ.rise !== undefined && circ.set !== undefined) note = L().risesSets;
    else if (circ.rise !== undefined) note = L().rises;
    else if (circ.set !== undefined) note = L().sets;
    if (!tz) note = (note ? note + ' ' : '') + `<span class="muted">(${L().utOnly})</span>`;
    $('#localNote').innerHTML = note;
    const lf = [];
    if (circ) {
      const vis = circ.visible && circ.vt !== null;
      if (vis) lf.push([L().lf.here, L().hereKind[circ.vkind]], [L().lf.mag, num(circ.vt === circ.max ? circ.mag : circ.vmag, 3)], [L().lf.hid, `${num(100 * (circ.vt === circ.max ? circ.hid : circ.vhid), 1)}${lang === 'fr' ? ' %' : '%'}`]);
      if (vis && circ.vkind !== 'partial' && circ.c2 !== undefined) lf.push([circ.vkind === 'total' ? L().lf.tot : L().lf.ring, duration((circ.c3 - circ.c2) * 3600)]);
    }
    if (S.type !== 'P' && lines && lines.central.some(Boolean)) {
      const n = ECL.nearestOn(place, lines.central);
      if (n && n.km < 3000) {
        lf.push([L().lf.line, `${num(n.km, 0)} ${L().km}${n.km >= 0.5 ? ' ' + (n.north > 0 ? L().north : L().south) : ''}`]);
      }
    }
    $('#localFacts').innerHTML = lf.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
    // the eclipse as a whole
    const ef = [];
    ef.push([L().ef.type, `${L().kindShort[S.type]}${S.type === 'P' ? '' : ', ' + (S.central ? L().central : L().nonCentral)}`]);
    ef.push([L().ef.ge, `${clock(E, E.tm, 'UTC')} ${L().ut}`]);
    ef.push([L().ef.at, latlon(S.lat, S.lon)]);
    ef.push([L().ef.gamma, num(S.gamma, 4)], [L().ef.mag, num(S.mag, 4)]);
    if (S.dur) ef.push([L().ef.dur, duration(S.dur)]);
    if (S.width) ef.push([L().ef.width, `${num(S.width, 0)} ${L().km}`]);
    const sp = ECL.span(E);
    ef.push([L().ef.pen, `${clock(E, sp.pen[0], 'UTC', false)}–${clock(E, sp.pen[1], 'UTC', false)} ${L().ut}`]);
    if (sp.umb) ef.push([S.type === 'A' ? L().ef.ant : L().ef.umb, `${clock(E, sp.umb[0], 'UTC', false)}–${clock(E, sp.umb[1], 'UTC', false)} ${L().ut}`]);
    ef.push([L().ef.saros, String(E.saros)], [L().ef.dt, `${num(E.dt, 1)} ${L().s}`]);
    $('#eclFacts').innerHTML = ef.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
    const same = LIST.filter(x => x.saros === E.saros), k = same.indexOf(E);
    const prev = same[k - 1], next = same[k + 1];
    $('#sarosNav').innerHTML = (prev ? `<button data-e="${prev.i}" title="${esc(L().prevSaros(E.saros))}">← ${prev.date.slice(0, 4)}</button>` : '') +
      (next ? `<button data-e="${next.i}" title="${esc(L().nextSaros(E.saros))}">${next.date.slice(0, 4)} →</button>` : '');
    // the jumps
    const j = [];
    if (circ && circ.visible) for (const k2 of ['c1', 'c2', 'max', 'c3', 'c4']) if (circ[k2] !== undefined) j.push(`<button data-at="${circ[k2]}">${L().jump[k2]}</button>`);
    $('#jumpLocal').innerHTML = j.join(' ');
    $('#goGE').textContent = L().goGE;
  }

  // ---- The catalogue ----
  const catalog = $('#catalog'), rowsEl = $('#rows');
  let catOpen = false;
  function computeSeen() {
    seen = new Map();
    for (const Ec of LIST) { const c = ECL.circumstances(Ec, P); if (c && c.visible && c.vt !== null) seen.set(Ec.i, c); }
  }
  function renderFilters() {
    const f = L().filters;
    $('#filters').innerHTML = ['all', 'T', 'A', 'H', 'P'].map(k => `<button data-f="${k}" class="${filter === k ? 'active' : ''}">${k === 'all' ? '' : `<span class="badge ${k}">${k}</span>`}${f[k]}</button>`).join('') +
      `<label class="toggle${seenOnly ? ' on' : ''}"><input type="checkbox" id="fSeen"${seenOnly ? ' checked' : ''}> ${L().seenHere}</label>` +
      `<label class="toggle${futureOnly ? ' on' : ''}"><input type="checkbox" id="fFuture"${futureOnly ? ' checked' : ''}> ${L().future}</label>`;
  }
  function renderCatalog() {
    const now = Date.now(), out = [];
    let year = null;
    for (const Ec of LIST) {
      const s = ECL.summary(Ec);
      if (filter !== 'all' && s.type !== filter) continue;
      const c = seen && seen.get(Ec.i);
      if (seenOnly && !c) continue;
      if (futureOnly && ms(Ec, Ec.tm) < now - 86400e3) continue;
      const y = Ec.date.slice(0, 4);
      if (y !== year) { out.push(`<div class="year">${y}</div>`); year = y; }
      const what = s.dur ? duration(s.dur) : `${L().ef.mag.toLowerCase()} ${num(s.mag, 3)}`;
      let here = '';
      if (c) {
        const k = c.vkind === 'partial' ? `${L().here.partial} ${num(100 * (c.vt === c.max ? c.hid : c.vhid), 0)}${lang === 'fr' ? ' %' : '%'}` : `${L().here[c.vkind]}${c.c2 !== undefined ? ' · ' + duration((c.c3 - c.c2) * 3600) : ''}`;
        here = `<span class="here">${k}</span>`;
      }
      out.push(`<button data-e="${Ec.i}" class="${Ec === E ? 'sel' : ''}${seen && !c ? ' far' : ''}"><span class="num">${esc(shortDate(Ec))}</span><span class="badge ${s.type}">${s.type}</span><span class="what">${what} · saros ${Ec.saros}${here}</span></button>`);
    }
    rowsEl.innerHTML = out.length ? out.join('') : `<div class="empty">${L().none}</div>`;
    markCatalog();
  }
  function markCatalog() {
    rowsEl.querySelectorAll('button.sel').forEach(b => b.classList.remove('sel'));
    const b = rowsEl.querySelector(`button[data-e="${E.i}"]`);
    if (b) { b.classList.add('sel'); const r = b.getBoundingClientRect(), R = rowsEl.getBoundingClientRect(); if (r.top < R.top || r.bottom > R.bottom) b.scrollIntoView({ block: 'center' }); }
  }
  function openCatalog(on) {
    catOpen = on; catalog.hidden = !on; $('#catBtn').classList.toggle('active', on);
    $('#topLeft').style.visibility = on ? 'hidden' : '';
    if (on) { if (!seen) computeSeen(); renderFilters(); renderCatalog(); }
  }
  $('#catBtn').addEventListener('click', () => openCatalog(!catOpen));
  $('#catClose').addEventListener('click', () => openCatalog(false));
  $('#filters').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-f]');
    if (b) { filter = b.dataset.f; renderFilters(); renderCatalog(); }
  });
  $('#filters').addEventListener('change', ev => {
    if (ev.target.id === 'fSeen') seenOnly = ev.target.checked;
    if (ev.target.id === 'fFuture') futureOnly = ev.target.checked;
    renderFilters(); renderCatalog();
  });
  rowsEl.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-e]');
    if (b) { setEclipse(LIST[+b.dataset.e]); if (innerWidth <= 760) openCatalog(false); }
  });
  $('#sarosNav').addEventListener('click', ev => { const b = ev.target.closest('button[data-e]'); if (b) setEclipse(LIST[+b.dataset.e]); });

  // ---- Time ----
  const slider = $('#time'), playBtn = $('#play'), speedSel = $('#speed');
  function fillSpeeds() {
    speedSel.innerHTML = L().speeds.map(([n, v]) => `<option value="${v}"${v === speed ? ' selected' : ''}>${n}</option>`).join('');
  }
  function setPlaying(on) {
    playing = on;
    playBtn.textContent = on ? '❚❚' : '▶';
    playBtn.setAttribute('aria-label', on ? L().pause : L().play);
    last = 0;
  }
  function jumpTo(tt) { t = Math.max(+slider.min, Math.min(+slider.max, tt)); setPlaying(false); dirty = true; }
  playBtn.addEventListener('click', () => {
    if (!playing && t >= +slider.max - 1e-4) t = +slider.min;
    setPlaying(!playing);
  });
  slider.addEventListener('input', () => { t = +slider.value; setPlaying(false); dirty = true; });
  speedSel.addEventListener('change', () => { speed = +speedSel.value; });
  $('#jumps').addEventListener('click', ev => { const b = ev.target.closest('button[data-at]'); if (b) jumpTo(+b.dataset.at); });
  $('#goGE').addEventListener('click', () => { jumpTo(E.tm); if (!show.sun) centreOn(S.lat, S.lon); });
  $('#contacts').addEventListener('click', ev => { const r = ev.target.closest('tr[data-at]'); if (r) jumpTo(+r.dataset.at); });
  function effectiveSpeed() {
    slowNow = '';
    if (speed <= 20 || !circ) return speed;
    const r = ECL.local(E, P, t);
    if (r.alt > ECL.H0 && (r.kind === 'total' || r.kind === 'annular' || (circ.c2 !== undefined && Math.abs(t - circ.c2) < 0.004) || (circ.c3 !== undefined && Math.abs(t - circ.c3) < 0.004))) {
      slowNow = circ.kind === 'total' ? L().slow : L().slowRing;
      return 20;
    }
    return speed;
  }

  // ---- The toggles ----
  for (const [id, key] of [['tPath', 'path'], ['tMag', 'mag'], ['tGrid', 'grid'], ['tSun', 'sun'], ['tFP', 'fp']]) {
    const box = $('#' + id);
    box.checked = show[key];
    box.closest('label').classList.toggle('on', box.checked);
    box.addEventListener('change', () => {
      show[key] = box.checked; box.closest('label').classList.toggle('on', box.checked);
      if (key === 'fp') $('#fpBox').hidden = !show.fp;
      room = null;
      dirty = true;
    });
  }
  $('#mobileTabs').addEventListener('click', () => {
    document.body.classList.toggle('hideSide');
    $('#mobileTabs').classList.toggle('active', !document.body.classList.contains('hideSide'));
    room = null; dirty = true;
  });
  if (innerWidth <= 760) document.body.classList.add('hideSide');

  // ---- Notes ----
  function openNotes(on) {
    $('#notes').hidden = $('#notesBack').hidden = !on;
    if (on) $('#notesText').innerHTML = L().notes;
  }
  $('#notesBtn').addEventListener('click', () => openNotes(true));
  $('#notesClose').addEventListener('click', () => openNotes(false));
  $('#notesBack').addEventListener('click', () => openNotes(false));

  // ---- Language ----
  function applyLang() {
    document.documentElement.lang = lang;
    document.title = lang === 'fr' ? 'Éclipses de Soleil, 1901–2100' : 'Solar Eclipses, 1901–2100';
    document.querySelectorAll('[data-t]').forEach(el => { if (typeof L()[el.dataset.t] === 'string') el.textContent = L()[el.dataset.t]; });
    search.placeholder = L().search;
    $('#locate').title = L().locate; $('#locate').setAttribute('aria-label', L().locate);
    $('#langBtn').textContent = lang === 'fr' ? 'EN' : 'FR';
    wideLabel(); fillSpeeds(); setPlaying(playing);
    if (place) {
      if (place.kind === 'city' && PL) place = Object.assign(cityPlace(place.i), {});
      else if (place.kind !== 'city') place = pointPlace(place.lat, place.lon, place.kind);
    }
    if (catOpen) { renderFilters(); renderCatalog(); }
    if (!$('#notes').hidden) $('#notesText').innerHTML = L().notes;
    panelsDirty = true; dirty = true;
  }
  $('#langBtn').addEventListener('click', () => {
    lang = lang === 'fr' ? 'en' : 'fr'; Site.lang = lang;
    try { localStorage.setItem('solareclipses-lang', lang); } catch (e) { /* storage blocked */ }
    applyLang(); saveState();
    langListeners.forEach(fn => fn(lang));
  });

  // ---- The globe under the pointer: turn, zoom, choose a place ----
  const pointers = new Map();
  let drag = null, pinch = null;
  overlay.addEventListener('pointerdown', ev => {
    overlay.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 1) drag = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, moved: false, at: performance.now() };
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom }; drag = null; }
  });
  overlay.addEventListener('pointermove', ev => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      view.zoom = Math.max(0.8, Math.min(40, pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
      dirty = true; return;
    }
    if (!drag) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) > 5) { drag.moved = true; overlay.classList.add('dragging'); }
    if (!drag.moved) return;
    if (show.sun) { show.sun = false; $('#tSun').checked = false; $('#tSun').closest('label').classList.remove('on'); }
    view.lon -= dx / geo.R / RAD / Math.max(0.3, Math.cos(view.lat * RAD));
    view.lon -= 360 * Math.round(view.lon / 360);
    view.lat = Math.max(-85, Math.min(85, view.lat + dy / geo.R / RAD));
    drag.x = ev.clientX; drag.y = ev.clientY;
    dirty = true;
  });
  const up = ev => {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = null;
    overlay.classList.remove('dragging');
    if (drag && !drag.moved && ev.type === 'pointerup') {
      const g = unproject(ev.clientX, ev.clientY);
      if (g) {
        // a click near a town of the list takes the town
        const choose = () => {
          const nc = PL && nearestCity(g.lat, g.lon);
          if (nc) { const s = project(PL.lat[nc.i], PL.lon[nc.i]); if (Math.hypot(s.x - ev.clientX, s.y - ev.clientY) < 4) { setPlace(cityPlace(nc.i)); return; } }
          setPlace(pointPlace(g.lat, g.lon, 'point'));
        };
        if (PL) choose(); else loadPlaces().then(choose, () => setPlace(pointPlace(g.lat, g.lon, 'point')));
      }
    }
    drag = null;
  };
  overlay.addEventListener('pointerup', up);
  overlay.addEventListener('pointercancel', up);
  overlay.addEventListener('wheel', ev => {
    ev.preventDefault();
    view.zoom = Math.max(0.8, Math.min(40, view.zoom * Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0015))));
    dirty = true;
  }, { passive: false });
  let tabbing = false;                 // the focus was moved with Tab, not with the pointer
  addEventListener('pointerdown', () => { tabbing = false; }, true);
  addEventListener('keydown', ev => {
    if (ev.key === 'Tab') tabbing = true;
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;       // the browser's shortcuts
    if (ev.target.closest && ev.target.closest('input, select, textarea')) { if (ev.target.type !== 'range') return; }
    if (ev.key === 'Escape') { openNotes(false); if (catOpen) openCatalog(false); return; }
    // Space presses a button reached with Tab; after a click on a button, it still plays or pauses
    if (ev.key === ' ' && !(tabbing && ev.target.closest && ev.target.closest('button'))) { ev.preventDefault(); playBtn.click(); }
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      jumpTo(t + (ev.key === 'ArrowRight' ? 1 : -1) * (ev.shiftKey ? 10 : 60) / 3600);
    }
  });
  addEventListener('resize', () => { room = null; dirty = true; });

  // ---- The loop ----
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (playing) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      t += dt * effectiveSpeed() / 3600;
      if (t >= +slider.max) { t = +slider.max; setPlaying(false); }
      dirty = true;
    }
    last = now;
    if (!dirty) return;
    dirty = false;
    if (panelsDirty) updatePanels();
    const b = ECL.at(E, t);
    if (glOK) renderGlobe(b); else sizeCanvases();
    drawOverlay();
    drawSky(); drawCurve();
    if (show.fp) drawFP(b);
    slider.value = t;
    const tz = place.tz;
    $('#clock').textContent = `${clock(E, t, 'UTC')} ${L().ut}` + (tz ? ` · ${clock(E, t, tz)} ${L().local} (${offset(E, t, tz)})` : '');
    const sl = $('#slow'); sl.hidden = !slowNow || !playing; sl.textContent = slowNow;
  }

  // ---- Start ----
  applyLang();
  let glOK = false;
  try { glOK = initGL(); } catch (e) { console.error(e); glOK = false; }
  if (!glOK) {
    const m = document.createElement('div');
    m.className = 'panel'; m.style.cssText = 'top:40%;left:50%;transform:translate(-50%,-50%);padding:16px 20px;max-width:420px;z-index:30';
    m.textContent = L().noGL; document.body.appendChild(m);
  }
  const want = params.get('e');
  let first = want && LIST.find(x => x.date === want);
  if (!first) { const now = Date.now(); first = LIST.find(x => ms(x, x.tm) > now) || LIST[LIST.length - 1]; }
  // the place: from the address (a town), or the last one chosen here, or greatest eclipse
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('solareclipses-place') || 'null'); } catch (e) { saved = null; }
  const pid = params.get('p') || (saved && saved.id);
  setEclipse(first);
  if (pid || saved) {
    loadPlaces().then(() => {
      const i = pid ? PL.id.indexOf(pid) : -1;
      if (i >= 0) setPlace(cityPlace(i), true);
      else if (saved && saved.lat !== undefined) setPlace(pointPlace(saved.lat, saved.lon, 'point'), true);
    }).catch(() => null);
  } else setTimeout(() => loadPlaces().then(() => { if (place.kind === 'ge') { place = pointPlace(S.lat, S.lon, 'ge'); panelsDirty = dirty = true; } }).catch(() => null), 400);
  requestAnimationFrame(frame);
})();
