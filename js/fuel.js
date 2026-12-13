/* Verpflegung: Zielwerte, Produkte, Zeitplan fürs Rad und den Lauf */
const FUEL_EXAMPLES = [
  { name: 'Gel', carb: 22, sodium: 50, ml: 0 },
  { name: 'Gel mit Koffein', carb: 22, sodium: 40, ml: 0 },
  { name: 'Riegel', carb: 25, sodium: 30, ml: 0 },
  { name: 'Iso-Getränk (500 ml)', carb: 30, sodium: 400, ml: 500 },
  { name: 'Kohlenhydrat-Getränk (500 ml)', carb: 60, sodium: 300, ml: 500 },
  { name: 'Salztablette', carb: 0, sodium: 300, ml: 0 },
];
const PHASES = [['bike', 'Rad'], ['run', 'Lauf']];

// Richtwerte nach Dauer: KH g/h, Flüssigkeit ml/h, Natrium mg/h
function fuelSuggest(phase, hours) {
  const bike = hours < 1 ? 30 : hours < 2.5 ? 60 : 80;
  const carb = phase === 'bike' ? bike : Math.round(bike * 0.75 / 5) * 5;
  return { carb, fluid: phase === 'bike' ? 600 : 400, sodium: phase === 'bike' ? 500 : 400 };
}

function fuelHours(r, phase) {
  const R = r.pace && r.pace.result;
  return R && R[phase] ? R[phase] / 3600 : 0;
}

function fuelState(r) {
  const F = r.fuel = r.fuel || {};
  F.bfast = F.bfast || { gkg: 2 };
  PHASES.forEach(([k]) => {
    const s = fuelSuggest(k, fuelHours(r, k) || (k === 'bike' ? 3 : 2));
    F[k] = Object.assign({ carb: s.carb, fluid: s.fluid, sodium: s.sodium, items: [] }, F[k]);
  });
  return F;
}

function fuelTotals(F, phase) {
  return F[phase].items.reduce((a, it) => {
    const p = Store.state.products.find(x => x.id === it.pid); if (!p) return a;
    a.carb += p.carb * it.perH; a.sodium += p.sodium * it.perH; a.fluid += p.ml * it.perH;
    return a;
  }, { carb: 0, sodium: 0, fluid: 0 });
}

// Zeitpunkte (Minuten ab Phasenstart) je Produkt
function fuelEvents(F, phase, minutes) {
  const ev = [];
  F[phase].items.forEach(it => {
    const p = Store.state.products.find(x => x.id === it.pid); if (!p || !(it.perH > 0)) return;
    const gap = 60 / it.perH;
    for (let t = Math.min(gap, 20) * (phase === 'bike' ? 1 : 0.75); t < minutes - 1; t += gap) ev.push({ t: Math.round(t), name: p.name, pid: p.id });
  });
  return ev.sort((a, b) => a.t - b.t || a.name.localeCompare(b.name));
}

function viewFuel(r, head) {
  const F = fuelState(r), pr = Store.state.profile, prods = Store.state.products;
  const R = r.pace && r.pace.result;
  const prodOpts = sel => prods.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${U.esc(p.name)}</option>`).join('');

  const phaseCard = ([k, label], n) => {
    const P = F[k], h = fuelHours(r, k), s = fuelSuggest(k, h || (k === 'bike' ? 3 : 2));
    const rows = P.items.map((it, i) => `<div class="add-row" style="margin:0">
        <select data-fk="${k}" data-fi="${i}" data-ff="pid" aria-label="Produkt">${prodOpts(it.pid)}</select>
        <input data-fk="${k}" data-fi="${i}" data-ff="perH" type="text" inputmode="decimal" value="${U.esc(U.fmtNum(it.perH))}" style="max-width:76px" aria-label="Stück pro Stunde">
        <span class="muted small" style="white-space:nowrap">/ h</span>
        <button class="btn ghost" data-fdel="${k}:${i}" aria-label="Entfernen">✕</button></div>`).join('');
    return `<div class="section-title">${label}${h ? ` · ${U.fmtTime(h * 3600, true)} h` : ''}</div>
    <div class="card stack">
      <div class="grid2">
        ${numField(`data-ft="${k}.carb"`, 'Kohlenhydrate (g/h)', P.carb)}
        ${numField(`data-ft="${k}.fluid"`, 'Flüssigkeit (ml/h)', P.fluid)}
      </div>
      <div class="grid2">
        ${numField(`data-ft="${k}.sodium"`, 'Natrium (mg/h)', P.sodium)}
        <div><label>&nbsp;</label><span class="muted small">Richtwert: ${s.carb} g · ${s.fluid} ml · ${s.sodium} mg</span></div>
      </div>
      <b class="small">Was ich nehme</b>
      ${rows || '<p class="muted small" style="margin:0">Noch nichts gewählt. Wähle Produkte aus deiner Liste unten.</p>'}
      ${prods.length ? `<div class="add-row noprint"><select data-fadd="${k}">${prodOpts()}</select><button class="btn secondary" data-fadd-btn="${k}">+ Produkt</button></div>` : '<p class="muted small" style="margin:0">Lege zuerst unten Produkte an.</p>'}
      <div id="fSum-${k}"></div>
    </div>`;
  };

  const prodRows = prods.map(p => `<div class="tpl-row"><span><b>${U.esc(p.name)}</b><br><span class="muted small">${U.fmtNum(p.carb)} g KH · ${U.fmtNum(p.sodium)} mg Na${p.ml ? ' · ' + U.fmtNum(p.ml) + ' ml' : ''}</span></span>
      <button class="btn ghost" data-pdel="${p.id}" aria-label="Produkt löschen">✕</button></div>`).join('');

  const D = pr.diag, dv = D ? D.v : {};
  const bikeP = r.pace && r.pace.bike && r.pace.bike.result ? r.pace.bike.result.ap : 0;
  const bk = D && D.zones && bikeP ? zoneBurn(D.zones, bikeP, 'carb') : null, bf = D && D.zones && bikeP ? zoneBurn(D.zones, bikeP, 'fat') : null;
  const bikeH = fuelHours(r, 'bike');
  const burnTxt = bk != null ? `<p class="small" style="margin:0"><b>Verbrauch beim Radfahren</b> bei Ø ${Math.round(bikeP)} W: etwa <b>${Math.round(bk)} g Kohlenhydrate</b>${bf != null ? ` und ${Math.round(bf)} g Fett` : ''} pro Stunde${bikeH ? `, über ${U.fmtTime(bikeH * 3600, true)} h rund ${Math.round(bk * bikeH)} g KH` : ''}. Deine Aufnahme (${F.bike.carb} g/h) deckt davon ${Math.round(F.bike.carb / bk * 100)} %. Den Rest holt sich der Körper aus den Speichern.</p>` : '';
  const diagCard = D && (dv.cho > 0 || dv.sweat > 0 || burnTxt) ? `<div class="section-title">Messwerte</div>
  <div class="card stack">
    ${dv.cho > 0 || dv.sweat > 0 ? `<p class="small" style="margin:0">Aus deiner Leistungsdiagnostik: ${dv.cho > 0 ? `KH-Verwertung ${U.fmtNum(dv.cho)} g/h` : ''}${dv.cho > 0 && dv.sweat > 0 ? ', ' : ''}${dv.sweat > 0 ? `Schweißrate ${U.fmtNum(dv.sweat)} ml/h` : ''}. <a href="#/profile">Im Profil ändern</a></p>` : ''}
    ${burnTxt}
    ${dv.cho > 0 || dv.sweat > 0 ? '<button class="btn secondary" id="dgFuel">Als Ziel für Rad und Lauf übernehmen</button>' : ''}
    ${dv.cho > 0 || dv.sweat > 0 ? `<p class="muted small" style="margin:0">Rad = gemessene KH-Verwertung und 70 % der Schweißrate, Lauf = 75 % der KH und 50 % der Schweißrate. Danach kannst du alles anpassen.</p>` : ''}
  </div>` : '';
  view.innerHTML = head + diagCard + `
  <div class="section-title">Frühstück</div>
  <div class="card stack">
    <div class="grid2">
      ${numField('data-fb="gkg"', 'Kohlenhydrate (g pro kg)', F.bfast.gkg)}
      <div><label>Menge</label><input id="fBf" readonly></div>
    </div>
    <p class="muted small" style="margin:0">Etwa 2–3 Stunden vor dem Start 1–3 g pro kg, gut verträglich und fettarm. Nichts Neues am Renntag.</p>
  </div>
  <div class="section-title">Schwimmen</div>
  <div class="card"><p class="muted small" style="margin:0">Keine Verpflegung. Ein Gel oder Getränk kurz vor dem Start reicht meist, die Wechselzone ist die letzte Chance.</p></div>
  ${phaseCard(PHASES[0])}
  ${phaseCard(PHASES[1])}
  <div class="section-title">Zeitplan</div>
  <div class="card stack" id="fPlan"></div>
  <div class="section-title">Einkaufsliste</div>
  <div class="card stack" id="fShop"></div>
  <div class="section-title">Meine Produkte</div>
  <div class="card stack">
    ${prodRows || '<p class="muted small" style="margin:0">Noch keine Produkte. Lege eigene an oder füge Beispiele ein und passe sie an die Angaben auf der Packung an.</p>'}
    <div class="add-row noprint" style="flex-wrap:wrap"><input id="pName" placeholder="Name, z. B. Gel Orange" style="flex:2 1 160px">
      <input id="pCarb" inputmode="decimal" placeholder="KH g" style="flex:1 1 64px"><input id="pNa" inputmode="decimal" placeholder="Na mg" style="flex:1 1 64px"><input id="pMl" inputmode="decimal" placeholder="ml" style="flex:1 1 64px">
      <button class="btn secondary" id="pAdd">+</button></div>
    <div class="actions noprint"><button class="btn secondary" id="pExamples">Beispielprodukte einfügen</button><button class="btn secondary" id="fPrint">Drucken</button></div>
  </div>`;

  const sumLine = (k) => {
    const P = F[k], T = fuelTotals(F, k);
    const st = (have, want, unit, label) => {
      const ok = want <= 0 || have >= want * 0.9, over = want > 0 && have > want * 1.25;
      return `<span style="color:${over ? '#f59e0b' : ok ? '#16a34a' : '#dc2626'}">${label} ${Math.round(have)} / ${Math.round(want)} ${unit}</span>`;
    };
    $(`#fSum-${k}`).innerHTML = `<div class="small" style="display:flex;flex-wrap:wrap;gap:4px 14px"><b>Summe pro Stunde:</b>${st(T.carb, P.carb, 'g KH', '')}${st(T.sodium, P.sodium, 'mg Na', '')}${st(T.fluid, P.fluid, 'ml', '')}</div>
      <p class="muted small" style="margin:0">Grün = erreicht, rot = zu wenig, orange = deutlich darüber. Getränke zählen mit Flüssigkeit; zusätzlich pures Wasser trinken, bis die Flüssigkeit passt.</p>`;
  };

  const calc = () => {
    $('#fBf').value = pr.weight ? `${Math.round(F.bfast.gkg * pr.weight)} g` : 'Gewicht fehlt';
    PHASES.forEach(([k]) => sumLine(k));
    const plan = $('#fPlan'), shop = $('#fShop');
    if (!R) {
      plan.innerHTML = `<p class="muted" style="margin:0">Der Zeitplan entsteht aus den Zeiten im Tab „Pacing“. <a href="#/race/${r.id}/pace">Pacing öffnen</a>, damit Rad und Lauf berechnet sind.</p>`;
      shop.innerHTML = '<p class="muted" style="margin:0">Folgt, sobald das Pacing berechnet ist.</p>'; return;
    }
    const starts = { bike: R.swim + R.t1, run: R.swim + R.t1 + R.bike + R.t2 };
    const sm = startMinutes(r), need = {};
    let html = '';
    PHASES.forEach(([k, label]) => {
      const min = R[k] / 60, ev = fuelEvents(F, k, min);
      ev.forEach(e => { (need[e.pid] = need[e.pid] || { bike: 0, run: 0 })[k]++; });
      html += `<b>${label}</b> <span class="muted small">ab ${clockOf(sm + starts[k] / 60)} Uhr</span>`
        + (ev.length ? ev.map(e => `<div class="tl-row"><b>${clockOf(sm + starts[k] / 60 + e.t)}</b><div>${U.esc(e.name)}<br><span class="muted small">${e.t} min nach ${k === 'bike' ? 'Radstart' : 'Laufstart'}</span></div><span></span></div>`).join('')
          : '<p class="muted small" style="margin:4px 0 8px">Noch keine Produkte gewählt.</p>');
    });
    plan.innerHTML = html;
    const ids = Object.keys(need);
    shop.innerHTML = ids.length ? `<table class="seg"><thead><tr><th>Produkt</th><th>Rad</th><th>Lauf</th><th>Gesamt</th></tr></thead><tbody>${ids.map(id => {
      const p = prods.find(x => x.id === id), n = need[id]; return `<tr><td>${U.esc(p.name)}</td><td>${n.bike}</td><td>${n.run}</td><td><b>${n.bike + n.run}</b></td></tr>`;
    }).join('')}</tbody></table><p class="muted small" style="margin:0">Anzahl Portionen laut Zeitplan. Plane Reserve ein (mindestens ein Viertel mehr), Dinge fallen runter.</p>` : '<p class="muted small" style="margin:0">Wähle Produkte für Rad und Lauf.</p>';
  };

  view.oninput = view.onchange = e => {
    const t = e.target;
    if (t.dataset.ft) { const [k, f] = t.dataset.ft.split('.'); F[k][f] = U.parseNum(t.value); }
    else if (t.dataset.fb) F.bfast.gkg = U.parseNum(t.value);
    else if (t.dataset.fk) { const it = F[t.dataset.fk].items[+t.dataset.fi]; if (t.dataset.ff === 'pid') it.pid = t.value; else it.perH = U.parseNum(t.value); }
    else return;
    Store.save(); calc();
  };
  view.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.faddBtn) { const sel = $(`[data-fadd="${d.faddBtn}"]`); F[d.faddBtn].items.push({ pid: sel.value, perH: 1 }); Store.save(); viewFuel(r, head); }
    else if (d.fdel) { const [k, i] = d.fdel.split(':'); F[k].items.splice(+i, 1); Store.save(); viewFuel(r, head); }
    else if (d.pdel) {
      const p = prods.find(x => x.id === d.pdel);
      if (!confirm(`„${p.name}“ löschen? Es wird auch aus deinen Plänen entfernt.`)) return;
      Store.state.products = prods.filter(x => x.id !== d.pdel);
      Store.state.races.forEach(x => { if (x.fuel) PHASES.forEach(([k]) => { if (x.fuel[k]) x.fuel[k].items = x.fuel[k].items.filter(i => i.pid !== d.pdel); }); });
      Store.save(); viewFuel(r, head);
    }
  };
  $('#pAdd').onclick = () => {
    const name = $('#pName').value.trim(); if (!name) { toast('Bitte einen Namen eingeben'); return; }
    prods.push({ id: U.uid(), name, carb: U.parseNum($('#pCarb').value), sodium: U.parseNum($('#pNa').value), ml: U.parseNum($('#pMl').value) });
    Store.save(); viewFuel(r, head);
  };
  $('#pExamples').onclick = () => {
    FUEL_EXAMPLES.forEach(x => { if (!prods.some(p => p.name === x.name)) prods.push({ id: U.uid(), ...x }); });
    Store.save(); viewFuel(r, head);
  };
  $('#fPrint').onclick = () => window.print();
  if (D && $('#dgFuel')) $('#dgFuel').onclick = () => {
    if (!(dv.cho > 0) && !(dv.sweat > 0)) { toast('Trage KH-Verwertung oder Schweißrate ein'); return; }
    const r5 = (x, m) => Math.round(x / m) * m;
    if (dv.cho > 0) { F.bike.carb = Math.round(dv.cho); F.run.carb = r5(dv.cho * 0.75, 5); }
    if (dv.sweat > 0) { F.bike.fluid = r5(dv.sweat * 0.7, 50); F.run.fluid = r5(dv.sweat * 0.5, 50); }
    Store.save(); toast('Ziele für Rad und Lauf gesetzt'); viewFuel(r, head);
  };
  calc();
}
