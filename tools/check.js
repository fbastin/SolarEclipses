// Checks calc.js and data/eclipses.js against NASA's catalogue (tools/nasa-1901-2100.json, made by
// tools/nasa_catalogue.py), eclipse by eclipse: the same eclipses, the same type and saros series,
// and at greatest eclipse the same time, gamma, magnitude, place, Sun's height, path width and
// duration, within tolerances. Then the circumstances at 34 places (tools/local-reference.json):
// contacts, maximum, magnitude and duration computed from the topocentric positions of the Sun and
// the Moon given by PyEphem, without the Besselian elements.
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
if (bad.length) { console.log(`${bad.length} problems:\n  ` + bad.join('\n  ')); process.exit(1); }
console.log('everything within tolerance');
