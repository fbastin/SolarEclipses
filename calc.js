// Solar eclipses from their Besselian elements (data/eclipses.js, made by tools/besselian.py).
// Calculations only: app.js draws. It runs in the browser (window.ECL) and in Node (tools/check.js).
//
// The Besselian elements describe the Moon's shadow in the "fundamental plane", through the Earth's
// centre and perpendicular to the shadow axis; unit: the Earth's equatorial radius. Coordinates in
// that plane: ξ (x) towards the east, η (y) towards the north, ζ towards the Sun. t is in hours
// since the eclipse's t0, in Universal Time. Method: Explanatory Supplement to the Astronomical
// Almanac, chapter 11, and J. Meeus, Elements of Solar Eclipses 1951-2200. Heights above sea level
// are left out; refraction only enters sunrise and sunset.
(function (root) {
  'use strict';

  const RAD = Math.PI / 180;
  const F = 0.99664719;                  // polar radius / equatorial radius (WGS 84)
  const KF = 1 / (F * F), E2 = 1 - F * F;
  // The elements use the Moon's mean radius k1 = 0.2725076 Earth radii, as NASA does for the
  // penumbra. For the umbra and the antumbra NASA uses k2 = 0.272281, the radius between the lunar
  // valleys (the sunlight comes through them at the edge of the umbra): l2 then grows by DK.
  const DK = 0.2725076 - 0.272281;
  const H0 = -0.833 * RAD;               // the Sun's centre at sunrise and sunset, with refraction

  const poly = (c, i, t) => c[i] + t * (c[i + 1] + t * (c[i + 2] + t * c[i + 3]));
  const dpoly = (c, i, t) => c[i + 1] + t * (2 * c[i + 2] + 3 * t * c[i + 3]);

  // The eclipses of data/eclipses.js, ready to use: t0 in milliseconds, the times in hours since t0.
  function prepare(list) {
    return list.map((r, i) => ({ i, date: r.date, t0: Date.parse(r.t0), tm: r.tm, saros: r.saros, dt: r.dt,
                                 el: r.el, sky: r.sky, range: [-4, 4] }));
  }

  // The elements at time t, and how fast x, y, d and μ change (per hour).
  function at(E, t) {
    const c = E.el;
    return { t, x: poly(c, 0, t), y: poly(c, 4, t), d: poly(c, 8, t) * RAD, mu: poly(c, 12, t) * RAD,
             l1: poly(c, 16, t), l2: poly(c, 20, t), tf1: c[24], tf2: c[25],
             dx: dpoly(c, 0, t), dy: dpoly(c, 4, t), dd: dpoly(c, 8, t) * RAD, dmu: dpoly(c, 12, t) * RAD };
  }

  // A place: latitude and longitude in degrees (east positive), on the ellipsoid.
  function place(lat, lon) {
    const phi = lat * RAD, u = Math.atan(F * Math.tan(phi));
    return { lat, lon, phi, lam: lon * RAD, rs: F * Math.sin(u), rc: Math.cos(u) };
  }

  // The part of the Sun's disc (radius 1) hidden by the Moon's (radius k), centres s apart.
  function hidden(s, k) {
    if (s >= 1 + k) return 0;
    if (s <= Math.abs(1 - k)) return k < 1 ? k * k : 1;
    const a = Math.acos((s * s + 1 - k * k) / (2 * s));
    const b = Math.acos((s * s + k * k - 1) / (2 * s * k));
    const area = a + k * k * b - 0.5 * Math.sqrt((-s + 1 + k) * (s + 1 - k) * (s - 1 + k) * (s + 1 + k));
    return Math.min(1, Math.max(0, area / Math.PI));
  }

  // The radius of the umbra (total) or of the antumbra (annular) at a point where l2 − ζ tan f2 = L2.
  const umbra = L2 => (L2 + DK < 0 ? { kind: 'total', r: -(L2 + DK) } : { kind: 'annular', r: L2 + DK });

  // The eclipse seen from place p at time t: the Sun and the Moon on the sky, in Sun radii.
  //   sep, k   the distance between the centres and the Moon's radius (the Sun's radius is 1)
  //   pa       where the Moon's centre is from the Sun's: an angle from straight up (the zenith),
  //            counterclockwise as the observer sees it (positive: to the left)
  //   alt, az  the Sun's height above the horizon and its azimuth (from north, through east), radians,
  //            without refraction
  //   mag, hid the magnitude (the part of the Sun's diameter covered; in the total or annular phase,
  //            the ratio of the Moon's diameter to the Sun's) and the part of the Sun's disc hidden
  //   kind     'none', 'partial', 'total' or 'annular'
  function local(E, p, t, b) {
    b = b || at(E, t);
    const sd = Math.sin(b.d), cd = Math.cos(b.d);
    const H = b.mu + p.lam, sH = Math.sin(H), cH = Math.cos(H);
    const xi = p.rc * sH, eta = p.rs * cd - p.rc * cH * sd, zeta = p.rs * sd + p.rc * cH * cd;
    const L1 = b.l1 - zeta * b.tf1, L2 = b.l2 - zeta * b.tf2, U = umbra(L2);
    const u = b.x - xi, v = b.y - eta, m = Math.hypot(u, v);
    const sp = Math.sin(p.phi), cp = Math.cos(p.phi);
    const alt = Math.asin(Math.max(-1, Math.min(1, sp * sd + cp * cd * cH)));
    const az = Math.atan2(sH, cH * sp - Math.tan(b.d) * cp) + Math.PI;
    const q = Math.atan2(sH, Math.tan(p.phi) * cd - sd * cH);      // the parallactic angle
    const half = (L1 + L2) / 2;                                    // the Sun's radius, in the plane
    const sep = m / half, k = (L1 - L2) / (L1 + L2);
    let kind = 'none';
    if (m < L1) kind = m < U.r ? U.kind : 'partial';
    const central = kind === 'total' || kind === 'annular';
    return { t, m, L1, L2, ur: U.r, xi, eta, zeta, alt, az, pa: Math.atan2(u, v) - q, sep, k,
             mag: central ? (L1 - L2 - 2 * DK) / (L1 + L2) : (L1 - m) / (L1 + L2), hid: hidden(sep, k), kind };
  }

  // How far place p is outside the penumbra at time t (negative: inside). Quick, for searching.
  function gap(E, p, t) {
    const c = E.el, d = poly(c, 8, t) * RAD, H = poly(c, 12, t) * RAD + p.lam;
    const sd = Math.sin(d), cd = Math.cos(d), cH = Math.cos(H);
    const zeta = p.rs * sd + p.rc * cH * cd;
    return Math.hypot(poly(c, 0, t) - p.rc * Math.sin(H), poly(c, 4, t) - (p.rs * cd - p.rc * cH * sd)) - (poly(c, 16, t) - zeta * c[24]);
  }

  // A root of f between a and b (f(a) and f(b) of opposite signs), to a hundredth of a second.
  function solve(f, a, b) {
    let fa = f(a);
    for (let i = 0; i < 50 && b - a > 1 / 360000; i++) {
      const c = (a + b) / 2, fc = f(c);
      if ((fc > 0) === (fa > 0)) { a = c; fa = fc; } else b = c;
    }
    return (a + b) / 2;
  }

  // The smallest value of f between a and b (golden section).
  function least(f, a, b, n) {
    const g = (Math.sqrt(5) - 1) / 2;
    let x1 = b - g * (b - a), x2 = a + g * (b - a), f1 = f(x1), f2 = f(x2);
    for (let i = 0; i < (n || 50); i++) {
      if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = b - g * (b - a); f1 = f(x1); }
      else { a = x1; x1 = x2; f1 = f2; x2 = a + g * (b - a); f2 = f(x2); }
    }
    return (a + b) / 2;
  }

  // The eclipse at place p: its contacts (c1 start, c2 and c3 the total or annular phase, c4 end),
  // its maximum, in hours since t0, and the Sun's height at those times. null: no eclipse here.
  // Sunrise and sunset during the eclipse (the Sun's top edge on the horizon, with the usual
  // allowance for refraction, −0.833°) are in rise and set; vt, vmag, vhid and vkind are the best
  // moment that can be seen (the maximum, or sunrise or sunset), with its magnitude, part hidden and
  // kind: 'partial' where the total or annular phase comes with the Sun below the horizon.
  function circumstances(E, p) {
    const lo = E.range[0], hi = E.range[1], step = 1 / 30;
    const f1 = t => gap(E, p, t);
    const c = {};
    let prev = f1(lo);
    for (let t = lo + step; t <= hi + 1e-9; t += step) {
      const cur = f1(t);
      if (prev > 0 && cur <= 0 && c.c1 === undefined) c.c1 = solve(f1, t - step, t);
      if (prev <= 0 && cur > 0) c.c4 = solve(f1, t - step, t);
      prev = cur;
    }
    if (c.c1 === undefined || c.c4 === undefined) return null;
    c.max = least(t => local(E, p, t).m, c.c1, c.c4, 60);
    const r = local(E, p, c.max);
    c.mag = r.mag; c.hid = r.hid; c.kind = r.kind === 'none' ? 'partial' : r.kind;
    if (r.kind === 'total' || r.kind === 'annular') {
      const f2 = t => { const s = local(E, p, t); return s.m - s.ur; };
      c.c2 = solve(f2, Math.max(c.c1, c.max - 0.15), c.max);
      c.c3 = solve(f2, c.max, Math.min(c.c4, c.max + 0.15));
    }
    const fh = t => local(E, p, t).alt - H0;
    c.alts = [c.c1, c.max, c.c4].map(t => local(E, p, t).alt);
    const st = 1 / 60;
    for (let t = c.c1; t < c.c4; t += st) {
      const t2 = Math.min(t + st, c.c4), a1 = fh(t), a2 = fh(t2);
      if (a1 < 0 && a2 >= 0) c.rise = solve(fh, t, t2);
      if (a1 >= 0 && a2 < 0) c.set = solve(fh, t, t2);
    }
    const up = c.alts[1] > H0;
    c.visible = c.alts.some(h => h > H0) || c.rise !== undefined || c.set !== undefined;
    c.vt = up ? c.max : null;
    if (!up && c.visible) {
      const cands = [c.rise, c.set, c.c1, c.c4].filter(t => t !== undefined && fh(t) >= -1e-6);
      let best = null;
      for (const t of cands) { const s = local(E, p, t); if (!best || s.m < best.m) best = s; }
      if (best) c.vt = best.t;
    }
    if (c.vt !== null) { const s = local(E, p, c.vt); c.vmag = Math.max(0, s.mag); c.vhid = s.hid; c.vkind = s.kind === 'none' ? 'partial' : s.kind; }
    return c;
  }

  // The point of the Earth's surface at fundamental-plane coordinates (xi, eta), Sun side, or null.
  function toGeo(b, xi, eta) {
    const c = Math.cos(b.d), s = Math.sin(b.d);
    const A = c * c + KF * s * s, B = 2 * eta * s * c * (KF - 1), C = eta * eta * (s * s + KF * c * c) - (1 - xi * xi);
    const disc = B * B - 4 * A * C;
    if (disc < 0) return null;
    const zeta = (-B + Math.sqrt(disc)) / (2 * A);
    const Z = eta * c + zeta * s, R = zeta * c - eta * s;
    let lon = (Math.atan2(xi, R) - b.mu) / RAD;
    lon -= 360 * Math.round(lon / 360);
    const lat = Math.atan(Math.tan(Math.atan2(Z, Math.hypot(xi, R))) * KF) / RAD;
    return { lat, lon, zeta };
  }

  // The Earth's outline in the fundamental plane is close to the ellipse ξ² + (η/ρ1)² = 1: its
  // radius in the direction of (x, y).
  function outline(b, x, y) {
    const D = Math.hypot(x, y) || 1, rho1 = Math.sqrt(1 - E2 * Math.cos(b.d) ** 2);
    return 1 / Math.hypot(x / D, y / D / rho1);
  }

  // The point of the Earth nearest the shadow axis: where the axis meets the ground, or else the
  // point of the edge of the Earth's disc closest to it (the Sun on the horizon).
  function nearest(b) {
    const g = toGeo(b, b.x, b.y);
    if (g) return g;
    const D = Math.hypot(b.x, b.y), r = outline(b, b.x, b.y) * (1 - 1e-7);
    return toGeo(b, b.x / D * r, b.y / D * r) || { lat: NaN, lon: NaN, zeta: 0 };
  }

  // The curve p(u) on the Earth for u from a to z, every step, up to the very points where it comes onto
  // the Earth and leaves it, at sunrise or at sunset. The last hundreds of km there go by in a tiny part
  // of a step (as the square root of u): four points more, closer and closer to the end. p gives null
  // off the Earth, and so does the list.
  function track(p, a, z, step) {
    const out = [p(a)], n = Math.ceil((z - a) / step - 1e-9);
    for (let i = 1, u = a; i <= n; i++) {
      const v = Math.min(z, a + i * step), was = out[out.length - 1], now = p(v);
      if (!was !== !now) {
        const last = now ? v : u, end = [];
        let on = last, off = now ? u : v;
        for (let k = 0; k < 45; k++) { const m = (on + off) / 2; if (p(m)) on = m; else off = m; }
        for (let k = 0; k < 4; k++) end.push(p(on + (last - on) * (k / 4) ** 2));
        out.push(...(now ? end : end.reverse()));
      }
      out.push(now); u = v;
    }
    return out;
  }

  // The edge of the penumbra (pen) or of the umbra, on the Earth at time t: n points around it, and
  // those where it crosses the edge of the Earth's disc; null where it misses the Earth.
  function edge(E, t, n, pen) {
    const b = at(E, t);
    return track(th => {
      const ct = Math.cos(th), st = Math.sin(th);
      let r = pen ? b.l1 : umbra(b.l2).r, g = null;
      for (let k = 0; k < 3; k++) {
        g = toGeo(b, b.x + r * ct, b.y + r * st);
        if (!g) break;
        r = pen ? b.l1 - g.zeta * b.tf1 : umbra(b.l2 - g.zeta * b.tf2).r;
      }
      return g;
    }, 0, 2 * Math.PI, 2 * Math.PI / n).slice(0, -1);
  }

  // The centre of the shadow on the Earth at time t (where the axis meets the ground), or null.
  function centre(E, t) { const b = at(E, t); return toGeo(b, b.x, b.y); }

  // When the penumbra and the umbra touch the Earth: first and last times (hours since t0); umb is
  // null when the umbra misses the Earth (a partial eclipse).
  function span(E) {
    if (E._span) return E._span;
    const lo = E.range[0], hi = E.range[1];
    const pen = t => { const b = at(E, t); return Math.hypot(b.x, b.y) - outline(b, b.x, b.y) - b.l1; };
    const umb = t => { const b = at(E, t); return Math.hypot(b.x, b.y) - outline(b, b.x, b.y) - umbra(b.l2).r; };
    const find = f => {
      let a = null, z = null, prev = f(lo);
      for (let t = lo + 1 / 60; t <= hi + 1e-9; t += 1 / 60) {
        const cur = f(t);
        if (prev > 0 && cur <= 0 && a === null) a = solve(f, t - 1 / 60, t);
        if (prev <= 0 && cur > 0) z = solve(f, t - 1 / 60, t);
        prev = cur;
      }
      if (a === null && prev > 0) return null;
      return [a === null ? lo : a, z === null ? hi : z];
    };
    E._span = { pen: find(pen), umb: find(umb) };
    return E._span;
  }

  // A point of a limit of the path (side +1 north, −1 south) at time t: the edge of the umbra (or
  // of the penumbra, pen) where it is tangent to its own motion over the ground. null: off the Earth.
  function limitPoint(E, t, side, pen) {
    const b = at(E, t), sd = Math.sin(b.d), cd = Math.cos(b.d);
    // the tangent point in the plane, for a ground at height zeta that moves as it does at (xi, eta)
    const tangent = (xi, eta, zeta) => {
      const vx = b.dx - b.dmu * (zeta * cd - eta * sd), vy = b.dy - (b.dmu * xi * sd - zeta * b.dd);
      const n = Math.hypot(vx, vy) || 1;
      const r = pen ? b.l1 - zeta * b.tf1 : umbra(b.l2 - zeta * b.tf2).r;
      return [b.x - side * vy / n * r, b.y + side * vx / n * r];
    };
    let xi = b.x, eta = b.y, g = null;
    if (pen) {
      let zeta = nearest(b).zeta || 0;
      for (let it = 0; it < 5; it++) {
        [xi, eta] = tangent(xi, eta, zeta);
        g = toGeo(b, xi, eta);
        if (!g) return null;
        zeta = g.zeta;
      }
    } else {
      // zeta by bisection, from the horizon (lo) up: with the Sun low, going from one zeta to the next
      // as above steps off the Earth hundreds of km before the limit does
      let lo = b.y * sd * cd * (1 - KF) / (cd * cd + KF * sd * sd), hi = 1.01;
      const at3 = zeta => { [xi, eta] = [b.x, b.y]; for (let k = 0; k < 3; k++) [xi, eta] = tangent(xi, eta, zeta); };
      for (let it = 0; it < 45; it++) {
        const zeta = (lo + hi) / 2;
        at3(zeta);
        if (xi * xi + (zeta * cd - eta * sd) ** 2 + KF * (eta * cd + zeta * sd) ** 2 < 1) lo = zeta; else hi = zeta;
      }
      at3(lo);
      g = toGeo(b, xi, eta);
    }
    return g && { lat: g.lat, lon: g.lon, t };
  }

  // The lines of the map, every 20 seconds: the northern and southern limits of the path and its
  // central line, and the northern and southern limits of the partial eclipse. null: a gap.
  function lines(E) {
    if (E._lines) return E._lines;
    const s = span(E), out = { north: [], south: [], central: [], penN: [], penS: [] }, step = 1 / 180;
    if (s.umb) {
      const along = p => track(p, s.umb[0], s.umb[1], step);
      out.north = along(t => limitPoint(E, t, 1, false));
      out.south = along(t => limitPoint(E, t, -1, false));
      out.central = along(t => { const c = centre(E, t); return c && { lat: c.lat, lon: c.lon, t }; });
    }
    for (let t = s.pen[0]; t <= s.pen[1] + 1e-9; t += step) {
      out.penN.push(limitPoint(E, t, 1, true));
      out.penS.push(limitPoint(E, t, -1, true));
    }
    E._lines = out;
    return out;
  }

  // The eclipse as a whole: its type (P partial, A annular, T total, H hybrid), whether the axis
  // meets the Earth (central), gamma, and at greatest eclipse: where, the magnitude, the Sun's
  // height, the duration of totality or of the ring (s) and the width of the path (km).
  function summary(E, withWidth) {
    if (E._sum && (!withWidth || E._sum.width !== undefined)) return E._sum;
    const s = span(E), b = at(E, E.tm);
    let type = 'P', central = false;
    if (s.umb) {
      let tot = false, ann = false;
      const n = Math.max(2, Math.ceil((s.umb[1] - s.umb[0]) * 60));
      for (let j = 0; j <= n; j++) {
        const bb = at(E, s.umb[0] + (s.umb[1] - s.umb[0]) * j / n), g = toGeo(bb, bb.x, bb.y);
        if (g) central = true;
        const U = umbra(bb.l2 - (g ? g.zeta : 0) * bb.tf2);
        if (U.kind === 'total') tot = true; else ann = true;
      }
      type = tot && ann ? 'H' : tot ? 'T' : 'A';
    }
    const g = nearest(b), p = place(g.lat, g.lon), r = local(E, p, E.tm, b);
    // NASA's magnitude: the ratio of the diameters on the central line, the part of the Sun's
    // diameter covered elsewhere (more than 1 when a non-central umbra just touches the Earth)
    const out = { type, central, gamma: Math.sign(b.y) * Math.hypot(b.x, b.y), lat: g.lat, lon: g.lon,
                  mag: central ? r.mag : (r.L1 - r.m) / (r.L1 + r.L2), alt: r.alt, dur: null };
    if (type !== 'P' && central) {
      const f2 = t => { const q = local(E, p, t); return q.m - q.ur; };
      if (f2(E.tm) < 0) out.dur = (solve(f2, E.tm, E.tm + 0.15) - solve(f2, E.tm - 0.15, E.tm)) * 3600;
    }
    if (withWidth) {
      // the width across the path on the ground: from greatest eclipse to each limit
      const L = type !== 'P' && central ? lines(E) : null, dn = L && toLine(g, L.north), ds = L && toLine(g, L.south);
      out.width = dn !== null && ds !== null && L ? dn + ds : null;
    }
    E._sum = out;
    return out;
  }

  // A map of the eclipse on a W × H grid of the Earth (rows from 90° N, columns from 180° W, at the
  // centres of the cells), every 2 minutes; four numbers per cell:
  //   the magnitude at maximum eclipse, whether the Sun is up then or not (negative: no eclipse),
  //   1 if the Sun is up at that maximum, else 0,
  //   1 if some of the eclipse can be seen (the Sun up while it is under way), else 0,
  //   0 (unused).
  // Rows r0 to r1 only, if given, into out.
  function magnitudeMap(E, W, H, r0, r1, out) {
    const s = span(E), a = s.pen[0], z = s.pen[1], N = Math.max(8, Math.ceil((z - a) * 30));
    const S = [];
    for (let j = 0; j <= N; j++) {
      const b = at(E, a + (z - a) * j / N);
      S.push([b.x, b.y, Math.sin(b.d), Math.cos(b.d), Math.sin(b.mu), Math.cos(b.mu), b.l1, b.l2, b.tf1, b.tf2]);
    }
    out = out || new Float32Array(4 * W * H);
    const sl = new Float64Array(W), cl = new Float64Array(W);
    for (let i = 0; i < W; i++) { const lam = (-180 + (i + 0.5) * 360 / W) * RAD; sl[i] = Math.sin(lam); cl[i] = Math.cos(lam); }
    const zmin = Math.sin(H0);
    for (let r = r0 || 0; r < (r1 === undefined ? H : r1); r++) {
      const p = place(90 - (r + 0.5) * 180 / H, 0), rs = p.rs, rc = p.rc;
      for (let i = 0; i < W; i++) {
        let best = -9, up = 0, seen = 0;
        for (let j = 0; j <= N; j++) {
          const q = S[j], cH = q[5] * cl[i] - q[4] * sl[i];
          const zeta = rs * q[2] + rc * cH * q[3];
          const xi = rc * (q[4] * cl[i] + q[5] * sl[i]), eta = rs * q[3] - rc * cH * q[2];
          const L1 = q[6] - zeta * q[8], L2 = q[7] - zeta * q[9], dx = q[0] - xi, dy = q[1] - eta;
          const v = (L1 - Math.sqrt(dx * dx + dy * dy)) / (L1 + L2);
          if (v > best) { best = v; up = zeta >= zmin ? 1 : 0; }
          if (v > 0 && zeta >= zmin) seen = 1;
        }
        const k = 4 * (r * W + i);
        out[k] = Math.max(-0.5, best); out[k + 1] = up; out[k + 2] = seen; out[k + 3] = 0;
      }
    }
    return out;
  }

  // The point of a line of points (null: gaps) nearest to point a: its distance (km) and how far north
  // of it a is (degrees of latitude; negative: south). null if the line has no segment. With vectors on
  // the sphere: no longitude to wrap, and as good far from the line as near it.
  function nearestOn(a, pts) {
    const vec = q => { const c = Math.cos(q.lat * RAD); return [c * Math.cos(q.lon * RAD), c * Math.sin(q.lon * RAD), Math.sin(q.lat * RAD)]; };
    const A = vec(a);
    let best = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (!pts[i] || !pts[i + 1]) continue;
      const p = vec(pts[i]), q = vec(pts[i + 1]), x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], l2 = x * x + y * y + z * z;
      const u = l2 ? Math.max(0, Math.min(1, ((A[0] - p[0]) * x + (A[1] - p[1]) * y + (A[2] - p[2]) * z) / l2)) : 0;
      const fx = p[0] + u * x, fy = p[1] + u * y, fz = p[2] + u * z, n = Math.hypot(fx, fy, fz);
      const d = Math.hypot(fx / n - A[0], fy / n - A[1], fz / n - A[2]);
      if (best === null || d < best.d) best = { d, lat: Math.asin(fz / n) / RAD };
    }
    return best && { km: 2 * 6371 * Math.asin(Math.min(1, best.d / 2)), north: a.lat - best.lat };
  }

  // The shortest distance from point a to a line of points, in km; null if the line has no segment.
  function toLine(a, pts) { const n = nearestOn(a, pts); return n && n.km; }

  // The great-circle distance between two points, in km.
  function km(a, b) {
    const p1 = a.lat * RAD, p2 = b.lat * RAD, dl = (b.lon - a.lon) * RAD;
    const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  const ECL = { RAD, KF, H0, prepare, at, place, local, gap, circumstances, toGeo, nearest, edge, centre, span,
                limitPoint, lines, summary, magnitudeMap, nearestOn, toLine, km, hidden, solve, least, umbra };
  if (typeof module !== 'undefined' && module.exports) module.exports = ECL; else root.ECL = ECL;
})(typeof window !== 'undefined' ? window : this);
