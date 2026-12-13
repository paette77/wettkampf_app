/* Packliste: Vorlage nach Distanz, abhaken, eigene Punkte */
const PACK_CATS = ['Vorabend & Morgen', 'Schwimmen', 'Rad', 'Lauf', 'Wechselzone', 'Danach'];

// Vorgefertigte Zusatzlisten: werden der Packliste hinzugefügt (eigene Gruppe je Liste)
const PACK_PRESETS = [
  { id: 'hitze', name: 'Hitzerennen', desc: 'Sonne, Kühlung und mehr Elektrolyte', cat: 'Hitze', items: [
    'Sonnencreme LSF 50, wasserfest', 'Zusätzliche Elektrolyte und Salztabletten', 'Helle Kopfbedeckung oder Visier', 'Sonnenbrille',
    'Kühlärmlinge oder Eis für Trisuit und Socken', 'Zusätzliche Flasche Wasser fürs Rad', 'Kühlbox mit kalten Getränken für danach',
    'Leichte, helle Kleidung fürs Warten am Start', 'After-Sun-Lotion'] },
  { id: 'kalt', name: 'Kälte und Regen', desc: 'Warm bleiben und trocken wechseln', cat: 'Kälte & Regen', items: [
    'Armlinge und Beinlinge', 'Windweste oder Regenjacke fürs Rad', 'Langfinger-Handschuhe', 'Überschuhe fürs Rad', 'Mütze oder Stirnband fürs Laufen',
    'Neopren-Haube und Neopren-Socken', 'Trockene Socken und Ersatzshirt für die Wechsel', 'Zusätzliches Handtuch', 'Thermoskanne mit warmem Tee',
    'Warme Jacke und Rettungsdecke für vor und nach dem Rennen'] },
  { id: 'ausland', name: 'Rennen im Ausland', desc: 'Papiere, Versicherung und Bezahlen vor Ort', cat: 'Im Ausland', items: [
    'Reisepass oder Personalausweis', 'Auslandskrankenversicherung, Versicherungskarte', 'Kreditkarte und Bargeld in Landeswährung', 'Reiseadapter',
    'Anmeldebestätigung und Startunterlagen-Infos (digital offline)', 'Startpass oder Lizenz des Verbands, falls gefordert', 'Persönliche Medikamente',
    'Handytarif oder eSIM für das Zielland prüfen', 'Gels und Pulver von zu Hause (Gewohntes mitbringen)', 'Wettkampfregeln und Streckeninfos in der Landessprache'] },
  { id: 'flug', name: 'Anreise per Flugzeug', desc: 'Rad verpacken, Handgepäck und Werkzeug', cat: 'Flugreise', items: [
    'Rad-Transportkoffer oder Radtasche', 'Sportgepäck bei der Fluggesellschaft angemeldet und bezahlt', 'Gepäckwaage', 'Werkzeug zum Zerlegen und Aufbauen (Inbus, Pedalschlüssel)',
    'Drehmomentschlüssel für Vorbau und Sattelstütze', 'Ersatz-Schaltauge', 'Pumpe (CO₂-Kartuschen vor Ort kaufen, nicht im Flug mitnehmen)',
    'Helm, Schuhe, Trisuit, Brille und Startunterlagen ins Handgepäck', 'Akkus und Batterien (Powermeter, Di2) ins Handgepäck', 'Radversicherung und Rechnungskopie',
    'Flaschen leer, Verpflegung nur mit Flüssigkeiten unter 100 ml im Handgepäck'] },
  { id: 'hotel', name: 'Hotel und Übernachtung', desc: 'Schlaf, Frühstück und Ladegeräte', cat: 'Hotel & Übernachtung', items: [
    'Frühes Frühstück am Renntag vorbestellt oder Alternative geklärt', 'Ohrstöpsel und Schlafmaske', 'Wecker (Handy und Ersatz)', 'Steckdosenleiste und Ladegeräte',
    'Wäschebeutel für Nasses', 'Faszienrolle', 'Tagesrucksack', 'Snacks und Getränke fürs Zimmer'] },
];
const packKey = i => i.cat + '|' + i.t.trim().toLowerCase();

// Distanzklasse: short (Sprint/Olympisch), mid (Mitteldistanz), long (Langdistanz)
function raceClass(r) {
  return r.bike <= 40 ? 'short' : r.bike <= 100 ? 'mid' : 'long';
}

function packTemplate(r) {
  const c = raceClass(r), notShort = c !== 'short', isLong = c === 'long';
  const t = {
    'Vorabend & Morgen': ['Startunterlagen, Ausweis, Startnummer', 'Handy und Ladegerät', 'Frühstück und Getränk für den Morgen',
      'Sonnencreme', 'Anti-Scheuer-Creme', 'Karte und etwas Bargeld', ...(notShort ? ['Wettkampfinfos / Streckenplan (digital oder gedruckt)'] : [])],
    'Schwimmen': ['Triathlon-Anzug', 'Schwimmbrille', 'Badekappe vom Veranstalter', 'Neoprenanzug (falls erlaubt)', 'Ohrstöpsel',
      ...(notShort ? ['Ersatz-Schwimmbrille', 'Poncho oder warme Kleidung für vor dem Start'] : [])],
    'Rad': ['Rad (Reifendruck, Gänge, Bremsen geprüft)', 'Helm', 'Radschuhe', 'Radbrille', 'Startnummernband', 'Radcomputer / Powermeter geladen',
      'Flaschen befüllt', 'Gels und Riegel fürs Rad', 'Ersatzschlauch, CO₂ und Reifenheber', 'Multitool',
      ...(notShort ? ['Standpumpe für den Morgen', 'Ersatzflasche oder Pulver für Nachfüllen'] : [])],
    'Lauf': ['Laufschuhe', 'Socken', 'Mütze oder Visier', 'Startnummernband oder Gürtel', 'Gels für die Laufstrecke',
      ...(notShort ? ['Salztabletten / Elektrolyte'] : [])],
    'Wechselzone': ['Handtuch', 'Beutel oder Kiste für die Wechselzone', 'Flasche Wasser zum Abspülen', 'Talkum oder Sockenhilfe',
      ...(isLong ? ['Wechselbeutel T1 (Rad)', 'Wechselbeutel T2 (Lauf)', 'Special-Needs-Beutel (Verpflegung)'] : [])],
    'Danach': ['Trockene Kleidung', 'Flip-Flops', 'Recovery-Getränk und Snack', 'Plastiktüte für Nasses',
      ...(notShort ? ['Warme Jacke oder Rettungsdecke'] : [])],
  };
  const items = [];
  for (const cat of PACK_CATS) for (const text of t[cat]) items.push({ id: U.uid(), cat, t: text, done: false });
  return { items };
}

let packOnlyOpen = false;

function viewPack(r, head) {
  if (!r.pack || !Array.isArray(r.pack.items)) { r.pack = packTemplate(r); Store.save(); }
  const items = r.pack.items;
  // Sichtbare Gruppen in Reihenfolge; Listen ohne Gruppenliste (ältere Daten, Vorlagen) bekommen sie aus den Punkten
  if (!Array.isArray(r.pack.cats)) r.pack.cats = [...PACK_CATS];
  const cats = r.pack.cats;
  items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const tpls = Store.state.templates.pack;
  const done = items.filter(i => i.done).length, pct = items.length ? Math.round(done / items.length * 100) : 0;

  const catHtml = cats.map(cat => {
    const list = items.filter(i => i.cat === cat), d = list.filter(i => i.done).length;
    const shown = packOnlyOpen ? list.filter(i => !i.done) : list;
    return `<div class="section-title spread"><span>${U.esc(cat)} · ${d}/${list.length}</span>
      <button class="btn ghost noprint" data-catdel="${U.esc(cat)}">Gruppe entfernen</button></div><div class="card">
      ${shown.map(i => `<div class="check-row ${i.done ? 'done' : ''}">
        <label><input type="checkbox" data-chk="${i.id}" ${i.done ? 'checked' : ''}><span>${U.esc(i.t)}</span></label>
        <button class="btn ghost noprint" data-del="${i.id}" aria-label="Löschen">✕</button></div>`).join('')
        || `<div class="muted small">${list.length ? 'Alles gepackt ✓' : 'Noch nichts in dieser Gruppe.'}</div>`}
      <div class="add-row noprint"><input data-add="${U.esc(cat)}" placeholder="Eigenen Punkt hinzufügen …"><button class="btn secondary" data-addbtn="${U.esc(cat)}">+</button></div>
    </div>`;
  }).join('');

  view.innerHTML = head + `
  <div class="card">
    <div class="spread"><b>${done} von ${items.length} gepackt</b><span class="badge ${pct === 100 ? 'ok' : ''}">${pct} %</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <label class="check-row" style="margin:0"><span class="inline"><input type="checkbox" id="onlyOpen" ${packOnlyOpen ? 'checked' : ''}> nur offene Punkte zeigen</span></label>
  </div>${catHtml}
  <div class="noprint"><div class="section-title">Neue Gruppe</div><div class="card">
    <div class="add-row" style="margin-top:0"><input id="catNew" placeholder="z. B. Triathlon-Camp, Kind, Technik …"><button class="btn secondary" id="catAdd">+</button></div>
    <p class="muted small" style="margin:8px 0 0">Eigene Gruppe anlegen oder eine entfernte Standardgruppe zurückholen.</p>
  </div>
  <div class="section-title">Vorgefertigte Listen</div><div class="card">
    ${PACK_PRESETS.map(p => {
      const have = new Set(items.map(packKey)), missing = p.items.filter(t => !have.has(packKey({ cat: p.cat, t }))).length;
      const btns = missing === 0
        ? `<span class="badge ok">enthalten</span><button class="btn ghost" data-prerem="${p.id}" aria-label="Entfernen">✕</button>`
        : `<button class="btn secondary" data-preadd="${p.id}">${missing === p.items.length ? 'Hinzufügen' : `Ergänzen (${missing})`}</button>`;
      return `<div class="tpl-row"><div><b>${p.name}</b><br><span class="muted small">${p.desc} · ${p.items.length} Punkte</span></div><div class="tpl-btns">${btns}</div></div>`;
    }).join('')}
    <p class="muted small" style="margin:8px 0 0">Jede Liste erscheint als eigene Gruppe in deiner Packliste. Kombinieren geht beliebig, z. B. Ausland, Flugzeug und Hitze.</p>
  </div>
  <div class="section-title">Meine Vorlagen</div><div class="card">
    ${tpls.map(t => `<div class="tpl-row"><div><b>${U.esc(t.name)}</b><br><span class="muted small">${t.items.length} Punkte</span></div>
      <div class="tpl-btns"><button class="btn secondary" data-tplrep="${t.id}">Ersetzen</button><button class="btn secondary" data-tpladd="${t.id}">Ergänzen</button><button class="btn ghost" data-tpldel="${t.id}" aria-label="Vorlage löschen">✕</button></div></div>`).join('')
      || '<p class="muted small" style="margin:0 0 4px">Noch keine eigene Vorlage. Speichere diese Liste, um sie bei anderen Rennen wiederzuverwenden.</p>'}
    <button class="btn block" id="tplSave" style="margin-top:10px">Aktuelle Liste als Vorlage speichern</button>
    <p class="muted small" style="margin:8px 0 0">„Ersetzen“ tauscht die ganze Liste aus, „Ergänzen“ fügt nur fehlende Punkte hinzu. Häkchen werden nicht mitgespeichert.</p>
  </div></div>
  <div class="actions noprint">
    <button class="btn secondary" id="pkReset">Häkchen zurücksetzen</button>
    <button class="btn secondary" id="pkTpl">Vorlage neu laden</button>
    <button class="btn secondary" id="pkPrint">Drucken</button>
  </div>
  <p class="muted small">Die Vorlage passt sich der Distanz an. Eigene Punkte und Änderungen bleiben für dieses Rennen gespeichert.</p>`;

  const redraw = () => { Store.save(); viewPack(r, head); };
  view.onchange = e => {
    const t = e.target;
    if (t.id === 'onlyOpen') { packOnlyOpen = t.checked; return viewPack(r, head); }
    if (t.dataset.chk) { items.find(i => i.id === t.dataset.chk).done = t.checked; redraw(); }
  };
  const addItem = cat => {
    const inp = view.querySelector(`[data-add="${CSS.escape(cat)}"]`), text = inp.value.trim();
    if (text) { items.push({ id: U.uid(), cat, t: text, done: false }); redraw(); }
  };
  const addCat = () => {
    const name = $('#catNew').value.trim(); if (!name) return;
    if (cats.some(c => c.toLowerCase() === name.toLowerCase())) return toast('Diese Gruppe gibt es schon');
    cats.push(name); redraw();
  };
  view.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    const tpl = id => tpls.find(x => x.id === id);
    const fresh = list => list.map(i => ({ id: U.uid(), cat: i.cat, t: i.t, done: false }));
    if (t.dataset.del) { r.pack.items = items.filter(i => i.id !== t.dataset.del); redraw(); }
    else if (t.dataset.catdel) {
      const cat = t.dataset.catdel, n = items.filter(i => i.cat === cat).length;
      if (n && !confirm(`Gruppe „${cat}“ mit ${n} Punkten entfernen?`)) return;
      r.pack.items = items.filter(i => i.cat !== cat); r.pack.cats = cats.filter(c => c !== cat); redraw();
    } else if (t.id === 'catAdd') addCat();
    else if (t.dataset.addbtn) addItem(t.dataset.addbtn);
    else if (t.dataset.preadd) {
      const p = PACK_PRESETS.find(x => x.id === t.dataset.preadd), have = new Set(items.map(packKey));
      const add = fresh(p.items.map(text => ({ cat: p.cat, t: text })).filter(i => !have.has(packKey(i))));
      items.push(...add); toast(`„${p.name}“: ${add.length} Punkte hinzugefügt`); redraw();
    } else if (t.dataset.prerem) {
      const p = PACK_PRESETS.find(x => x.id === t.dataset.prerem), keys = new Set(p.items.map(text => packKey({ cat: p.cat, t: text })));
      if (confirm(`Die Punkte von „${p.name}“ aus der Liste entfernen? Eigene Punkte in dieser Gruppe bleiben.`)) {
        r.pack.items = items.filter(i => !keys.has(packKey(i)));
        if (!r.pack.items.some(i => i.cat === p.cat)) r.pack.cats = cats.filter(c => c !== p.cat); // leere Gruppe der Liste mit entfernen
        redraw();
      }
    } else if (t.dataset.tplrep) {
      const x = tpl(t.dataset.tplrep);
      if (x && (!items.length || confirm(`Die aktuelle Liste wird durch „${x.name}“ ersetzt. Fortfahren?`))) { r.pack = { items: fresh(x.items) }; redraw(); }
    } else if (t.dataset.tpladd) {
      const x = tpl(t.dataset.tpladd); if (!x) return;
      const key = i => i.cat + '|' + i.t.trim().toLowerCase(), have = new Set(items.map(key));
      const missing = x.items.filter(i => !have.has(key(i)));
      items.push(...fresh(missing)); toast(missing.length ? `${missing.length} Punkte ergänzt` : 'Nichts zu ergänzen, alles schon drin'); redraw();
    } else if (t.dataset.tpldel) {
      const x = tpl(t.dataset.tpldel);
      if (x && confirm(`Vorlage „${x.name}“ löschen? Die Listen der Rennen bleiben unverändert.`)) {
        Store.state.templates.pack = tpls.filter(y => y.id !== x.id); redraw();
      }
    } else if (t.id === 'tplSave') {
      const name = (prompt('Name der Vorlage', r.name ? `${r.name} Packliste` : 'Meine Packliste') || '').trim();
      if (!name) return;
      const same = tpls.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (same && !confirm(`Es gibt schon eine Vorlage „${same.name}“. Überschreiben?`)) return;
      const saved = { id: same ? same.id : U.uid(), name, items: items.map(i => ({ cat: i.cat, t: i.t })) };
      Store.state.templates.pack = same ? tpls.map(x => x === same ? saved : x) : [...tpls, saved];
      toast('Vorlage gespeichert'); redraw();
    }
  };
  view.onkeydown = e => {
    if (e.key !== 'Enter') return;
    if (e.target.dataset.add) addItem(e.target.dataset.add);
    else if (e.target.id === 'catNew') addCat();
  };
  $('#pkReset').onclick = () => { items.forEach(i => i.done = false); redraw(); };
  $('#pkTpl').onclick = () => {
    if (confirm('Die Liste wird durch die Vorlage ersetzt. Eigene Punkte und Häkchen gehen verloren. Fortfahren?')) { r.pack = packTemplate(r); redraw(); }
  };
  $('#pkPrint').onclick = () => window.print();
}
