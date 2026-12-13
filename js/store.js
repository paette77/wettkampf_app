/* Datenmodell, Speicherung, Hilfsfunktionen */
const U = {
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
  // "1:55" oder "5:30:00" -> Sekunden (0 bei leerer/ungültiger Eingabe)
  parseTime(t) {
    const str = String(t ?? '').trim();
    if (!str) return 0;
    const p = str.split(':').map(Number);
    if (p.some(n => isNaN(n) || n < 0)) return 0;
    return p.reduce((a, b) => a * 60 + b, 0);
  },
  fmtTime(sec, forceH) {
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h || forceH ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  },
  daysUntil(dateStr) {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    const target = new Date(y, m - 1, d), now = new Date();
    return Math.round((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  },
  fmtDate(dateStr) {
    if (!dateStr) return 'Datum offen';
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
  },
  clone: o => JSON.parse(JSON.stringify(o)),
  // Zahlen mit Komma ("22,5"): iOS verwirft sie in type="number" mit deutscher Tastatur
  parseNum(v) { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : n; },
  fmtNum(n) { return String(n ?? '').replace('.', ','); },
};

const PRESETS = [
  { key: 'sprint', name: 'Sprint', swim: 750, bike: 20, run: 5 },
  { key: 'olympic', name: 'Olympisch', swim: 1500, bike: 40, run: 10 },
  { key: 'middle', name: 'Mitteldistanz (70.3)', swim: 1900, bike: 90, run: 21.1 },
  { key: 'long', name: 'Langdistanz', swim: 3800, bike: 180, run: 42.2 },
  { key: 'custom', name: 'Eigene Distanz', swim: 0, bike: 0, run: 0 },
];

const SCHEMA = 1;
const KEY = 'wettkampf-app:v' + SCHEMA;

const DEFAULT_PROFILE = {
  name: '',
  weight: 70,        // kg Athlet
  bikeMass: 9,       // kg Rad + Ausrüstung
  ftp: 250,          // Watt
  cda: 0.30,         // m² (Schätzwert, Aeroposition)
  crr: 0.004,        // Rollwiderstand (Schätzwert)
  swimPace: '1:55',  // pro 100 m
  runPace: '5:30',   // pro km, flach
};

function newRaceData(preset) {
  const p = PRESETS.find(x => x.key === preset) || PRESETS[2];
  return {
    id: U.uid(), name: '', date: '', start: '08:00',
    preset: p.key, swim: p.swim, bike: p.bike, run: p.run,
    goal: '', notes: '',
    // Bereiche folgen in den nächsten Schritten
    pack: null, plan: null, fuel: null, pace: null,
    created: Date.now(),
  };
}

const Store = {
  state: null,
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* defekte Daten ignorieren */ }
    this.state = this.normalize(s);
    return this.state;
  },
  normalize(s) {
    if (!s || typeof s !== 'object') s = {};
    s.version = SCHEMA;
    s.profile = Object.assign({}, DEFAULT_PROFILE, s.profile);
    s.races = Array.isArray(s.races) ? s.races : [];
    // Eigene Vorlagen, rennübergreifend: pack = [{ id, name, items: [{ cat, t }] }]
    s.templates = Object.assign({ pack: [] }, s.templates);
    if (!Array.isArray(s.templates.pack)) s.templates.pack = [];
    if (!Array.isArray(s.products)) s.products = [];
    return s;
  },
  save() { localStorage.setItem(KEY, JSON.stringify(this.state)); },
  race(id) { return this.state.races.find(r => r.id === id); },
  addRace(preset) {
    const r = newRaceData(preset);
    this.state.races.push(r); this.save(); return r;
  },
  copyRace(id) {
    const src = this.race(id); if (!src) return null;
    const r = U.clone(src);
    r.id = U.uid(); r.name = (src.name || 'Rennen') + ' (Kopie)'; r.date = ''; r.created = Date.now();
    this.state.races.push(r); this.save(); return r;
  },
  deleteRace(id) { this.state.races = this.state.races.filter(r => r.id !== id); this.save(); },
  // Sortierung: kommende Rennen nach Datum, danach Rennen ohne Datum, danach vergangene
  sortedRaces() {
    const rank = r => { const d = U.daysUntil(r.date); return d === null ? [1, r.created] : d >= 0 ? [0, d] : [2, -d]; };
    return [...this.state.races].sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1]; });
  },
  exportJson() { return JSON.stringify(this.state, null, 2); },
  importJson(text) {
    const s = JSON.parse(text);
    if (!s || !Array.isArray(s.races) || typeof s.profile !== 'object') throw new Error('Keine gültige Sicherung');
    this.state = this.normalize(s);
    this.save();
  },
};
Store.load();

/* Zeitfelder als Auswahlräder (scrollbar wie beim Rennplan): hms = Std:Min:Sek, ms = Min:Sek.
   Der Wert steckt in einem versteckten Eingabefeld mit den übergebenen Attributen. */
function timeSel(attrs, value, mode, dflt) {
  const sec = U.parseTime(value) || U.parseTime(dflt) || 0;
  const h = Math.floor(sec / 3600), m = mode === 'hms' ? Math.floor(sec % 3600 / 60) : Math.floor(sec / 60), sc = sec % 60;
  const opts = (n, cur) => Array.from({ length: n }, (_, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${String(i).padStart(2, '0')}</option>`).join('');
  const unit = t => `<span class="muted small">${t}</span>`;
  return `<div class="tsel" data-mode="${mode}"><input type="hidden" ${attrs} value="${U.esc(value)}">
    ${mode === 'hms' ? `<select data-tp="h" aria-label="Stunden">${opts(24, h)}</select>${unit('h')}` : ''}
    <select data-tp="m" aria-label="Minuten">${opts(60, mode === 'hms' ? m : Math.min(m, 59))}</select>${unit('min')}
    <select data-tp="s" aria-label="Sekunden">${opts(60, sc)}</select>${unit('s')}</div>`;
}
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.tp) return;
  const box = t.closest('.tsel'), hid = box.querySelector('input[type=hidden]');
  const v = k => +(box.querySelector(`[data-tp="${k}"]`) || { value: 0 }).value, p2 = n => String(n).padStart(2, '0');
  const h = v('h'), m = v('m'), sc = v('s');
  hid.value = !h && !m && !sc ? '' : box.dataset.mode === 'hms' ? `${h}:${p2(m)}:${p2(sc)}` : `${m}:${p2(sc)}`;
  hid.dispatchEvent(new Event('input', { bubbles: true }));
});
