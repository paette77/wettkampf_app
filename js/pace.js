/* Pacing: Rad (Teil 1). Schwimmen, Wechsel, Lauf, Gesamtzeit in total.js */
const WIND_DIRS = [['Norden', 0], ['Nordosten', 45], ['Osten', 90], ['Südosten', 135], ['Süden', 180], ['Südwesten', 225], ['Westen', 270], ['Nordwesten', 315]];
const SEG_LENS = [['auto', 'Automatisch'], [250, '250 m'], [500, '500 m'], [1000, '1 km'], [2000, '2 km']];
const fmtN = (n, d = 1) => U.fmtNum((Math.round(n * 10 ** d) / 10 ** d).toFixed(d));

function bikeState(r) {
  r.pace = r.pace || {};
  r.pace.bike = Object.assign({ if: defaultIf(r.bike), strategy: 'terrain', tempC: 20, windSpeed: 0, windFrom: 270, segLen: 'auto', gpx: null, segs: [] }, r.pace.bike);
  return r.pace.bike;
}

function viewPace(r, head) {
  const B = bikeState(r), M = multiState(r), pr = Store.state.profile;
  const mass = (pr.weight || 0) + (pr.bikeMass || 0);

  const options = (list, cur) => list.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`).join('');
  const segRows = () => B.segs.map((s, i) => `<tr>
      <td class="muted small" data-from="${i}"></td>
      <td><input data-si="${i}" data-sf="km" inputmode="decimal" value="${U.esc(U.fmtNum(s.km))}" aria-label="Länge km"></td>
      <td><input data-si="${i}" data-sf="grade" inputmode="text" value="${U.esc(U.fmtNum(s.grade))}" aria-label="Steigung Prozent"></td>
      <td><input data-si="${i}" data-sf="wind" inputmode="text" value="${s.brg != null ? '' : U.esc(U.fmtNum(s.wind || 0))}" ${s.brg != null ? 'disabled placeholder="aus Wind"' : ''} aria-label="Gegenwind km/h"></td>
      <td data-out="${i}" class="small"></td>
      <td><button class="btn ghost" data-sdel="${i}" aria-label="Abschnitt löschen">✕</button></td></tr>`).join('');

  const MH = multiHtml(M, pr, r);
  view.innerHTML = head + MH.pre + `
  <div class="section-title">3 · Rad</div>
  <div class="card stack">
    <div id="pcGpx"></div>
    <div class="grid2">
      <div><label>Abschnittslänge beim GPX-Import</label><select data-b="segLen">${options(SEG_LENS, B.segLen)}</select></div>
      <div style="display:flex;align-items:flex-end;gap:8px"><button class="btn secondary block" id="gpxBtn">GPX importieren</button>
      <button class="btn ghost" id="gpxClear" ${B.segs.length ? '' : 'hidden'}>Entfernen</button></div>
    </div>
    <input type="file" id="gpxFile" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden>
    <details id="segBox" ${B.segs.length && !B.gpx ? 'open' : ''}><summary class="muted">Abschnitte von Hand (${B.segs.length})</summary>
      <div id="segEmpty" ${B.segs.length ? 'hidden' : ''} style="padding:8px 0"><p class="muted small">Ohne Strecke rechnet die App mit einer flachen Strecke. Lege Abschnitte an, wenn du das Profil kennst, etwa aus dem Athletenhandbuch.</p>
        <button class="btn secondary" id="segStart">Abschnitte anlegen</button></div>
      <div id="segTable" ${B.segs.length ? '' : 'hidden'} style="overflow-x:auto"><table class="seg"><thead><tr><th>ab km</th><th>Länge km</th><th>Steigung %</th><th>Gegenwind km/h</th><th>Watt · km/h</th><th></th></tr></thead>
        <tbody id="segBody">${segRows()}</tbody></table>
        <div class="actions"><button class="btn secondary" id="segAdd">+ Abschnitt</button></div>
        <p class="muted small" id="segSum"></p>
        <p class="muted small">Steigung: Minuszeichen für Gefälle. Gegenwind: plus = Gegenwind, minus = Rückenwind (bei GPX-Abschnitten aus der Windrichtung berechnet).</p></div>
    </details>
    <hr style="border:0;border-top:1px solid var(--line);margin:4px 0">
    <div class="grid2">
      ${numField('data-b="if"', 'Ziel-IF (Anteil der FTP)', B.if)}
      <div><label>Zielleistung</label><input id="pcTarget" readonly></div>
    </div>
    <div class="grid2">
      <div><label>Einteilung</label><select data-b="strategy">${options([['terrain', 'Gelände: bergauf mehr, bergab weniger'], ['steady', 'Gleichmäßig: konstante Watt']], B.strategy)}</select></div>
      <div><label>Temperatur (°C)</label><input data-b="tempC" inputmode="text" value="${U.esc(U.fmtNum(B.tempC))}"></div>
    </div>
    <div class="grid2">
      ${numField('data-b="windSpeed"', 'Windgeschwindigkeit (km/h)', B.windSpeed)}
      <div><label>Wind kommt aus</label><select data-b="windFrom">${options(WIND_DIRS.map(([n, d]) => [d, n]), B.windFrom)}</select></div>
    </div>
    <p class="muted small" id="pcAth" style="margin:0"></p>
    <hr style="border:0;border-top:1px solid var(--line);margin:4px 0">
    <div id="pcRes"></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:4px 0">
    <div id="pcChart"></div>
    <p class="muted small" style="margin:0">Graue Fläche = Höhenprofil (gegenüber der Länge stark überhöht, linke Achse), Linie = Wattvorgabe pro Abschnitt (rechte Achse), gestrichelt = Zielleistung.</p>
    <div id="pcMap"></div>
  </div>
  ${MH.post}`;

  const sim = () => {
    const segs = B.segs.length ? B.segs : [{ km: r.bike || 0, grade: 0, wind: 0, brg: null }];
    return simulateBike(segs.filter(s => s.km > 0), {
      ftp: pr.ftp, targetIf: B.if, strategy: B.strategy, mass, cda: pr.cda, crr: pr.crr,
      tempC: B.tempC, windSpeed: B.windSpeed, windFrom: B.windFrom,
    });
  };

  const renderMap = () => {
    const g = B.gpx, el = $('#pcMap');
    if (!g) { el.innerHTML = ''; return; }
    if (!g.track) { el.innerHTML = '<p class="muted small" style="margin:0">Für die Karte die GPX-Datei einmal neu importieren.</p>'; return; }
    const dots = [['#2563eb', 'bergab über 4 %'], ['#60a5fa', 'bergab 1,5–4 %'], ['#94a3b8', 'flach'], ['#fb923c', 'bergauf 1,5–4 %'], ['#dc2626', 'bergauf über 4 %']];
    el.innerHTML = mapSvg(g.track, B.segs, B.windSpeed, B.windFrom) + `<div class="legend">${dots.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>
      <p class="muted small" style="margin:4px 0 0">Zahlen an der Strecke = Kilometer. Der Pfeil unten links zeigt, wohin der Wind weht.</p>`;
  };
  const refreshBike = () => {
    delete B.result;
    const tgt = Math.round(pr.ftp * B.if);
    $('#pcTarget').value = pr.ftp ? `${tgt} W` : 'FTP fehlt';
    $('#pcAth').innerHTML = `Rechnet mit FTP ${pr.ftp} W, ${fmtN(mass)} kg inkl. Rad, CdA ${U.fmtNum(pr.cda)}, Crr ${U.fmtNum(pr.crr)}. <a href="#/profile">Im Profil ändern</a>`;
    if (!(r.bike > 0) && !B.segs.length) { $('#pcRes').innerHTML = '<p class="muted">Trage im Tab „Rennen“ die Raddistanz ein.</p>'; $('#pcChart').innerHTML = ''; return; }
    if (!(pr.ftp > 0) || !(mass > 0)) { $('#pcRes').innerHTML = '<p class="muted">Trage im <a href="#/profile">Profil</a> FTP und Gewicht ein.</p>'; $('#pcChart').innerHTML = ''; return; }
    const o = sim();
    const k = (l, v) => `<div class="kpi"><small>${l}</small><b>${v}</b></div>`;
    $('#pcRes').innerHTML = `<div class="kpis">${k('Radzeit', U.fmtTime(o.time, true))}${k('Ø Tempo', fmtN(o.speed) + ' km/h')}${k('Ø Leistung', Math.round(o.ap) + ' W')}
      ${k('NP (Näherung)', Math.round(o.np) + ' W')}${k('IF', fmtN(o.ifv, 2))}${k('Höhenmeter', '+' + Math.round(o.gain) + ' m')}${k('Arbeit', Math.round(o.kj) + ' kJ')}</div>
      <p class="muted small" style="margin:10px 0 0">Strecke ${fmtN(o.km)} km${B.segs.length ? '' : ' (flach angenommen)'}. Die Rechnung nutzt ein Leistungs-Modell mit Luft-, Roll- und Steigungswiderstand. Sie ist eine Schätzung: Position, Windböen, Kurven und Windschatten fehlen.</p>`;
    $('#pcChart').innerHTML = profileSvg(o.rows, o.target, B.gpx && B.gpx.hasEle ? B.gpx.ele0 : null);
    renderMap();
    r.pace.bike.result = { time: o.time, speed: o.speed, ap: o.ap, np: o.np, ifv: o.ifv, km: o.km, gain: o.gain, kj: o.kj };
    // Tabellenzellen (Watt, Tempo, Start-km)
    let from = 0;
    const rows = B.segs.filter(s => s.km > 0).length === B.segs.length ? o.rows : [];
    B.segs.forEach((s, i) => {
      const f = $(`[data-from="${i}"]`), out = $(`[data-out="${i}"]`);
      if (f) f.textContent = fmtN(from, 2);
      if (out && rows[i]) out.textContent = `${Math.round(rows[i].P)} W · ${fmtN(rows[i].v * 3.6)}`;
      from += s.km;
    });
    const sum = B.segs.reduce((a, s) => a + s.km, 0), sumEl = $('#segSum');
    if (sumEl) sumEl.textContent = `Summe ${fmtN(sum, 2)} km` + (r.bike && Math.abs(sum - r.bike) > r.bike * 0.01 ? ` (Rennen: ${U.fmtNum(r.bike)} km)` : '');
    const g = B.gpx;
    $('#pcGpx').innerHTML = g ? `<div class="spread"><span><b>${U.esc(g.name)}</b><br><span class="muted small">${fmtN(g.total / 1000)} km · +${Math.round(g.gain)} m / −${Math.round(g.loss)} m${g.hasEle ? '' : ' · ohne Höhendaten, flach angenommen'}</span></span></div>`
      + (r.bike && Math.abs(g.total / 1000 - r.bike) > r.bike * 0.05 ? `<p class="muted small" style="margin:6px 0 0">Die GPX-Strecke weicht von der Raddistanz des Rennens (${U.fmtNum(r.bike)} km) ab. <button class="btn ghost" id="setDist">Raddistanz auf ${fmtN(g.total / 1000)} km setzen</button></p>` : '') : '';
    const sd = $('#setDist'); if (sd) sd.onclick = () => { r.bike = Math.round(g.total / 100) / 10; r.preset = 'custom'; Store.save(); toast('Raddistanz angepasst'); refresh(); };
  };

  const mtHost = view;
  const refresh = () => { refreshBike(); multiRender(r, M, mtHost); };
  const mh = multiBind(r, mtHost);
  const change = () => { Store.save(); refresh(); };
  view.oninput = e => {
    const t = e.target; mh(e);
    if (t.dataset.b && t.tagName !== 'SELECT') { B[t.dataset.b] = U.parseNum(t.value); change(); }
    else if (t.dataset.si !== undefined) { B.segs[+t.dataset.si][t.dataset.sf] = U.parseNum(t.value); change(); }
  };
  view.onchange = e => {
    const t = e.target; mh(e);
    if (t.dataset.b && t.tagName === 'SELECT') { const v = t.value; B[t.dataset.b] = t.dataset.b === 'strategy' || t.dataset.b === 'segLen' && v === 'auto' ? v : parseFloat(v); change(); }
  };
  const redrawSegs = () => { $('#segBody').innerHTML = segRows(); $('#segTable').hidden = !B.segs.length; $('#segEmpty').hidden = !!B.segs.length; $('#gpxClear').hidden = !B.segs.length; change(); };
  view.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.sdel !== undefined) { B.segs.splice(+t.dataset.sdel, 1); if (!B.segs.length) B.gpx = null; redrawSegs(); }
  };
  $('#segStart').onclick = () => { B.segs = [{ id: U.uid(), km: r.bike || 10, grade: 0, wind: 0, brg: null }]; B.gpx = null; redrawSegs(); };
  $('#segAdd').onclick = () => { B.segs.push({ id: U.uid(), km: 1, grade: 0, wind: 0, brg: null }); B.gpx = null; redrawSegs(); };
  $('#gpxClear').onclick = () => { if (confirm('Strecke und alle Abschnitte entfernen?')) { B.segs = []; B.gpx = null; redrawSegs(); } };
  $('#gpxBtn').onclick = () => $('#gpxFile').click();
  $('#gpxFile').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const res = parseGpx(await file.text(), B.segLen);
      if (B.segs.length && !confirm('Die vorhandene Strecke wird durch die GPX-Datei ersetzt. Fortfahren?')) return;
      B.segs = res.segs; B.gpx = { name: file.name, total: res.total, gain: res.gain, loss: res.loss, hasEle: res.hasEle, track: res.track, ele0: res.ele0 };
      Store.save(); toast(`${res.segs.length} Abschnitte aus der Strecke erstellt`); viewPace(r, head);
    } catch (err) { alert('GPX-Import fehlgeschlagen: ' + err.message); }
    e.target.value = '';
  };
  refresh();
}
