/* Rad-Pacing: Physikmodell, GPX-Auswertung, Profilgrafik (reine Funktionen, keine DOM-Zugriffe außer parseGpx) */
const BIKE = { g: 9.80665, eta: 0.976, vmax: 18 }; // eta = Wirkungsgrad Antrieb, vmax = Abfahrtsgrenze in m/s (65 km/h)

const airDensity = tC => 101325 / (287.05 * (tC + 273.15));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Standard-Ziel-IF nach Raddistanz (Richtwerte)
function defaultIf(bikeKm) { return bikeKm <= 25 ? 0.90 : bikeKm <= 45 ? 0.85 : bikeKm <= 100 ? 0.78 : 0.70; }

// Gegenwind (km/h, + = Gegenwind) für einen Abschnitt: aus Wind und Fahrtrichtung (GPX) oder von Hand
function headwindKmh(seg, windSpeed, windFrom) {
  return seg.brg != null ? windSpeed * Math.cos((windFrom - seg.brg) * Math.PI / 180) : (seg.wind || 0);
}

// Geschwindigkeit (m/s) aus Leistung am Pedal, Steigung (%) und Gegenwind (m/s): Leistungsbilanz per Bisektion
function solveSpeed(P, grade, vw, m, cda, crr, rho) {
  const th = Math.atan(grade / 100), froll = crr * m * BIKE.g * Math.cos(th), fgrav = m * BIKE.g * Math.sin(th);
  const w = BIKE.eta * P;
  const f = v => v * (froll + fgrav + 0.5 * rho * cda * (v + vw) * Math.abs(v + vw)) - w;
  let lo = 0.5, hi = 40;
  if (f(lo) >= 0) return { v: lo, P };              // zu wenig Leistung für diese Steigung
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; f(mid) > 0 ? (hi = mid) : (lo = mid); }
  let v = (lo + hi) / 2;
  if (v > BIKE.vmax) { // Abfahrt: Tempo begrenzt, es wird nur die dafür nötige Leistung getreten
    v = BIKE.vmax;
    P = Math.max(0, v * (froll + fgrav + 0.5 * rho * cda * (v + vw) * Math.abs(v + vw)) / BIKE.eta);
  }
  return { v, P };
}

// Rad-Simulation über alle Abschnitte.
// o = { ftp, targetIf, strategy: 'steady'|'terrain', mass, cda, crr, tempC, windSpeed, windFrom }
function simulateBike(segs, o) {
  const Pt = o.ftp * o.targetIf, rho = airDensity(o.tempC);
  const run = s => {
    const rows = segs.map(sg => {
      const f = o.strategy === 'terrain' ? clamp(1 + 0.05 * sg.grade, 0.7, 1.15) : 1;
      const hw = headwindKmh(sg, o.windSpeed, o.windFrom);
      const sol = solveSpeed(Pt * s * f, sg.grade, hw / 3.6, o.mass, o.cda, o.crr, rho);
      return { km: sg.km, grade: sg.grade, wind: hw, P: sol.P, v: sol.v, t: sg.km * 1000 / sol.v };
    });
    const T = rows.reduce((a, r) => a + r.t, 0);
    const np = Math.pow(rows.reduce((a, r) => a + Math.pow(r.P, 4) * r.t, 0) / (T || 1), 0.25);
    return { rows, T, np };
  };
  let s = 1, res = run(1);
  if (o.strategy === 'terrain') { // Skalierung so, dass die normalisierte Leistung dem Ziel entspricht
    let lo = 0.5, hi = 1.6;
    for (let i = 0; i < 40; i++) { s = (lo + hi) / 2; res = run(s); res.np > Pt ? (hi = s) : (lo = s); }
    res = run(s);
  }
  const { rows, T, np } = res, km = rows.reduce((a, r) => a + r.km, 0);
  return {
    rows, time: T, km, speed: T ? km * 1000 / T * 3.6 : 0,
    ap: T ? rows.reduce((a, r) => a + r.P * r.t, 0) / T : 0, np, ifv: o.ftp ? np / o.ftp : 0, target: Pt,
    kj: rows.reduce((a, r) => a + r.P * r.t, 0) / 1000,
    gain: segs.reduce((a, g) => a + Math.max(0, g.grade) * g.km * 10, 0),
    loss: segs.reduce((a, g) => a + Math.max(0, -g.grade) * g.km * 10, 0),
  };
}

/* ---------- GPX ---------- */
function haversine(a, b) {
  const R = 6371000, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const rad = Math.PI / 180, dLon = (b.lon - a.lon) * rad;
  const y = Math.sin(dLon) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dLon);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

// segLenM = Abschnittslänge in Metern oder 'auto'
function parseGpx(text, segLenM) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Die Datei ist keine gültige GPX-Datei.');
  let nodes = [...doc.getElementsByTagName('trkpt')];
  if (nodes.length < 2) nodes = [...doc.getElementsByTagName('rtept')];
  let pts = nodes.map(n => {
    const e = n.getElementsByTagName('ele')[0];
    return { lat: parseFloat(n.getAttribute('lat')), lon: parseFloat(n.getAttribute('lon')), ele: e ? parseFloat(e.textContent) : NaN };
  }).filter(p => isFinite(p.lat) && isFinite(p.lon));
  if (pts.length < 2) throw new Error('Keine Streckenpunkte in der Datei gefunden.');
  const hasEle = pts.filter(p => isFinite(p.ele)).length > pts.length * 0.5;
  let last = hasEle ? pts.find(p => isFinite(p.ele)).ele : 0;
  pts.forEach(p => { if (isFinite(p.ele)) last = p.ele; else p.ele = last; if (!hasEle) p.ele = 0; });

  // Strecke über Entfernung, doppelte Punkte entfernen
  const d = [0], P = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const seg = haversine(P[P.length - 1], pts[i]);
    if (seg < 0.5) continue;
    d.push(d[d.length - 1] + seg); P.push(pts[i]);
  }
  const total = d[d.length - 1];
  if (P.length < 2 || total < 200) throw new Error('Die Strecke ist zu kurz.');

  // Raster alle 25 m, Höhe über ±100 m geglättet (GPS-Höhen rauschen)
  const step = 25, gd = [];
  for (let x = 0; x < total; x += step) gd.push(x);
  gd.push(total);
  const gl = [], go = [], ge = [];
  let j = 0;
  for (const x of gd) {
    while (j < d.length - 2 && d[j + 1] < x) j++;
    const f = (x - d[j]) / ((d[j + 1] - d[j]) || 1), A = P[j], B = P[j + 1];
    gl.push(A.lat + (B.lat - A.lat) * f); go.push(A.lon + (B.lon - A.lon) * f); ge.push(A.ele + (B.ele - A.ele) * f);
  }
  const W = 4, se = ge.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - W); k <= Math.min(ge.length - 1, i + W); k++) { s += ge[k]; n++; } return s / n; });
  let gain = 0, loss = 0;
  for (let i = 1; i < se.length; i++) { const dz = se[i] - se[i - 1]; dz > 0 ? (gain += dz) : (loss -= dz); }

  const at = (arr, x) => { const q = Math.min(arr.length - 1, x / step), i = Math.floor(q); return i >= arr.length - 1 ? arr[arr.length - 1] : arr[i] + (arr[i + 1] - arr[i]) * (q - i); };
  const Lm = segLenM === 'auto' || !segLenM ? (total <= 25000 ? 500 : total <= 100000 ? 1000 : 2000) : segLenM;
  const n = Math.max(1, Math.round(total / Lm)), len = total / n, segs = [];
  for (let i = 0; i < n; i++) {
    const s = i * len, e = (i + 1) * len;
    const grade = hasEle ? (at(se, e) - at(se, s)) / len * 100 : 0;
    segs.push({
      id: U.uid(), km: Math.round(len) / 1000, grade: Math.round(grade * 10) / 10, wind: 0,
      brg: Math.round(bearing({ lat: at(gl, s), lon: at(go, s) }, { lat: at(gl, e), lon: at(go, e) })),
    });
  }
  // Höhenmeter aus den Abschnitten (gleiche Basis wie die Rechnung, weniger GPS-Rauschen als Punkt für Punkt)
  gain = segs.reduce((a, s) => a + Math.max(0, s.grade) * s.km * 10, 0);
  loss = segs.reduce((a, s) => a + Math.max(0, -s.grade) * s.km * 10, 0);
  // Vereinfachte Spur für die Karte (höchstens ca. 1500 Punkte): [Breite, Länge, Entfernung in m]
  const kstep = Math.max(1, Math.ceil(gd.length / 1500)), track = [];
  const pt = i => [+gl[i].toFixed(5), +go[i].toFixed(5), Math.round(gd[i])];
  for (let i = 0; i < gd.length; i += kstep) track.push(pt(i));
  if ((gd.length - 1) % kstep) track.push(pt(gd.length - 1));
  return { segs, total, gain, loss, hasEle, track, ele0: Math.round(se[0]) };
}

/* ---------- Profilgrafik (SVG) ---------- */
const niceStep = (span, maxTicks, steps) => steps.find(st => span / st <= maxTicks) || steps[steps.length - 1];

// ele0 = Starthöhe in m ü. NN (aus GPX) oder null (dann relative Höhe)
function profileSvg(rows, target, ele0) {
  const total = rows.reduce((a, r) => a + r.km, 0);
  if (!total) return '';
  const W = 520, H = 260, L = 46, R = 46, T = 10, B = 46, pw = W - L - R, ph = H - T - B;
  let e = 0, minE = 0, maxE = 0, km = 0; const pts = [[0, 0]], x = k => L + k / total * pw;
  rows.forEach(r => { km += r.km; e += r.grade * r.km * 10; pts.push([km, e]); minE = Math.min(minE, e); maxE = Math.max(maxE, e); });
  // Mindestens 300 m Höhenspanne im Bild: flache Strecken sehen flach aus, nicht wie Hochgebirge.
  // Unten das Höhenprofil (60 % der Höhe), darüber getrennt die Wattlinie.
  const range = Math.max(300, maxE - minE), sc = ph * 0.6 / range, y = v => T + ph - (v - minE) * sc;
  const line = pts.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ');
  const area = `${x(0)},${T + ph} ${line} ${x(total).toFixed(1)},${T + ph}`;
  const pmax = Math.max(target * 1.3, ...rows.map(r => r.P)) || 1, bandH = ph * 0.38, py = p => T + bandH - p / pmax * bandH;
  let k0 = 0, stair = '';
  rows.forEach((r, i) => { const xa = x(k0).toFixed(1), xb = x(k0 + r.km).toFixed(1); stair += `${i ? 'L' : 'M'}${xa},${py(r.P).toFixed(1)}L${xb},${py(r.P).toFixed(1)}`; k0 += r.km; });

  const txt = (xx, yy, s, extra = '') => `<text x="${xx}" y="${yy}" font-size="12" fill="var(--muted)" ${extra}>${s}</text>`;
  // X-Achse
  const stepKm = total <= 30 ? 5 : total <= 80 ? 10 : total <= 160 ? 20 : 40;
  let xt = '';
  for (let t = 0; t <= total + 0.001; t += stepKm) xt += `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${T + ph}" y2="${T + ph + 4}" stroke="var(--muted)"/>` + txt(x(t).toFixed(1), T + ph + 18, t, 'text-anchor="middle"');
  // Y-Achse links: Höhe
  const base = (ele0 == null ? 0 : ele0) + minE, span = range, hs = niceStep(span, 4, [25, 50, 100, 200, 500]);
  let yt = '';
  for (let v = Math.ceil(base / hs) * hs; v <= base + span - 1; v += hs) {
    const yy = y(v - (ele0 == null ? 0 : ele0)).toFixed(1);
    yt += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--muted)" stroke-opacity=".25" stroke-dasharray="2 4"/>` + txt(L - 6, +yy + 4, v, 'text-anchor="end"');
  }
  // Y-Achse rechts: Leistung
  const ws = niceStep(pmax, 3, [50, 100, 200, 250]);
  let wt = '';
  for (let p = ws; p <= pmax; p += ws) wt += txt(W - R + 6, py(p) + 4, p, 'fill="var(--accent)"');
  const midEl = T + ph - ph * 0.3, midW = T + bandH / 2;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Höhenprofil und Wattvorgabe">
    ${yt}<polygon points="${area}" fill="var(--muted)" fill-opacity=".22"/><polyline points="${line}" fill="none" stroke="var(--muted)" stroke-width="1.5"/>
    <line x1="${L}" x2="${W - R}" y1="${py(target).toFixed(1)}" y2="${py(target).toFixed(1)}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="4 4" opacity=".6"/>
    <path d="${stair}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
    <line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" stroke="var(--muted)"/><line x1="${L}" x2="${L}" y1="${T}" y2="${T + ph}" stroke="var(--muted)" stroke-opacity=".5"/>
    ${xt}${wt}
    ${txt(L + pw / 2, H - 6, 'Strecke (km)', 'text-anchor="middle"')}
    ${txt(12, midEl, ele0 == null ? 'Höhe relativ (m)' : 'Höhe (m ü. NN)', `text-anchor="middle" transform="rotate(-90 12 ${midEl})"`)}
    ${txt(W - 8, midW, 'Leistung (W)', `text-anchor="middle" fill="var(--accent)" transform="rotate(90 ${W - 8} ${midW})"`)}</svg>`;
}

/* ---------- Streckenkarte (SVG aus der GPX-Spur, ohne Kartenkacheln: offline und ohne Datenabruf) ---------- */
const GRADE_COLORS = [[-4, '#2563eb'], [-1.5, '#60a5fa'], [1.5, '#94a3b8'], [4, '#fb923c'], [Infinity, '#dc2626']];
const gradeColor = g => GRADE_COLORS.find(([lim]) => g < lim)[1];

function mapSvg(track, segs, windSpeed, windFrom) {
  if (!track || track.length < 2) return '';
  const lat0 = track.reduce((a, p) => a + p[0], 0) / track.length, kx = Math.cos(lat0 * Math.PI / 180);
  const P = track.map(p => ({ x: p[1] * kx, y: -p[0], d: p[2] }));
  const xs = P.map(p => p.x), ys = P.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 520, pad = 30, maxH = 380, bw = Math.max(x1 - x0, 1e-6), bh = Math.max(y1 - y0, 1e-6);
  const s = Math.min((W - 2 * pad) / bw, (maxH - 2 * pad) / bh), H = Math.max(180, Math.round(bh * s + 2 * pad));
  const ox = (W - bw * s) / 2, oy = (H - bh * s) / 2;
  const X = p => (ox + (p.x - x0) * s).toFixed(1), Y = p => (oy + (p.y - y0) * s).toFixed(1), xy = p => X(p) + ',' + Y(p);
  const total = P[P.length - 1].d || 1;
  const at = d => { // Punkt in Entfernung d (m) entlang der Spur
    let i = P.findIndex(p => p.d >= d); if (i <= 0) return P[Math.max(0, i)];
    const a = P[i - 1], b = P[i], f = (d - a.d) / ((b.d - a.d) || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  // Abschnittsweise nach Steigung eingefärbt, darunter eine helle Kontur
  const halo = `<polyline points="${P.map(xy).join(' ')}" fill="none" stroke="var(--surface)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>`;
  let s0 = 0, lines = '';
  const segTotal = segs.reduce((a, g) => a + g.km, 0) * 1000 || total, fac = total / segTotal;
  segs.forEach(g => {
    const a = s0 * fac, b = (s0 + g.km * 1000) * fac; s0 += g.km * 1000;
    const pts = [at(a), ...P.filter(p => p.d > a && p.d < b), at(b)];
    lines += `<polyline points="${pts.map(xy).join(' ')}" fill="none" stroke="${gradeColor(g.grade)}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  const kmStep = total <= 40000 ? 5 : total <= 100000 ? 10 : 20;
  let marks = '';
  for (let d = kmStep * 1000; d < total - kmStep * 500; d += kmStep * 1000) {
    const p = at(d);
    marks += `<circle cx="${X(p)}" cy="${Y(p)}" r="3" fill="var(--surface)" stroke="var(--text)" stroke-width="1.2"/><text x="${+X(p) + 6}" y="${+Y(p) - 6}" font-size="12" fill="var(--text)">${d / 1000}</text>`;
  }
  const a = P[0], b = P[P.length - 1], loop = Math.hypot(a.x - b.x, a.y - b.y) * s < 14;
  const dot = (p, c, label, dx = 8, dy = -8) => `<circle cx="${X(p)}" cy="${Y(p)}" r="6" fill="${c}" stroke="var(--surface)" stroke-width="2"/><text x="${+X(p) + dx}" y="${+Y(p) + dy}" font-size="13" font-weight="700" fill="var(--text)">${label}</text>`;
  const ends = loop ? dot(a, '#16a34a', 'Start/Ziel') : dot(a, '#16a34a', 'Start') + dot(b, '#dc2626', 'Ziel');
  const arrow = (cx, cy, deg, label) => `<g transform="translate(${cx} ${cy}) rotate(${deg})"><path d="M0 -16 L7 -2 L2 -2 L2 14 L-2 14 L-2 -2 L-7 -2 Z" fill="var(--text)" fill-opacity=".75"/></g>${label}`;
  const north = arrow(W - 24, 36, 0, `<text x="${W - 24}" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">N</text>`);
  const wind = windSpeed > 0 ? arrow(34, H - 34, (windFrom + 180) % 360, `<text x="14" y="${H - 8}" font-size="12" fill="var(--accent)">Wind ${U.fmtNum(windSpeed)} km/h</text>`).replace('var(--text)" fill-opacity=".75"', 'var(--accent)"') : '';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Streckenkarte">${halo}${lines}${marks}${ends}${north}${wind}</svg>`;
}
