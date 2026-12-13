/* Router und Ansichten */
const $ = s => document.querySelector(s);
const view = $('#view'), tabs = $('#tabs'), chip = $('#chip');

const ICONS = {
  info: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  pack: '<path d="M6 8h12l1 13H5zM9 8V6a3 3 0 0 1 6 0v2"/>',
  plan: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  fuel: '<path d="M10 2h4v3l2 3v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V8l2-3zM8 12h8"/>',
  pace: '<path d="M4 18a9 9 0 1 1 16 0M12 18l4-6"/>',
};
const TABS = [
  { key: 'info', label: 'Rennen' },
  { key: 'pack', label: 'Packliste' },
  { key: 'plan', label: 'Rennplan' },
  { key: 'fuel', label: 'Verpflegung' },
  { key: 'pace', label: 'Pacing' },
];
const SOON = {
  fuel: ['Verpflegung', 'Kommt in Schritt 4: Kohlenhydrate, Flüssigkeit und Natrium für Rad und Lauf.'],
};

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
function updateChip() {
  const n = Store.state.profile.name.trim();
  chip.textContent = n ? '👤 ' + n : '👤 Profil';
}
const numField = (attr, label, value) =>
  `<div><label>${label}</label><input ${attr} type="text" inputmode="decimal" value="${U.esc(U.fmtNum(value))}"></div>`;

/* ---------- Rennen-Liste ---------- */
function viewList() {
  tabs.hidden = true;
  const races = Store.sortedRaces();
  const items = races.map(r => {
    const d = U.daysUntil(r.date);
    const preset = PRESETS.find(p => p.key === r.preset);
    const badge = d === null ? '<div class="race-letter">–</div>'
      : d < 0 ? '<div class="race-letter past">vorbei</div>'
      : d === 0 ? '<div class="race-letter"><b>!</b>heute</div>'
      : `<div class="race-letter"><b>${d}</b>Tage</div>`;
    return `<a class="card race-card" href="#/race/${r.id}/info">${badge}
      <div class="info"><b>${U.esc(r.name || 'Unbenanntes Rennen')}</b>
      <span class="muted small">${U.esc(U.fmtDate(r.date))} · ${U.esc(preset ? preset.name : '')}</span>
      <div class="disc"><span class="badge">${r.swim} m</span><span class="badge">${U.fmtNum(r.bike)} km</span><span class="badge">${U.fmtNum(r.run)} km</span></div></div></a>`;
  }).join('');
  view.innerHTML = `<h1>Meine Rennen</h1>` +
    (items || '<div class="card empty">Noch kein Rennen angelegt.<br>Lege unten dein erstes Rennen an.</div>') +
    `<div class="section-title">Neues Rennen</div><div class="card stack">
      <div><label>Format</label><select id="newPreset">${PRESETS.map(p => `<option value="${p.key}" ${p.key === 'middle' ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>
      <button class="btn block" id="newRace">+ Rennen anlegen</button></div>`;
  $('#newRace').onclick = () => { const r = Store.addRace($('#newPreset').value); location.hash = `#/race/${r.id}/info`; };
}

/* ---------- Rennen ---------- */
function viewRace(id, tab) {
  const r = Store.race(id);
  if (!r) { location.hash = '#/'; return; }
  tabs.hidden = false;
  tabs.innerHTML = TABS.map(t => `<a href="#/race/${id}/${t.key}" class="${t.key === tab ? 'active' : ''}">
    <svg viewBox="0 0 24 24">${ICONS[t.key]}</svg><span>${t.label}</span></a>`).join('');
  const head = `<div class="page-head"><a class="btn ghost" href="#/" aria-label="Zurück zu den Rennen">←</a>
    <h1 id="raceTitle">${U.esc(r.name || 'Unbenanntes Rennen')}</h1></div>`;
  if (tab === 'info') return viewRaceInfo(r, head);
  if (tab === 'pack') return viewPack(r, head);
  if (tab === 'plan') return viewPlan(r, head);
  if (tab === 'pace') return viewPace(r, head);
  if (tab === 'fuel') return viewFuel(r, head);
  const s = SOON[tab] || SOON.pack;
  view.innerHTML = head + `<div class="card soon"><b>${s[0]}</b>${s[1]}</div>`;
}

function viewRaceInfo(r, head) {
  const d = U.daysUntil(r.date);
  const count = d === null ? '' : d > 0 ? `Noch ${d} Tage` : d === 0 ? 'Heute ist Renntag!' : 'Rennen vorbei';
  view.innerHTML = head + (count ? `<p class="muted" style="margin:0 0 4px 46px">${count}</p>` : '') + `
  <div class="section-title">Stammdaten</div>
  <div class="card stack">
    <div><label>Name</label><input data-f="name" value="${U.esc(r.name)}" placeholder="z. B. Challenge Roth"></div>
    <div class="grid2">
      <div><label>Datum</label><input type="date" data-f="date" value="${U.esc(r.date)}"></div>
      <div><label>Startzeit</label><input type="time" data-f="start" value="${U.esc(r.start)}"></div>
    </div>
    <div><label>Zielzeit (Std : Min : Sek, optional)</label>${timeSel('data-f="goal"', r.goal, 'hms')}</div>
  </div>
  <div class="section-title">Distanz</div>
  <div class="card stack">
    <div><label>Format</label>
    <select data-f="preset">${PRESETS.map(p => `<option value="${p.key}" ${p.key === r.preset ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>
    <div class="grid3">
      ${numField('data-f="swim"', 'Schwimmen (m)', r.swim)}
      ${numField('data-f="bike"', 'Rad (km)', r.bike)}
      ${numField('data-f="run"', 'Lauf (km)', r.run)}
    </div>
  </div>
  <div class="section-title">Notizen</div>
  <div class="card"><textarea rows="4" data-f="notes" placeholder="Anreise, Hotel, Besonderheiten …">${U.esc(r.notes)}</textarea></div>
  <div class="actions"><button class="btn secondary" id="copy">Rennen kopieren</button><button class="btn danger" id="del">Rennen löschen</button></div>`;

  view.oninput = e => {
    const f = e.target.dataset.f; if (!f) return;
    const num = ['swim', 'bike', 'run'].includes(f);
    r[f] = num ? Math.max(0, U.parseNum(e.target.value)) : e.target.value;
    if (num) { // abweichende Werte = eigene Distanz
      const p = PRESETS.find(x => x.key === r.preset);
      if (!p || p.swim !== r.swim || p.bike !== r.bike || p.run !== r.run) {
        r.preset = 'custom'; view.querySelector('[data-f=preset]').value = 'custom';
      }
    }
    Store.save();
    if (f === 'name') $('#raceTitle').textContent = r.name || 'Unbenanntes Rennen';
  };
  view.onchange = e => {
    if (e.target.dataset.f !== 'preset') return;
    const p = PRESETS.find(x => x.key === e.target.value);
    r.preset = p.key;
    if (p.key !== 'custom') { r.swim = p.swim; r.bike = p.bike; r.run = p.run; }
    Store.save(); viewRaceInfo(r, head);
  };
  $('#copy').onclick = () => { const c = Store.copyRace(r.id); toast('Kopie angelegt'); location.hash = `#/race/${c.id}/info`; };
  $('#del').onclick = () => {
    if (confirm(`„${r.name || 'Unbenanntes Rennen'}“ endgültig löschen?`)) { Store.deleteRace(r.id); location.hash = '#/'; }
  };
}

/* ---------- Profil ---------- */
function backupHint() {
  const t = +localStorage.getItem('wettkampf-app:lastBackup');
  if (!t) return '<b>Noch keine Sicherung erstellt.</b> Sichere vor dem Rennen einmal.';
  const d = Math.floor((Date.now() - t) / 864e5);
  return `Letzte Sicherung: ${d === 0 ? 'heute' : d === 1 ? 'gestern' : 'vor ' + d + ' Tagen'}.`;
}

function viewProfile() {
  tabs.hidden = true;
  const p = Store.state.profile;
  const txt = (key, label) => `<div><label>${label}</label><input data-p="${key}" type="text" value="${U.esc(p[key])}"></div>`;
  const num = (key, label) => numField(`data-pn="${key}"`, label, p[key]);
  view.innerHTML = `
  <div class="page-head"><a class="btn ghost" href="#/" aria-label="Zurück zu den Rennen">←</a><h1>Athletenprofil</h1></div>
  <div class="section-title">Athlet</div>
  <div class="card stack">
    ${txt('name', 'Name')}
    <div class="grid2">${num('weight', 'Gewicht (kg)')}${num('bikeMass', 'Rad + Ausrüstung (kg)')}</div>
    ${num('ftp', 'FTP (Watt)')}
  </div>
  <div class="section-title">Tempo-Basiswerte</div>
  <div class="card grid2">
    <div><label>Schwimmen (Min : Sek / 100 m)</label>${timeSel('data-p="swimPace"', p.swimPace, 'ms')}</div><div><label>Laufen (Min : Sek / km, flach)</label>${timeSel('data-p="runPace"', p.runPace, 'ms')}</div>
  </div>
  <div class="section-title">Rad-Physik</div>
  <div class="card stack">
    <div class="grid2">${num('cda', 'CdA (m²)')}${num('crr', 'Rollwiderstand Crr')}</div>
    <p class="muted small" style="margin:0">Schätzwerte: CdA in Zeitfahrposition etwa 0,22–0,32 m², Crr etwa 0,003–0,005. Sie fließen später in die Streckenberechnung ein.</p>
  </div>
  <div class="section-title">Sicherung</div>
  <div class="card stack">
    <div class="actions"><button class="btn secondary" id="exp">Daten exportieren</button><button class="btn secondary" id="imp">Daten importieren</button></div>
    <input type="file" id="file" accept="application/json" hidden>
    <p class="muted small" style="margin:0">Alle Daten liegen nur in diesem Browser. Die Sicherung ist eine JSON-Datei mit Profil und Rennen. ${backupHint()}</p>
  </div>
  ${diagHtml(p, numField)}`;
  diagBind(p, viewProfile);
  view.oninput = e => {
    const t = e.target;
    if (t.dataset.p) p[t.dataset.p] = t.value;
    else if (t.dataset.pn) p[t.dataset.pn] = U.parseNum(t.value);
    else if (!diagInput(p, t)) return;
    Store.save(); updateChip();
  };
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Store.exportJson()], { type: 'application/json' }));
    a.download = `wettkampf-sicherung-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    localStorage.setItem('wettkampf-app:lastBackup', String(Date.now())); toast('Sicherung gespeichert');
    URL.revokeObjectURL(a.href);
  };
  $('#imp').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      if (!confirm('Aktuelle Daten werden durch die Sicherung ersetzt. Fortfahren?')) return;
      Store.importJson(await file.text()); toast('Sicherung geladen'); updateChip(); viewProfile();
    } catch (err) { alert('Import fehlgeschlagen: ' + err.message); }
  };
}

/* ---------- Router ---------- */
function route() {
  view.oninput = view.onchange = null;
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  updateChip();
  if (parts[0] === 'race' && parts[1]) viewRace(parts[1], parts[2] || 'info');
  else if (parts[0] === 'profile') viewProfile();
  else viewList();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) toast('Neue Version geladen. App neu öffnen, um sie zu nutzen.'); });
}
// Daten möglichst vor automatischem Aufräumen des Browsers schützen
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
