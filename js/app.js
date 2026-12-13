/* Router und Ansichten */
const $ = s => document.querySelector(s);
const view = $('#view'), topBar = $('#top'), tabs = $('#tabs');

const TABS = [
  { key: 'info', icon: '🏁', label: 'Rennen' },
  { key: 'pack', icon: '🎒', label: 'Packliste' },
  { key: 'plan', icon: '📋', label: 'Rennplan' },
  { key: 'fuel', icon: '🍌', label: 'Verpflegung' },
  { key: 'pace', icon: '⏱️', label: 'Pacing' },
];
const SOON = {
  pack: ['Packliste', 'Schritt 2: Vorlage nach Distanz, abhaken, eigene Punkte.'],
  plan: ['Rennplan', 'Schritt 2: Zeitplan rückwärts ab Startzeit, Taktik-Notizen.'],
  fuel: ['Verpflegung', 'Schritt 4: Kohlenhydrate, Flüssigkeit und Natrium für Rad und Lauf.'],
  pace: ['Pacing', 'Schritt 3: Streckenprofil per GPX oder Handeingabe, Watt- und Pace-Vorgaben.'],
};

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function header(title, { back, right = '' } = {}) {
  topBar.innerHTML = (back ? `<a class="btn" href="${back}" aria-label="Zurück">←</a>` : '') +
    `<h1>${U.esc(title)}</h1>${right}`;
}

/* ---------- Rennen-Liste ---------- */
function viewList() {
  header('🏁 Meine Rennen', { right: '<a class="btn" href="#/profile">👤 Profil</a>' });
  tabs.hidden = true;
  const races = Store.sortedRaces();
  const items = races.map(r => {
    const d = U.daysUntil(r.date);
    const days = d === null ? '<div class="days past">–</div>'
      : d < 0 ? '<div class="days past">vorbei</div>'
      : d === 0 ? '<div class="days"><b>Heute</b></div>'
      : `<div class="days"><b>${d}</b>Tage</div>`;
    const preset = PRESETS.find(p => p.key === r.preset);
    return `<a class="card race" href="#/race/${r.id}/info">
      <div class="info"><b>${U.esc(r.name || 'Unbenanntes Rennen')}</b>
      <small>${U.esc(U.fmtDate(r.date))} · ${U.esc(preset ? preset.name : '')}</small></div>${days}</a>`;
  }).join('');
  view.innerHTML = (items || '<div class="empty">Noch kein Rennen angelegt.</div>') +
    `<div class="card"><h2>Neues Rennen</h2><div class="grid">
      <select id="newPreset">${PRESETS.map(p => `<option value="${p.key}" ${p.key === 'middle' ? 'selected' : ''}>${p.name}</option>`).join('')}</select>
      <button class="pri" id="newRace">+ Rennen anlegen</button></div></div>`;
  $('#newRace').onclick = () => { const r = Store.addRace($('#newPreset').value); location.hash = `#/race/${r.id}/info`; };
}

/* ---------- Rennen ---------- */
function viewRace(id, tab) {
  const r = Store.race(id);
  if (!r) { location.hash = '#/'; return; }
  header(r.name || 'Unbenanntes Rennen', { back: '#/' });
  tabs.hidden = false;
  tabs.innerHTML = TABS.map(t => `<a href="#/race/${id}/${t.key}" class="${t.key === tab ? 'on' : ''}"><b>${t.icon}</b>${t.label}</a>`).join('');
  if (tab === 'info') return viewRaceInfo(r);
  const s = SOON[tab] || SOON.pack;
  view.innerHTML = `<div class="card soon"><b>${s[0]}</b>${s[1]}</div>`;
}

function viewRaceInfo(r) {
  const d = U.daysUntil(r.date);
  const count = d === null ? '' : d > 0 ? `Noch ${d} Tage` : d === 0 ? 'Heute ist Renntag!' : 'Rennen vorbei';
  view.innerHTML = `
  <div class="card"><h2>Stammdaten ${count ? `<small style="font-weight:400;color:var(--mut)">· ${count}</small>` : ''}</h2>
    <div class="grid">
      <div><label>Name</label><input data-f="name" value="${U.esc(r.name)}" placeholder="z. B. Challenge Roth"></div>
      <div><label>Datum</label><input type="date" data-f="date" value="${U.esc(r.date)}"></div>
      <div><label>Startzeit</label><input type="time" data-f="start" value="${U.esc(r.start)}"></div>
      <div><label>Zielzeit (h:mm:ss, optional)</label><input data-f="goal" value="${U.esc(r.goal)}" placeholder="5:30:00"></div>
    </div></div>
  <div class="card"><h2>Distanz</h2>
    <label>Format</label>
    <select data-f="preset">${PRESETS.map(p => `<option value="${p.key}" ${p.key === r.preset ? 'selected' : ''}>${p.name}</option>`).join('')}</select>
    <div class="grid" style="margin-top:10px">
      <div><label>Schwimmen (m)</label><input type="number" min="0" step="50" data-f="swim" value="${r.swim}"></div>
      <div><label>Rad (km)</label><input type="number" min="0" step="0.1" data-f="bike" value="${r.bike}"></div>
      <div><label>Lauf (km)</label><input type="number" min="0" step="0.1" data-f="run" value="${r.run}"></div>
    </div></div>
  <div class="card"><h2>Notizen</h2><textarea rows="4" data-f="notes" placeholder="Anreise, Hotel, Besonderheiten …">${U.esc(r.notes)}</textarea></div>
  <div class="actions"><button id="copy">Rennen kopieren</button><button id="del" class="danger">Rennen löschen</button></div>`;

  view.oninput = e => {
    const f = e.target.dataset.f; if (!f) return;
    const num = ['swim', 'bike', 'run'].includes(f);
    r[f] = num ? Math.max(0, parseFloat(e.target.value) || 0) : e.target.value;
    if (num) { // abweichende Werte = eigene Distanz
      const p = PRESETS.find(x => x.key === r.preset);
      if (!p || p.swim !== r.swim || p.bike !== r.bike || p.run !== r.run) {
        r.preset = 'custom'; view.querySelector('[data-f=preset]').value = 'custom';
      }
    }
    Store.save();
    if (f === 'name') topBar.querySelector('h1').textContent = r.name || 'Unbenanntes Rennen';
  };
  view.onchange = e => {
    if (e.target.dataset.f !== 'preset') return;
    const p = PRESETS.find(x => x.key === e.target.value);
    r.preset = p.key;
    if (p.key !== 'custom') { r.swim = p.swim; r.bike = p.bike; r.run = p.run; }
    Store.save(); viewRaceInfo(r);
  };
  $('#copy').onclick = () => { const c = Store.copyRace(r.id); toast('Kopie angelegt'); location.hash = `#/race/${c.id}/info`; };
  $('#del').onclick = () => {
    if (confirm(`„${r.name || 'Unbenanntes Rennen'}“ endgültig löschen?`)) { Store.deleteRace(r.id); location.hash = '#/'; }
  };
}

/* ---------- Profil ---------- */
function viewProfile() {
  header('👤 Athletenprofil', { back: '#/' });
  tabs.hidden = true;
  const p = Store.state.profile;
  const f = (key, label, type = 'number', extra = '') =>
    `<div><label>${label}</label><input data-p="${key}" type="${type}" ${extra} value="${U.esc(p[key])}"></div>`;
  view.innerHTML = `
  <div class="card"><h2>Athlet</h2><div class="grid">
    ${f('name', 'Name', 'text')}${f('weight', 'Gewicht (kg)', 'number', 'min="30" step="0.5"')}
    ${f('ftp', 'FTP (Watt)', 'number', 'min="50" step="1"')}${f('bikeMass', 'Rad + Ausrüstung (kg)', 'number', 'min="5" step="0.5"')}
  </div></div>
  <div class="card"><h2>Tempo-Basiswerte</h2><div class="grid">
    ${f('swimPace', 'Schwimmen min:s / 100 m', 'text')}${f('runPace', 'Laufen min:s / km (flach)', 'text')}
  </div></div>
  <div class="card"><h2>Rad-Physik</h2><div class="grid">
    ${f('cda', 'CdA (m²)', 'number', 'min="0.15" max="0.6" step="0.005"')}${f('crr', 'Rollwiderstand Crr', 'number', 'min="0.001" max="0.02" step="0.0005"')}
  </div><div class="hint">CdA und Crr sind Schätzwerte (Zeitfahrposition etwa 0,22–0,32 m², Crr etwa 0,003–0,005). Sie fließen später in die Streckenberechnung ein.</div></div>
  <div class="card"><h2>Sicherung</h2>
    <div class="actions" style="margin-top:0"><button id="exp">Daten exportieren</button><button id="imp">Daten importieren</button></div>
    <input type="file" id="file" accept="application/json" hidden>
    <div class="hint">Alle Daten liegen nur in diesem Browser. Die Sicherung ist eine JSON-Datei mit Profil und Rennen.</div></div>`;
  view.oninput = e => {
    const k = e.target.dataset.p; if (!k) return;
    p[k] = e.target.type === 'number' ? (parseFloat(e.target.value) || 0) : e.target.value;
    Store.save();
  };
  view.onchange = null;
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Store.exportJson()], { type: 'application/json' }));
    a.download = `wettkampf-sicherung-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(a.href);
  };
  $('#imp').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      if (!confirm('Aktuelle Daten werden durch die Sicherung ersetzt. Fortfahren?')) return;
      Store.importJson(await file.text()); toast('Sicherung geladen'); viewProfile();
    } catch (err) { alert('Import fehlgeschlagen: ' + err.message); }
  };
}

/* ---------- Router ---------- */
function route() {
  view.oninput = view.onchange = null;
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  if (parts[0] === 'race' && parts[1]) viewRace(parts[1], parts[2] || 'info');
  else if (parts[0] === 'profile') viewProfile();
  else viewList();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
