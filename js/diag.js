/* Leistungsdiagnostik: PDF lokal im Browser lesen (pdf.js, kein Upload) und Messwerte per Textmuster finden */
const DIAG_FIELDS = [
  ['ftp', 'Schwellenleistung / FTP (W)', 'W'],
  ['lt1', 'Aerobe Schwelle LT1 (W)', 'W'],
  ['hf', 'Herzfrequenz an der Schwelle (bpm)', 'bpm'],
  ['vo2', 'VO₂max (ml/min/kg)', ''],
  ['runKmh', 'Laufgeschwindigkeit an der Schwelle (km/h)', 'km/h'],
  ['cho', 'Max. KH-Verwertung (g/h)', 'g/h'],
  ['sweat', 'Schweißrate (ml/h)', 'ml/h'],
];

let _pdfLoading = null;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve();
  if (!_pdfLoading) _pdfLoading = new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = 'lib/pdf.min.js';
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; ok(); };
    s.onerror = () => { _pdfLoading = null; fail(new Error('PDF-Leser konnte nicht geladen werden')); };
    document.head.appendChild(s);
  });
  return _pdfLoading;
}

async function pdfToText(file) {
  await loadPdfJs();
  const doc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const items = (await (await doc.getPage(p)).getTextContent()).items.filter(i => i.str && i.str.trim());
    const lines = [];
    items.forEach(i => {
      const y = i.transform[5], x = i.transform[4];
      let l = lines.find(l => Math.abs(l.y - y) < 3);
      if (!l) lines.push(l = { y, parts: [] });
      l.parts.push({ x, s: i.str });
    });
    lines.sort((a, b) => b.y - a.y).forEach(l => { out += l.parts.sort((a, b) => a.x - b.x).map(q => q.s.trim()).join(' ') + '\n'; });
  }
  return out;
}

const _num = s => parseFloat(String(s).replace(',', '.'));
// erstes Zahl+Einheit-Muster nach einer Bezeichnung (gleiche Zeile), Wert im erlaubten Bereich
function diagFind(text, labels, unit, min, max, gap = 70) {
  const re = new RegExp(String.raw`(?:${labels})[^\n]{0,${gap}}?(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:${unit})`, 'gi');
  let m; while ((m = re.exec(text))) { const v = _num(m[1]); if (v >= min && v <= max) return { v, unit: '' }; }
  return null;
}

function parseDiagnostic(text) {
  const t = text.replace(/₂/g, '2').replace(/ /g, ' ').replace(/[ \t]+/g, ' ');
  const res = {}, hit = (k, f) => { if (f) res[k] = f.v; return f; };
  const thr = 'ftp|iat|ind(?:ividuelle)?\\.? ?anaerobe schwelle|anaerobe schwelle|lt ?2|dauerleistungsgrenze|schwellenleistung|mlss|ventilatorische schwelle 2|vt ?2';
  hit('ftp', diagFind(t, thr, 'w(?:att)?\\b', 60, 600));
  hit('lt1', diagFind(t, 'lt ?1|(?<!an)aerobe schwelle|grundlagenausdauer|vt ?1', 'w(?:att)?\\b', 40, 500));
  hit('hf', diagFind(t, `${thr}|schwelle`, 'bpm|/ ?min|s/min|schl(?:äge|aege)/min', 90, 215, 90));
  hit('vo2', diagFind(t, 'vo2 ?(?:max|peak)|maximale sauerstoffaufnahme', 'ml ?/ ?(?:min ?/ ?kg|kg ?/ ?min)|ml ?/ ?\\(kg\\)?', 20, 95, 60));
  hit('runKmh', diagFind(t, `${thr}|schwelle`, 'km ?/ ?h', 6, 25, 90));
  hit('cho', diagFind(t, '(?:kh|kohlenhydrat\\w*)[ -]?(?:oxidation|verbrennung|umsatz|verwertung)\\w*|max(?:imale)? kh', 'g ?/ ?(?:h|std)', 20, 200, 60));
  const sw = diagFind(t, 'schwei(?:ß|ss)rate|sweat ?rate|schwei(?:ß|ss)verlust', '(?:l|ml) ?/ ?(?:h|std)', 0.2, 3000, 60);
  if (sw) res.sweat = sw.v < 10 ? Math.round(sw.v * 1000) : sw.v;
  return res;
}


/* ---------- Trainingszonen mit KH-/Fettverbrauch ---------- */
const _rangeRe = /(\d+(?:[.,]\d+)?)\s*[–—-]\s*(\d+(?:[.,]\d+)?)\s*g\s*\/\s*h|(\d+(?:[.,]\d+)?)\s*g\s*\/\s*h/gi;
function _cols(line) {
  const out = []; let m; _rangeRe.lastIndex = 0;
  while ((m = _rangeRe.exec(line))) out.push(m[1] ? [_num(m[1]), _num(m[2])] : [_num(m[3]), _num(m[3])]);
  return out;
}
function parseZones(text) {
  const lines = text.replace(/₂/g, '2').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const heads = [];
  lines.forEach((l, i) => {
    const m = l.match(/^(.*[A-Za-zÄÖÜäöüß].*?)\s*\(([A-Za-z][A-Za-z0-9]{0,3})\)\s*(.*)$/);
    if (m && !/g ?\/ ?h|kcal/i.test(l)) heads.push({ i, name: m[1].replace(/^[^\wÄÖÜäöü]+/, '').trim(), abbr: m[2], rest: m[3] });
  });
  const zones = [];
  heads.forEach((h, n) => {
    const end = n + 1 < heads.length ? heads[n + 1].i : lines.length;
    // Leistungswerte: Zahlen/Striche in der Kopfzeile, sonst folgende Zeilen aus reinen Zahlen
    let tok = (h.rest.match(/-|–|\d+(?:[.,]\d+)?/g) || []).slice();
    for (let j = h.i + 1; j < end && tok.length < 3; j++) {
      if (/^[-–\d.,\s]+$/.test(lines[j])) tok = tok.concat(lines[j].match(/-|–|\d+(?:[.,]\d+)?/g) || []); else break;
    }
    const pw = tok.slice(0, 3).map(x => /^\d/.test(x) ? _num(x) : null);
    const labelIdx = [], ghLines = [];
    for (let j = h.i + 1; j < end; j++) {
      const l = lines[j];
      if (/kohlenhydrat|carbohydrate|\bkh\b|carbs?/i.test(l) && !/g ?\/ ?h/i.test(l)) labelIdx.push({ j, kind: 'carb' });
      else if (/fett|\bfat\b/i.test(l) && !/g ?\/ ?h/i.test(l)) labelIdx.push({ j, kind: 'fat' });
      if (/g ?\/ ?h/i.test(l)) ghLines.push(j);
    }
    const z = { name: h.name, abbr: h.abbr, min: pw[0] ?? null, max: pw[1] ?? null, tgt: pw[2] ?? null, carb: null, fat: null };
    const before = labelIdx.length && ghLines.length && ghLines[0] < labelIdx[0].j;
    const acc = { carb: [], fat: [] };
    ghLines.forEach(j => {
      let kind = null;
      if (before) { const nx = labelIdx.find(L => L.j > j); kind = nx ? nx.kind : (labelIdx.length ? labelIdx[labelIdx.length - 1].kind : null); }
      else { const pv = labelIdx.filter(L => L.j < j); kind = pv.length ? pv[pv.length - 1].kind : null; }
      if (!kind) kind = acc.carb.length ? 'fat' : 'carb';
      acc[kind].push(..._cols(lines[j]));
    });
    ['carb', 'fat'].forEach(k => { if (acc[k].length) { const c = acc[k].slice(0, 3); while (c.length < 3) c.unshift(null); z[k] = c; } });
    if (z.carb || z.fat) zones.push(z);
  });
  return zones;
}

// Verbrauch (g/h) bei Leistung P aus den Zonenwerten (Mittel der Spannen, linear zwischen den Eckpunkten)
function zoneBurn(zones, P, kind) {
  const pts = [];
  (zones || []).forEach(z => {
    const c = z[kind]; if (!c) return;
    const mid = r => r ? (r[0] + r[1]) / 2 : null;
    if (z.min != null && mid(c[0]) != null) pts.push([z.min, mid(c[0])]);
    if (z.max != null && mid(c[1]) != null) pts.push([z.max, mid(c[1])]);
  });
  pts.sort((a, b) => a[0] - b[0]);
  if (!pts.length) return null;
  if (P <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (P <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (P - x0) / (x1 - x0); }
  }
  return pts[pts.length - 1][1];
}

function zonesHtml(zones) {
  const rg = r => r ? (r[0] === r[1] ? U.fmtNum(r[0]) : `${U.fmtNum(r[0])}–${U.fmtNum(r[1])}`) : '–';
  return `<div style="overflow-x:auto"><table class="seg"><thead><tr><th>Zone</th><th>Watt</th><th>KH g/h</th><th>Fett g/h</th></tr></thead><tbody>${zones.map(z => `<tr><td><b>${U.esc(z.abbr)}</b><br><span class="muted small">${U.esc(z.name)}</span></td>
    <td>${z.min != null ? U.fmtNum(z.min) : '–'}–${z.max != null ? U.fmtNum(z.max) : '–'}${z.tgt ? `<br><span class="muted small">Ziel ${U.fmtNum(z.tgt)}</span>` : ''}</td>
    <td>${z.carb ? rg(z.carb[2] || z.carb[1]) : '–'}</td><td>${z.fat ? rg(z.fat[2] || z.fat[1]) : '–'}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted small" style="margin:6px 0 0">Verbrauch bei der Zielleistung der Zone. Zwischen den Zonen rechnet die App linear.</p>`;
}

/* ---------- Profil-Kachel (einklappbar) ---------- */
let _dgOpen = false;
function diagHtml(p, numFieldFn) {
  const D = p.diag, dv = D ? D.v : {};
  return `<div class="section-title">Leistungsdiagnostik</div>
  <details class="card" id="dgBox" ${_dgOpen || D ? 'open' : ''}><summary><b>Messwerte aus der Diagnostik</b> <span class="muted small">${D ? '· ' + U.esc(D.file || 'Eigene Eingabe') : '· optional'}</span></summary>
    <div class="stack" style="margin-top:10px">
      <p class="muted small" style="margin:0">Importiere das PDF deiner Diagnostik. Es wird nur in deinem Browser gelesen, nichts wird hochgeladen. Die App sucht nach Schwelle, Herzfrequenz, VO₂max, KH-Verwertung und Schweißrate. Prüfe die Werte; bei gescannten PDFs trägst du sie von Hand ein.</p>
      <div style="display:flex;gap:8px"><button class="btn secondary block" id="dgBtn">PDF importieren</button><button class="btn ghost" id="dgClear" ${D ? '' : 'hidden'}>Entfernen</button></div>
      <input type="file" id="dgFile" accept="application/pdf,.pdf" hidden>
      <p class="small" id="dgInfo" style="margin:0">${D ? `<span class="muted">${U.esc(D.date || '')}${D.found != null ? ` · ${D.found} Werte gefunden` : ''}</span>` : ''}</p>
      <div class="grid2">${DIAG_FIELDS.map(([k, l]) => numFieldFn(`data-dg="${k}"`, l, dv[k] ?? '')).join('')}</div>
      <div class="actions"><button class="btn secondary" id="dgFtp">FTP ins Profil übernehmen</button></div>
      <b class="small">Verbrauch nach Leistung (Trainingszonen)</b>
      ${D && D.zones && D.zones.length ? zonesHtml(D.zones) : '<p class="muted small" style="margin:0">Noch keine Zonen. Sie werden aus dem PDF gelesen, wenn es eine Tabelle mit Zonen und „Kohlenhydrate … g/h“ enthält. Sonst kopiere die Tabelle aus deinem Portal und füge sie hier ein.</p>'}
      <textarea id="dgPaste" rows="4" placeholder="Tabelle hier einfügen (Zonen mit Watt und g/h)" style="width:100%"></textarea>
      <div class="actions"><button class="btn secondary" id="dgParse">Eingefügten Text auswerten</button></div>
      <p class="muted small" style="margin:0">KH-Verwertung und Schweißrate kannst du im Tab „Verpflegung“ eines Rennens als Ziel übernehmen.</p>
    </div></details>`;
}

// Eingabe-Handler fürs Profil (true, wenn behandelt)
function diagInput(p, t) {
  if (!t.dataset.dg) return false;
  const D = p.diag = p.diag || { file: '', date: new Date().toLocaleDateString('de-DE'), v: {} };
  D.v[t.dataset.dg] = t.value.trim() === '' ? undefined : U.parseNum(t.value);
  return true;
}

function diagBind(p, redraw) {
  const q = s => document.querySelector(s);
  q('#dgBox').ontoggle = e => { _dgOpen = e.target.open; };
  q('#dgBtn').onclick = () => q('#dgFile').click();
  q('#dgFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    q('#dgInfo').textContent = 'Lese PDF …';
    try {
      const text = await pdfToText(f), v = parseDiagnostic(text), n = Object.keys(v).length;
      if (!text.trim()) throw new Error('Kein Text im PDF gefunden (vermutlich ein Scan). Trage die Werte von Hand ein.');
      const zones = parseZones(text);
      p.diag = { file: f.name, date: new Date().toLocaleDateString('de-DE'), found: n, v, zones };
      _dgOpen = true; Store.save(); toast(n || zones.length ? `${n} Werte, ${zones.length} Zonen gefunden, bitte prüfen` : 'Keine Werte erkannt, bitte von Hand eintragen'); redraw();
    } catch (err) { q('#dgInfo').textContent = ''; alert('PDF konnte nicht gelesen werden: ' + err.message); }
    e.target.value = '';
  };
  q('#dgParse').onclick = () => {
    const txt = q('#dgPaste').value, zones = parseZones(txt), v = parseDiagnostic(txt);
    if (!zones.length && !Object.keys(v).length) { toast('Im Text nichts erkannt'); return; }
    const D = p.diag = p.diag || { file: 'Eingefügter Text', date: new Date().toLocaleDateString('de-DE'), v: {} };
    if (zones.length) D.zones = zones;
    Object.assign(D.v, v); _dgOpen = true; Store.save(); toast(`${zones.length} Zonen gefunden`); redraw();
  };
  q('#dgClear').onclick = () => { if (confirm('Diagnostik-Werte entfernen?')) { delete p.diag; Store.save(); redraw(); } };
  q('#dgFtp').onclick = () => {
    const ftp = p.diag && p.diag.v.ftp;
    if (ftp > 0) { p.ftp = Math.round(ftp); Store.save(); toast(`FTP ${p.ftp} W übernommen`); redraw(); } else toast('Kein FTP-Wert eingetragen');
  };
}
