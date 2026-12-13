/* Rennplan: Zeitplan rückwärts ab Startzeit, Taktik-Notizen */

// m = Minuten vor dem Start (über Mitternacht möglich, z. B. Vortag)
function planTemplate(r) {
  const c = raceClass(r);
  const e = (m, t) => ({ id: U.uid(), m, t });
  const day = c === 'short' ? [] : [e(840, 'Abendessen, kohlenhydratreich'), e(600, 'Rad, Beutel und Kleidung bereitlegen, ins Bett')];
  const set = {
    short: [e(150, 'Aufstehen'), e(135, 'Frühstück'), e(75, 'Anreise und Parken'), e(60, 'Check-in, Rad in die Wechselzone'),
      e(40, 'Wechselzone prüfen, Toilette'), e(25, 'Warm-up'), e(15, 'Neopren an, Einschwimmen'), e(5, 'Startaufstellung, Gel')],
    mid: [e(240, 'Aufstehen'), e(210, 'Frühstück'), e(120, 'Anreise und Parken'), e(100, 'Check-in, Reifendruck, Flaschen am Rad'),
      e(60, 'Wechselbeutel und Wechselzone prüfen'), e(45, 'Toilette'), e(30, 'Neopren an'), e(20, 'Einschwimmen'), e(10, 'Startaufstellung, Gel')],
    long: [e(300, 'Aufstehen'), e(270, 'Frühstück'), e(150, 'Anreise und Parken'), e(120, 'Check-in, Reifendruck, Flaschen am Rad'),
      e(75, 'Wechselbeutel und Wechselzone prüfen'), e(50, 'Toilette'), e(35, 'Neopren an'), e(20, 'Einschwimmen'), e(10, 'Startaufstellung, Gel')],
  }[c];
  return { timeline: [...day, ...set], notes: { swim: '', bike: '', run: '', mantra: '' } };
}

const startMinutes = r => { const [h, m] = (r.start || '00:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const clockOf = min => { min = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); };
const offsetFromClock = (r, hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (((startMinutes(r) - (h * 60 + m)) % 1440) + 1440) % 1440;
};

function viewPlan(r, head) {
  if (!r.plan || !Array.isArray(r.plan.timeline)) { r.plan = planTemplate(r); Store.save(); }
  const p = r.plan; p.notes = Object.assign({ swim: '', bike: '', run: '', mantra: '' }, p.notes);
  const sorted = [...p.timeline].sort((a, b) => b.m - a.m);
  const sm = startMinutes(r);

  const rows = sorted.map(e => `<div class="tl-row">
      <input type="time" data-tt="${e.id}" value="${clockOf(sm - e.m)}" aria-label="Uhrzeit">
      <div><input data-tx="${e.id}" value="${U.esc(e.t)}" aria-label="Programmpunkt">
      <span class="muted small">${e.m > sm ? 'Vortag · ' : ''}${e.m} min vor Start</span></div>
      <button class="btn ghost noprint" data-del="${e.id}" aria-label="Löschen">✕</button></div>`).join('');

  const notes = [['swim', 'Schwimmen', 'z. B. ruhig raus, Füße suchen, Boje 1 anpeilen'], ['bike', 'Rad', 'z. B. erste 30 min Wattdeckel, Verpflegung nach Plan'],
    ['run', 'Laufen', 'z. B. erste 3 km zurückhalten, Verpflegung an jeder Station'], ['mantra', 'Mantra / Notfallplan', 'z. B. Platten, Krämpfe, Magenprobleme']]
    .map(([k, l, ph]) => `<div><label>${l}</label><textarea rows="2" data-note="${k}" placeholder="${ph}">${U.esc(p.notes[k])}</textarea></div>`).join('');

  view.innerHTML = head + `
  <div class="section-title">Zeitplan Renntag</div>
  <div class="card">
    ${rows}
    <div class="tl-row start"><b>${U.esc(clockOf(sm))}</b><div><b>START</b><br><span class="muted small">Startzeit im Tab „Rennen“ ändern</span></div><span></span></div>
    <div class="add-row noprint"><input type="time" id="newTime" value="${clockOf(sm - 60)}"><input id="newText" placeholder="Neuer Programmpunkt"><button class="btn secondary" id="newAdd">+</button></div>
    <p class="muted small" style="margin:8px 0 0">Die Zeiten rechnen sich aus der Startzeit. Ändert sich der Start, verschiebt sich der ganze Plan.</p>
  </div>
  <div class="section-title">Rennverlauf</div>
  ${raceFlowHtml(r, sm)}
  <div class="section-title">Taktik und Notizen</div>
  <div class="card stack">${notes}</div>
  <div class="actions noprint"><button class="btn secondary" id="plReset">Zeitplan zurücksetzen</button><button class="btn secondary" id="plPrint">Drucken</button></div>`;

  const redraw = () => { Store.save(); viewPlan(r, head); };
  view.onchange = e => {
    const id = e.target.dataset.tt; if (!id || !e.target.value) return;
    p.timeline.find(x => x.id === id).m = offsetFromClock(r, e.target.value); redraw();
  };
  view.oninput = e => {
    const t = e.target;
    if (t.dataset.tx) { p.timeline.find(x => x.id === t.dataset.tx).t = t.value; Store.save(); }
    else if (t.dataset.note) { p.notes[t.dataset.note] = t.value; Store.save(); }
  };
  view.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) { p.timeline = p.timeline.filter(x => x.id !== b.dataset.del); redraw(); }
  };
  const add = () => {
    const text = $('#newText').value.trim(), time = $('#newTime').value;
    if (text && time) { p.timeline.push({ id: U.uid(), m: offsetFromClock(r, time), t: text }); redraw(); }
  };
  $('#newAdd').onclick = add;
  $('#newText').onkeydown = e => { if (e.key === 'Enter') add(); };
  $('#plReset').onclick = () => {
    if (confirm('Der Zeitplan wird durch die Vorlage ersetzt. Notizen bleiben erhalten. Fortfahren?')) {
      p.timeline = planTemplate(r).timeline; redraw();
    }
  };
  $('#plPrint').onclick = () => window.print();
}

// Rennverlauf mit Uhrzeiten aus dem Pacing (r.pace.result)
function raceFlowHtml(r, sm) {
  const R = r.pace && r.pace.result;
  if (!R) return '<div class="card soon" style="padding:16px"><b style="font-size:1rem">Zeiten pro Abschnitt</b>Erscheinen, sobald im Tab „Pacing“ Rad, Schwimmen und Lauf berechnet sind.</div>';
  let t = sm * 60; const rows = [['Schwimmen', R.swim], ['T1', R.t1], ['Rad', R.bike], ['T2', R.t2], ['Lauf', R.run]].map(([n, s]) => {
    const a = t; t += s;
    return `<tr><td><b>${n}</b></td><td>${clockOf(a / 60)}</td><td>${clockOf(t / 60)}</td><td>${U.fmtTime(s, s >= 3600)}</td></tr>`;
  }).join('');
  return `<div class="card"><div style="overflow-x:auto"><table class="seg"><thead><tr><th></th><th>von</th><th>bis</th><th>Dauer</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted small" style="margin:8px 0 0">Ziel um ca. <b>${clockOf(t / 60)}</b> Uhr, Gesamtzeit ${U.fmtTime(R.total, true)}. Änderungen im Tab „Pacing“.</p></div>`;
}
