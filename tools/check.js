// Checks calc.js and data/eclipses.js against NASA's catalogue (tools/nasa-1901-2100.json, made by
// tools/nasa_catalogue.py), eclipse by eclipse: the same eclipses, the same type and saros series,
// and at greatest eclipse the same time, gamma, magnitude, place, Sun's height, path width and
// duration, within tolerances. Then the circumstances at 34 places (tools/local-reference.json):
// contacts, maximum, magnitude and duration computed from the topocentric positions of the Sun and
// the Moon given by PyEphem, without the Besselian elements. Last, the curves drawn on the map: that
// they reach the horizon, the limits' accuracy, the distance to the central line, and what is seen at
// the ends of the path.
//
//   node tools/check.js            prints the largest differences; exits with 1 if one is too large
//   node tools/check.js -v         and every eclipse
const fs = require('fs'), path = require('path');
const ECL = require('../calc.js');
const root = path.join(__dirname, '..');
global.window = {};
eval(fs.readFileSync(path.join(root, 'data/eclipses.js'), 'utf8'));
const list = ECL.prepare(window.ECLIPSES);
const nasa = JSON.parse(fs.readFileSync(path.join(__dirname, 'nasa-1901-2100.json'), 'utf8'));
const verbose = process.argv.includes('-v');

// Tolerances. Times: PyEphem's ΔT is not NASA's, and their difference grows towards 2100 (it is a
// guess there anyway), so times are compared in Terrestrial Time, and longitudes after the same
// correction. Width and duration: NASA's are rounded (km, s). With the Sun below 30°, the path
// crosses the ground obliquely and its width depends on how it is measured: there, within 11 %.
const TOL = { time: 6, gamma: 0.0012, mag: 0.0015, lat: 1.01, lon: 1.01, alt: 1.01, width: 3, dur: 2.5 };
const worst = {}, bad = [];
const note = (k, v, e, tol) => { if (!worst[k] || Math.abs(v) > Math.abs(worst[k][0])) worst[k] = [v, e]; if (Math.abs(v) > (tol || TOL[k])) bad.push(`${e} ${k} ${v.toFixed(4)}`); };

if (list.length !== nasa.length) bad.push(`${list.length} eclipses here, ${nasa.length} at NASA`);
for (const n of nasa) {
  const E = list.find(e => e.date === n.date);
  if (!E) { bad.push(`${n.date} missing`); continue; }
  const s = ECL.summary(E, true), sp = ECL.span(E);
  if (sp.pen[0] <= E.range[0] || sp.pen[1] >= E.range[1]) bad.push(`${n.date} the penumbra outlasts the elements' range`);
  if (E.saros !== n.saros) bad.push(`${n.date} saros ${E.saros}, NASA ${n.saros}`);
  if (s.type !== n.type[0]) bad.push(`${n.date} type ${s.type}, NASA ${n.type}`);
  const [h, m, sec] = n.td.split(':').map(Number);
  const tdNasa = Date.parse(n.date + 'T00:00:00Z') / 1000 + h * 3600 + m * 60 + sec;
  const tdHere = (E.t0 + E.tm * 3600e3) / 1000 + E.dt;
  note('time', tdHere - tdNasa, n.date);
  note('gamma', s.gamma - n.gamma, n.date);
  note('mag', s.mag - n.mag, n.date);
  note('lat', s.lat - n.lat, n.date);
  // the Earth turns 15" of longitude per second: NASA's ΔT and ours put the same point at different longitudes
  let dl = s.lon + (E.dt - n.dt) * 15 / 3600 - n.lon; dl -= 360 * Math.round(dl / 360);
  note('lon', Math.cos(s.lat * ECL.RAD) * dl, n.date);
  note('alt', s.alt / ECL.RAD - n.alt, n.date);
  if (n.width && s.width) note('width', s.width - n.width, n.date, n.alt < 30 ? Math.max(TOL.width, 0.11 * n.width) : 0);
  if ((n.width === null) !== (s.width === null)) bad.push(`${n.date} width ${s.width}, NASA ${n.width}`);
  note('dur', (s.dur || 0) - (n.dur || 0), n.date);
  if (verbose) console.log(n.date, n.type.padEnd(2), s.type, `γ ${s.gamma.toFixed(4)} (${n.gamma})`, `mag ${s.mag.toFixed(4)} (${n.mag})`,
                           `dur ${s.dur ? s.dur.toFixed(1) : '-'} (${n.dur || '-'})`, `width ${s.width ? s.width.toFixed(0) : '-'} (${n.width || '-'})`);
}
console.log(`${list.length} eclipses; largest differences with NASA:`);
for (const k of Object.keys(TOL)) if (worst[k]) console.log(`  ${k.padEnd(6)} ${worst[k][0].toFixed(4).padStart(9)}  (${worst[k][1]}; tolerance ${TOL[k]})`);

// Local circumstances. The reference measures the annular phase with the Moon's mean radius k1,
// NASA and this page with k2: the ring lasts a few seconds longer here, so annular durations are
// not compared. The maximum of a shallow partial eclipse is flat: its time gets 5 s.
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, 'local-reference.json'), 'utf8'));
const LT = { contact: 1.5, max: 5, mag: 0.002, dur: 1.5 }, lw = {};
const lnote = (k, v, e) => { if (!lw[k] || Math.abs(v) > Math.abs(lw[k][0])) lw[k] = [v, e]; if (Math.abs(v) > LT[k]) bad.push(`${e} ${k} ${v.toFixed(3)}`); };
for (const r of ref) {
  const E = list.find(e => e.date === r.date), c = E && ECL.circumstances(E, ECL.place(r.lat, r.lon));
  const who = `${r.date} ${r.place}`;
  if (!c) { bad.push(`${who}: no eclipse here`); continue; }
  const sec = h => (E.t0 + h * 3600e3) / 1000;
  for (const k of ['c1', 'max', 'c4']) lnote(k === 'max' ? 'max' : 'contact', sec(c[k]) - Date.parse(r[k]) / 1000, `${who} ${k}`);
  if (r.kind !== 'totale' && r.kind !== 'annulaire') lnote('mag', c.mag - r.mag, who);
  if (r.kind === 'totale') lnote('dur', (c.c3 - c.c2) * 3600 - r.dur, who);
  const kind = { totale: 'total', annulaire: 'annular', partielle: 'partial' }[r.kind];
  if (c.kind !== kind) bad.push(`${who}: ${c.kind}, reference ${r.kind}`);
}
console.log(`${ref.length} places; largest differences with the topocentric reference:`);
for (const k of Object.keys(LT)) if (lw[k]) console.log(`  ${k.padEnd(7)} ${lw[k][0].toFixed(3).padStart(8)}  (${lw[k][1]}; tolerance ${LT[k]})`);

// The curves on the map. The central line, the limits of the path and the outlines of the shadow end
// where the Sun is on the horizon: its height at their ends, in degrees. As the shadow is a cone, a
// limit or an outline can fold back just above the horizon: calc.js stops at the fold, up to 0.56°
// (60 km) early. At a limit, the edge of the umbra passes over without going further: at the
// closest, its distance in km. Longitudes stay within 180°. Where the line stays equally far along a
// good length, the nearest point slides along it: 0.15° for how far north of it a place is.
const CT = { 'line end': 0.01, 'limit end': 0.6, 'outline end': 0.6, limit: 0.05, distance: 5, north: 0.15 }, cw = {};
const cnote = (k, v, e) => { if (!cw[k] || Math.abs(v) > Math.abs(cw[k][0])) cw[k] = [v, e]; if (!(Math.abs(v) <= CT[k])) bad.push(`${e} ${k} ${v.toFixed(3)}`); };
const height = (E, p, t) => ECL.local(E, ECL.place(p.lat, p.lon), t).alt / ECL.RAD;
const turned = (E, what, pts) => { if (pts.some(p => p && !(Math.abs(p.lon) <= 180))) bad.push(`${E.date} ${what}: a longitude beyond 180°`); };
let low = 0, lowPartial = 0;
for (const E of list) {
  const l = ECL.lines(E), sp = ECL.span(E);
  for (const k in l) turned(E, k, l[k]);
  turned(E, 'greatest eclipse', [ECL.summary(E)]);
  for (const pen of [true, false]) {
    const s = pen ? sp.pen : sp.umb;
    for (let j = 1; s && j < 12; j++) {
      const t = s[0] + (s[1] - s[0]) * j / 12, o = ECL.edge(E, t, 48, pen), n = o.length;
      turned(E, 'outline', o);
      o.forEach((p, i) => { if (p && (!o[(i + 1) % n] || !o[(i + n - 1) % n])) cnote('outline end', height(E, p, t), `${E.date} ${pen ? 'penumbra' : 'umbra'}`); });
    }
  }
  for (const k of ['north', 'south']) l[k].forEach((p, i) => {
    if (!p) return;
    const end = !l[k][i - 1] || !l[k][i + 1], q = ECL.place(p.lat, p.lon);
    if (end) cnote('limit end', height(E, p, p.t), `${E.date} ${k}`);
    if (!end && i % 30) return;
    const f = t => { const r = ECL.local(E, q, t); return r.m - r.ur; };
    cnote('limit', f(ECL.least(f, p.t - 0.04, p.t + 0.04, 40)) * 6378, `${E.date} ${k}`);
  });
  if (!ECL.summary(E).central) continue;

  // the central line: in one piece, in order, and its true ends, found here again
  const c = l.central.filter(Boolean), first = l.central.indexOf(c[0]);
  if (l.central.slice(first, first + c.length).some(p => !p)) bad.push(`${E.date} the central line is broken`);
  if (c.some((p, i) => i && !(p.t > c[i - 1].t))) bad.push(`${E.date} the central line goes back in time`);
  for (const p of [c[0], c[c.length - 1]]) cnote('line end', height(E, p, p.t), E.date);
  const out = (on, off) => { for (let k = 0; k < 50; k++) { const m = (on + off) / 2; if (ECL.centre(E, m)) on = m; else off = m; } return on; };
  const a = out(E.tm, sp.umb[0] - 0.01), z = out(E.tm, sp.umb[1] + 0.01);

  // the distance to it, and how far north of it: from places all over the Earth and others close to
  // the line, compared with the nearest of 300 points of the axis, then refined (u: the time, slowed
  // down at both ends, where the shadow rushes)
  const on = u => ECL.centre(E, (a + z) / 2 + (z - a) / 2 * Math.sin(u) * (1 - 1e-12)), us = [], at = [];
  for (let j = 0; j <= 300; j++) { us.push((j / 300 - 0.5) * Math.PI); at.push(on(us[j])); }
  const from = [];
  for (let lat = -75; lat <= 75; lat += 30) for (let lon = -180; lon < 180; lon += 60) from.push({ lat, lon: lon + E.i % 60 });
  for (let j = 10; j < 300; j += 40) for (const d of [-2, -0.5, 0.5, 2]) from.push({ lat: Math.max(-89, Math.min(89, at[j].lat + d)), lon: at[j].lon + d });
  for (const q of from) {
    let b = 0, km = Infinity;
    at.forEach((p, j) => { const d = ECL.km(q, p); if (d < km) { km = d; b = j; } });
    const p = on(ECL.least(u => ECL.km(q, on(u)), us[Math.max(0, b - 1)], us[Math.min(300, b + 1)], 40)), n = ECL.nearestOn(q, l.central);
    km = Math.min(km, ECL.km(q, p));
    cnote('distance', n.km - km, `${E.date} from ${q.lat.toFixed(1)}, ${q.lon.toFixed(1)}`);
    if (km < 300) cnote('north', n.north - (q.lat - p.lat), `${E.date} from ${q.lat.toFixed(1)}, ${q.lon.toFixed(1)}`);
  }

  // around the ends of the path, the Sun rises or sets: total or annular is what is seen only if the
  // Sun is up during that phase
  for (const e of [c[0], c[c.length - 1]]) for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) {
    const q = ECL.place(Math.max(-89, Math.min(89, e.lat + 0.4 * dy)), e.lon + 3 * dx), r = ECL.circumstances(E, q);
    if (!r || r.vt === null || r.kind === 'partial') continue;
    let up = false;
    for (let i = 0; i <= 20; i++) if (ECL.local(E, q, r.c2 + (r.c3 - r.c2) * i / 20).alt >= ECL.H0) up = true;
    low++;
    if (!up) lowPartial++;
    if ((r.vkind !== 'partial') !== up) bad.push(`${E.date} ${q.lat.toFixed(2)}, ${q.lon.toFixed(2)}: ${r.vkind} seen, the Sun ${up ? 'up' : 'down'} in the ${r.kind} phase`);
  }
}
console.log('the curves on the map; largest differences:');
for (const k of Object.keys(CT)) console.log(`  ${k.padEnd(11)} ${cw[k][0].toFixed(3).padStart(8)}  (${cw[k][1]}; tolerance ${CT[k]})`);
console.log(`  ${low} places in the path near sunrise or sunset; at ${lowPartial}, the Sun is down in the total or annular phase`);

if (bad.length) { console.log(`${bad.length} problems:\n  ` + bad.join('\n  ')); process.exit(1); }
console.log('everything within tolerance');
