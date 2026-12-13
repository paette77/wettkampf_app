/* Pacing Teil 2: Schwimmen, Wechsel, Lauf, Gesamtzeit und Zielzeit-Abgleich */
const MULTI_DEFAULTS = {
  short: { t1: 90, t2: 60, brick: 2, fade: 0 },
  mid: { t1: 150, t2: 90, brick: 3, fade: 4 },
  long: { t1: 240, t2: 150, brick: 5, fade: 8 },
};

function multiState(r) {
  r.pace = r.pace || {};
  const d = MULTI_DEFAULTS[raceClass(r)] || MULTI_DEFAULTS.mid;
  r.pace.multi = Object.assign({ neo: true, swimPace: '', t1: U.fmtTime(d.t1), t2: U.fmtTime(d.t2), runPace: '', brick: d.brick, fade: d.fade, runGain: 0, runLoss: 0, gpx: null, segs: [] }, r.pace.multi);
  return r.pace.multi;
}

// Zeiten in Sekunden; null, wenn noch Angaben fehlen
function multiTimes(r, M, bikeSec) {
  const pr = Store.state.profile;
  const swimP = U.parseTime(M.swimPace) || U.parseTime(pr.swimPace);
  const runP = U.parseTime(M.runPace) || U.parseTime(pr.runPace);
  const swim = r.swim > 0 && swimP ? r.swim / 100 * swimP * (M.neo ? 0.96 : 1) : 0;
  const t1 = U.parseTime(M.t1), t2 = U.parseTime(M.t2);
  const pBar = runP * (1 + (M.brick || 0) / 100);
  const terrain = Math.max(0, (M.runGain || 0) * 0.5 - (M.runLoss || 0) * 0.15);
  const run = r.run > 0 && runP ? r.run * pBar + terrain : 0;
  const bike = bikeSec || 0;
  return { swim, t1, bike, t2, run, runP, swimP, pBar, total: swim + t1 + bike + t2 + run };
}

// Laufzeit eines Streckenstücks [a,b] km bei linear abfallender Pace (Mittelwert bleibt erhalten)
function runSplitSec(avgPace, fadePct, L, a, b) {
  const f = (fadePct || 0) / 100;
  return avgPace * ((b - a) + f * ((b * b - a * a) / (2 * L) - 0.5 * (b - a)));
}

function multiHtml(M, pr, r) {
  const d = MULTI_DEFAULTS[raceClass(r)] || MULTI_DEFAULTS.mid;
  const pre = `
  <div class="section-title">1 · Schwimmen</div>
  <div class="card stack">
    <div class="grid2">
      <div><label>Pace min:s / 100 m</label><input data-m="swimPace" inputmode="numeric" value="${U.esc(M.swimPace)}" placeholder="${U.esc(pr.swimPace)} (Profil)"></div>
      <div><label>Neoprenanzug</label><select data-m="neo"><option value="1" ${M.neo ? 'selected' : ''}>Ja (ca. 4 % schneller)</option><option value="0" ${M.neo ? '' : 'selected'}>Nein</option></select></div>
    </div>
    <p class="muted small" style="margin:0" id="mtSwim"></p>
  </div>
  <div class="section-title">2 · Wechsel T1</div>
  <div class="card stack">
    <div><label>T1 Schwimmen → Rad (m:ss)</label><input data-m="t1" inputmode="numeric" value="${U.esc(M.t1)}"></div>
    <p class="muted small" style="margin:0">Richtwert für diese Distanz: ${U.fmtTime(d.t1)}. Lange Wege zur Wechselzone oder Neo ausziehen kosten mehr.</p>
  </div>`;
  const post = `
  <div class="section-title">4 · Wechsel T2</div>
  <div class="card stack">
    <div><label>T2 Rad → Lauf (m:ss)</label><input data-m="t2" inputmode="numeric" value="${U.esc(M.t2)}"></div>
    <p class="muted small" style="margin:0">Richtwert für diese Distanz: ${U.fmtTime(d.t2)}.</p>
  </div>
  <div class="section-title">5 · Lauf</div>
  <div class="card stack">
    <div class="grid2">
      <div><label>Pace min:s / km (frisch, flach)</label><input data-m="runPace" inputmode="numeric" value="${U.esc(M.runPace)}" placeholder="${U.esc(pr.runPace)} (Profil)"></div>
      <div>${numField('data-m="brick"', 'Abzug nach dem Rad (%)', M.brick)}</div>
    </div>
    <div class="grid2">
      ${numField('data-m="fade"', 'Pace-Abfall Start → Ziel (%)', M.fade)}
      <div></div>
    </div>
    <div class="grid2">
      ${numField('data-m="runGain"', 'Höhenmeter bergauf (m)', Math.round(M.runGain))}
      ${numField('data-m="runLoss"', 'Höhenmeter bergab (m)', Math.round(M.runLoss))}
    </div>
    <p class="muted small" style="margin:0">Richtwerte: Abzug nach dem Rad ${d.brick} %, Pace-Abfall ${d.fade} %. Die Ø-Pace bleibt gleich, der Abfall verteilt sie nur: vorne schneller, hinten langsamer. Mit GPX werden die Höhenmeter automatisch übernommen. Höhenmeter kosten ca. 0,5 s je Meter bergauf, bergab bringt ca. 0,15 s je Meter zurück.</p>
    <div id="mtGpx"></div>
    <div style="display:flex;gap:8px"><button class="btn secondary block" id="mtGpxBtn">GPX der Laufstrecke laden</button><button class="btn ghost" id="mtGpxClear" ${M.gpx ? '' : 'hidden'}>Entfernen</button></div>
    <input type="file" id="mtGpxFile" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden>
    <div id="mtRun"></div>
  </div>

  <div class="section-title">Gesamtzeit</div>
  <div class="card" id="mtTotal"></div>`;
  return { pre, post };
}

function multiRender(r, M, host) {
  const pr = Store.state.profile;
  const bikeSec = r.pace.bike && r.pace.bike.result ? r.pace.bike.result.time : 0;
  const T = multiTimes(r, M, bikeSec);
  const k = (l, v) => `<div class="kpi"><small>${l}</small><b>${v}</b></div>`;
  const q = s => host.querySelector(s);

  q('#mtSwim').textContent = T.swim ? `${U.fmtNum(r.swim)} m in ${U.fmtTime(T.swim)} (Ø ${U.fmtTime(T.swim / r.swim * 100)} / 100 m)` : 'Trage Schwimmdistanz im Tab „Rennen“ und die Pace im Profil ein.';

  if (T.run) {
    const L = r.run, step = L <= 10.5 ? 1 : 5, avg = T.run / L;
    let rows = '';
    for (let a = 0; a < L - 1e-6; a += step) {
      const b = Math.min(a + step, L), sec = runSplitSec(avg, M.fade, L, a, b);
      rows += `<tr><td>${U.fmtNum(Math.round(a * 10) / 10)}–${U.fmtNum(Math.round(b * 10) / 10)} km</td><td>${U.fmtTime(sec / (b - a))} / km</td><td>${U.fmtTime(sec)}</td></tr>`;
    }
    q('#mtRun').innerHTML = `<div class="kpis">${k('Laufzeit', U.fmtTime(T.run, true))}${k('Ø Pace', U.fmtTime(avg) + ' / km')}${k('Start-Pace', U.fmtTime(avg * (1 - (M.fade || 0) / 200)))}${k('Ziel-Pace', U.fmtTime(avg * (1 + (M.fade || 0) / 200)))}</div>
      <div style="overflow-x:auto;margin-top:8px"><table class="seg"><thead><tr><th>Abschnitt</th><th>Pace</th><th>Zeit</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  } else q('#mtRun').innerHTML = '<p class="muted small" style="margin:0">Trage Laufdistanz im Tab „Rennen“ und die Lauf-Pace im Profil ein.</p>';

  const tot = q('#mtTotal');
  if (!T.total || !T.bike) {
    tot.innerHTML = `<p class="muted">Für die Gesamtzeit fehlen noch Angaben${T.bike ? '' : ': Rad-Pacing (FTP, Raddistanz)'}.</p>`;
    delete r.pace.result; return;
  }
  const goal = U.parseTime(r.goal);
  const parts = [['Schwimmen', T.swim, '#38bdf8'], ['T1', T.t1, '#94a3b8'], ['Rad', T.bike, '#f59e0b'], ['T2', T.t2, '#64748b'], ['Lauf', T.run, '#22c55e']];
  const bar = `<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:10px 0 6px">${parts.map(([n, s, c]) => `<div style="flex:${Math.max(s, 1)};background:${c}" title="${n}"></div>`).join('')}</div>
    <div class="legend">${parts.map(([n, s, c]) => `<span><i style="background:${c}"></i>${n} ${U.fmtTime(s, s >= 3600)} (${Math.round(s / T.total * 100)} %)</span>`).join('')}</div>`;
  let cmp = '<p class="muted small" style="margin:10px 0 0">Keine Zielzeit eingetragen (Tab „Rennen“). Mit einer Zielzeit vergleicht die App sie mit dieser Rechnung.</p>';
  if (goal) {
    const diff = T.total - goal, need = r.run > 0 ? (goal - T.swim - T.t1 - T.bike - T.t2 - (T.run - r.run * T.pBar)) / r.run : 0;
    cmp = `<div class="card" style="margin:12px 0 0;border-color:${diff <= 0 ? '#16a34a' : '#dc2626'}"><b>${diff <= 0 ? `Zielzeit ${U.fmtTime(goal, true)} erreichbar: ${U.fmtTime(-diff)} Reserve` : `Zielzeit ${U.fmtTime(goal, true)} verfehlt um ${U.fmtTime(diff)}`}</b>
      <p class="muted small" style="margin:6px 0 0">${diff <= 0 ? 'Mit diesen Annahmen reicht die Rechnung für dein Ziel.' : `Ausgleich über den Lauf: Ø ${U.fmtTime(need)} / km statt ${U.fmtTime(T.pBar)} nötig (inkl. Abzug nach dem Rad). Alternativ mehr Rad-IF, schnellere Wechsel oder Zielzeit anpassen.`}</p></div>`;
  }
  tot.innerHTML = `<div class="kpis">${k('Gesamtzeit', U.fmtTime(T.total, true))}${k('Ziel', goal ? U.fmtTime(goal, true) : '–')}${k('Ankunft', clockOf(startMinutes(r) + T.total / 60))}</div>${bar}${cmp}
    <p class="muted small" style="margin:10px 0 0">Eine Schätzung auf Basis deiner Angaben. Die Zeiten fließen in den Rennverlauf im Tab „Rennplan“.</p>`;
  r.pace.result = { swim: T.swim, t1: T.t1, bike: T.bike, t2: T.t2, run: T.run, total: T.total };
}

function multiGpxRender(r, M, host) {
  const g = M.gpx, el = host.querySelector('#mtGpx');
  host.querySelector('#mtGpxClear').hidden = !g;
  if (!g) { el.innerHTML = ''; return; }
  const dots = [['#2563eb', 'bergab über 4 %'], ['#60a5fa', 'bergab 1,5–4 %'], ['#94a3b8', 'flach'], ['#fb923c', 'bergauf 1,5–4 %'], ['#dc2626', 'bergauf über 4 %']];
  const diff = r.run > 0 && Math.abs(g.total / 1000 - r.run) > r.run * 0.05;
  el.innerHTML = `<div><b>${U.esc(g.name)}</b><br><span class="muted small">${U.fmtNum(Math.round(g.total / 100) / 10)} km · +${Math.round(g.gain)} m / −${Math.round(g.loss)} m${g.hasEle ? '' : ' · ohne Höhendaten'}</span></div>`
    + (diff ? `<p class="muted small" style="margin:6px 0 0">Die GPX-Strecke weicht von der Laufdistanz des Rennens (${U.fmtNum(r.run)} km) ab. <button class="btn ghost" id="mtSetDist">Laufdistanz auf ${U.fmtNum(Math.round(g.total / 100) / 10)} km setzen</button></p>` : '')
    + (g.track ? mapSvg(g.track, M.segs, 0, 0) + `<div class="legend">${dots.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>` : '');
  const sd = el.querySelector('#mtSetDist');
  if (sd) sd.onclick = () => { r.run = Math.round(g.total / 100) / 10; r.preset = 'custom'; Store.save(); toast('Laufdistanz angepasst'); multiRender(r, M, host); multiGpxRender(r, M, host); };
}

function multiBind(r, host, onChange) {
  const M = multiState(r);
  multiGpxRender(r, M, host);
  const setGain = () => { host.querySelector('[data-m="runGain"]').value = U.fmtNum(Math.round(M.runGain)); host.querySelector('[data-m="runLoss"]').value = U.fmtNum(Math.round(M.runLoss)); };
  host.querySelector('#mtGpxBtn').onclick = () => host.querySelector('#mtGpxFile').click();
  host.querySelector('#mtGpxClear').onclick = () => { if (!confirm('Laufstrecke entfernen? Die Höhenmeter bleiben stehen.')) return; M.gpx = null; M.segs = []; Store.save(); multiGpxRender(r, M, host); };
  host.querySelector('#mtGpxFile').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const res = parseGpx(await file.text(), 'auto');
      M.segs = res.segs; M.gpx = { name: file.name, total: res.total, gain: res.gain, loss: res.loss, hasEle: res.hasEle, track: res.track };
      if (res.hasEle) { M.runGain = res.gain; M.runLoss = res.loss; setGain(); }
      Store.save(); toast('Laufstrecke geladen'); multiGpxRender(r, M, host); multiRender(r, M, host); if (onChange) onChange();
    } catch (err) { alert('GPX-Import fehlgeschlagen: ' + err.message); }
    e.target.value = '';
  };
  return e => {
    const t = e.target, f = t.dataset.m; if (!f) return;
    if (f === 'neo') M.neo = t.value === '1';
    else if (['swimPace', 't1', 't2', 'runPace'].includes(f)) M[f] = t.value.trim();
    else M[f] = U.parseNum(t.value);
    Store.save(); multiRender(r, M, host); if (onChange) onChange();
  };
}
