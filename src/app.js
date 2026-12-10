'use strict';
const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
const INK = rgb(0.05, 0.1, 0.55);
// Table frame corners (TL, TR, BL, BR) of pages 1-5 on the reference scan, page width = 1000.
// All field positions below are given in the same coordinates.
const REF = [
  [[108.9,575],[913.7,575],[110.3,1285],[915.2,1284]],
  [[118.5,86],[923.4,88],[118.5,1222],[924.1,1223]],
  [[109.6,87],[914.2,88],[111.2,1253],[915.7,1254]],
  [[115,88],[918.5,90],[114.3,1229],[918.5,1231]],
  [[109.6,83],[914.1,86],[108.9,988],[913.9,990]],
];

/* ---------- questions and where their answers go ---------- */
const yn = (id, label, p, nx, jx, y, extra) =>
  ({ id, label, type: 'choice', p, options: [['nein', 'Nein', nx, y], ['ja', 'Ja', jx, y]], ...extra });
const txt = (id, label, p, x, ys, w, extra) => ({ id, label, type: 'text', p, x, ys, w, ...extra });
const date = (id, label, p, xs, y, extra) => ({ id, label, type: 'date', p, xs, y, ...extra });
const time = (id, label, p, xs, y, extra) => ({ id, label, type: 'time', p, xs, y, ...extra });
const when = (id, val = 'ja') => ({ show: a => a[id] === val });

const car = [];
[['art', '4.1.1 Art des Fahrzeugs', [456]], ['kz', '4.1.2 Kennzeichen / Nationalität', [491]],
 ['fahrer', '4.1.3 Fahrer/in (Name, Anschrift)', [524, 541, 558, 575]],
 ['halter', '4.1.4 Halter/in (Name, Anschrift)', [600, 617, 634, 651]],
 ['vers', '4.1.5 Kfz-Haftpflichtversicherung (Name, Anschrift)', [677, 694, 711, 728]],
 ['nr', '4.1.6 Versicherungsschein- / Schaden-Nr.', [754, 771]]].forEach(([k, label, ys]) => {
  car.push(txt('own_' + k, label + ' – eigenes Fahrzeug', 4, 441, ys, 222, when('fz')));
  car.push(txt('oth_' + k, label + ' – Fremdfahrzeug', 4, 678, ys, 232, when('fz')));
});
const lawyer = (k, who, bx, nx, ax, x2, w) => [
  yn(k + '_anw', `4.1.7 Rechtliche Vertretung eingeschaltet? (${who})`, 4, bx, bx, 0,
     { ...when('fz'), options: [['nein', 'Nein', bx, 813], ['ja', 'Ja', bx, 843]] }),
  txt(k + '_anwn', `Name der Vertretung (${who})`, 4, nx, [894], w, when(k + '_anw')),
  txt(k + '_anwa', `Anschrift der Vertretung (${who})`, 4, ax, [984], w - 20, when(k + '_anw')),
];

const STEPS = [
  { title: '1. Fragebogen', files: true },
  { title: '2. Zeit & Ort', fields: [
    date('datum', '1.1 Unfalldatum', 1, [232, 283, 351], 664),
    time('uhr', 'Uhrzeit des Unfalls', 1, [530, 581], 664),
    time('az_von', '1.2 Arbeitsbeginn am Unfalltag', 1, [236, 286], 742),
    time('az_bis', 'Arbeitsende am Unfalltag', 1, [518, 568], 742),
    yn('pause', '1.3 Unfall in der Arbeitspause?', 1, 175, 254, 807),
    time('p_von', '1.3.1 Pause von', 1, [213, 265], 886, when('pause')),
    time('p_bis', 'Pause bis', 1, [335, 385], 886, when('pause')),
    txt('p_zweck', '1.3.2 Wozu haben Sie den Arbeitsplatz verlassen?', 1, 165, [956, 983], 735, when('pause')),
    txt('p_wohin', '1.3.3 Wohin wollten Sie?', 1, 165, [1049, 1076], 735, when('pause')),
    txt('p_km', '1.3.4 Entfernung vom Arbeitsplatz: Kilometer', 1, 170, [1146], 130, when('pause')),
    txt('p_std', 'Stunden', 1, 385, [1146], 130, when('pause')),
    txt('p_min', 'Minuten', 1, 595, [1146], 130, when('pause')),
    txt('ort', '1.4 Wo genau war der Unfall? (Orts- und Straßenangaben)', 1, 163, [1262, 1279], 745),
    txt('stelle', '1.5 An welcher Stelle? (Fahrbahn, Radweg, Gehweg …)', 2, 172, [121, 137], 745),
  ] },
  { title: '3. Weg', fields: [
    txt('woher', '2.1 Woher kamen Sie? (genaue Anschrift)', 2, 172, [200, 215], 745),
    txt('wohin', '2.2 Wohin wollten Sie? (genaue Anschrift)', 2, 172, [257, 272], 745),
    { id: 'beginn_art', label: '2.3 Wann begann der Weg?', type: 'choice', p: 2, options: [
      ['wohnung', 'Wohnung verlassen (Hinweg)', 184, 351], ['abeginn', 'Arbeitsbeginn (Hinweg)', 184, 384],
      ['verlassen', 'Arbeitsstätte verlassen (Rückweg)', 184, 450], ['ende', 'Tatsächliches Arbeitsende (Rückweg)', 184, 483]] },
    time('beginn', 'um', 2, null, null, { show: a => !!a.beginn_art,
      at: a => ({ wohnung: [[406, 451], 357], abeginn: [[425, 470], 390], verlassen: [[425, 470], 457], ende: [[421, 466], 490] })[a.beginn_art] }),
    txt('beginn_zusatz', 'Ergänzung dazu (optional)', 2, 545, [450, 468, 486], 370,
        { hint: 'Zum Beispiel, wenn Sie danach zu Hause weiterarbeiten wollten.' }),
    txt('gew_weg', '2.4 Ihr gewöhnlicher Weg zwischen Wohnung und Arbeit', 2, 176, [555, 576, 598], 735, { area: true }),
    txt('mittel', '2.5 Womit legen Sie den Weg gewöhnlich zurück?', 2, 176, [660, 675], 735),
    yn('direkt', '2.6 Ist dies der direkte Weg zwischen Wohnung und Arbeitsstätte?', 2, 189, 604, 723),
    txt('direkt_weil', 'Nein, weil …', 2, 178, [764, 802, 830], 730, { ...when('direkt', 'nein'), area: true, first: [282, 729, 270],
        hint: 'Auch Umwege, um ein Kind zur Betreuung zu bringen oder abzuholen, hier angeben.' }),
    txt('genommen', '2.7 Welchen Weg haben Sie am Unfalltag genommen?', 2, 178, [898, 936, 964], 730, { area: true }),
    yn('besorg', '2.8.1 Falls abweichend: Besorgungen oder Besuche gemacht bzw. geplant?', 2, 189, 268, 1062),
    txt('b_grund', '2.8.2 Aus welchem Grund sind Sie abgewichen?', 2, 176, [1141, 1179, 1205], 730, when('besorg')),
    txt('b_was', '2.8.3 Welche Besorgungen bzw. welches Ziel? (mit Anschrift)', 3, 170, [160, 188], 730, when('besorg')),
    { id: 'b_wann', label: '2.8.4 Unfall vor, während oder nach der Besorgung?', type: 'choice', p: 3,
      options: [['vor', 'Vor', 181, 247], ['waehrend', 'Während', 260, 247], ['danach', 'Danach', 375, 247]], ...when('besorg') },
    time('b_von', '2.8.5 Aufenthalt von', 3, [217, 267], 332, when('besorg')),
    time('b_bis', 'bis', 3, [378, 429], 332, when('besorg')),
    txt('b_mittel', '2.8.6 Wie haben Sie diesen Weg zurückgelegt?', 3, 170, [385, 400], 740, when('besorg')),
  ] },
  { title: '4. Hergang', fields: [
    txt('hergang', '3.1 Wie ereignete sich der Unfall?', 3, 170, [482, 520, 558, 590], 730, { area: true }),
    txt('begleit', '3.2 Wer hat Sie begleitet? (Name, Anschrift)', 3, 170, [640, 654], 740),
    txt('zeuge', '3.3 Zeugen (Name, Anschrift)', 3, 170, [698, 712], 740),
    txt('zuerst', '3.4 Wer ist zuerst hinzugekommen?', 3, 170, [757, 771], 740),
    txt('hilfe', '3.5 Wer hat erste Hilfe geleistet?', 3, 170, [815, 829], 740),
    txt('arzt', '3.6 Arztpraxis / Krankenhaus (Name, Anschrift)', 3, 170, [868, 887], 740, { area: true }),
    txt('arzt_wann', 'Wann waren Sie dort? (Tag, Uhrzeit)', 3, 170, [934, 950], 740),
    txt('folgen', '3.7 Beschwerden / Unfallfolgen', 3, 170, [1008, 1046, 1073], 730, { area: true }),
    yn('weiter', '3.8 Nach dem Unfall (weiter) gearbeitet?', 3, 182, 261, 1134),
    date('weiter_d', 'bis (Datum)', 3, [343, 388, 449], 1140, when('weiter')),
    time('weiter_t', 'um', 3, [587, 633], 1140, when('weiter')),
    yn('wieder', '3.9 Arbeit wieder aufgenommen?', 3, 182, 261, 1228),
    date('wieder_d', 'am (Datum)', 3, [345, 390, 451], 1234, when('wieder')),
    time('wieder_t', 'um', 3, [590, 635], 1234, when('wieder')),
    yn('polizei', '3.10 Polizeiliche oder sonstige Feststellungen?', 4, 186, 265, 152),
    txt('polizei_wer', 'Von wem? (Name, Anschrift, Aktenzeichen)', 4, 174, [196, 222], 730, { ...when('polizei'), first: [555, 158, 345] }),
    yn('alk', '3.11 Vor dem Unfall Alkohol getrunken?', 4, 186, 265, 282),
    txt('alk_was', 'Art und Menge', 4, 309, [289], 282, when('alk')),
  ] },
  { title: '5. Beteiligte', fields: [
    yn('fz', '4.1 War ein anderes Fahrzeug beteiligt?', 4, 186, 265, 374),
    ...car,
    ...lawyer('own', 'eigenes Fahrzeug', 456, 492, 510, 443, 168),
    ...lawyer('oth', 'Fremdfahrzeug', 693, 728, 746, 679, 180),
    yn('zustand', '4.2 Lag es an Glätte, schadhaften Wegen, Gebäudemängeln o. Ä.?', 4, 186, 265, 1108),
    txt('zustand_was', '4.2.1 Worauf genau?', 4, 174, [1187, 1213], 730, when('zustand')),
    txt('zustand_wer', '4.2.2 Wer hat dort die Verkehrssicherungspflicht?', 5, 170, [139, 167], 730, when('zustand')),
    yn('person', '4.3 War eine andere Person oder ein Tier beteiligt?', 5, 180, 259, 228),
    txt('person_wie', '4.3.1 In welcher Weise?', 5, 170, [309, 334], 730, when('person')),
    txt('person_wer', '4.3.2 Name(n) und Anschrift(en)', 5, 170, [407, 433], 730, when('person')),
    txt('person_vers', '4.3.3 Deren Versicherung (Name, Anschrift, Nr.)', 5, 170, [521, 546], 730, when('person')),
  ] },
  { title: '6. Skizze', sketch: true },
  { title: '7. Kontakt', fields: [
    txt('az', 'Unser Zeichen (steht oben auf dem Fragebogen; für die Anlagen)', 0),
    txt('name', 'Ihr Name (für die Anlagen)', 0),
    txt('tel', 'Telefon', 5, 264, [1066], 215),
    txt('handy', 'Handy', 5, 264, [1101], 215),
    txt('fax', 'Fax', 5, 264, [1133], 215),
    txt('u_ort', 'Ort (Unterschriftszeile)', 5, 120, [1217], 225),
    date('u_datum', 'Datum (Unterschriftszeile)', 5, null, 1217, { whole: 400 }),
  ] },
  { title: '8. PDF & Unterschrift', output: true },
];
const FIELDS = STEPS.flatMap(s => s.fields || []);

/* ---------- state ---------- */
const A = {};
const state = { blank: null, frames: null, signed: null, step: 0, version: 0, signedAt: 0, url: null,
  sketch: { img: null, tool: 'A', marks: {}, lines: { actual: [], direct: [], planned: [] } } };
const changed = () => { state.version++; };

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
const bytesOf = async file => new Uint8Array(await file.arrayBuffer());

/* ---------- reading the blank form ---------- */
async function analyse(bytes) {
  const doc = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  if (doc.numPages < 5) throw new Error('Der Scan braucht alle 5 Seiten (gefunden: ' + doc.numPages + ').');
  const frames = [];
  for (let i = 1; i <= 5; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 1000 / page.getViewport({ scale: 1 }).width });
    const c = el('canvas', { width: Math.round(viewport.width), height: Math.round(viewport.height) });
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport, intent: 'print' }).promise;
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const gray = new Uint8Array(c.width * c.height);
    for (let k = 0; k < gray.length; k++) gray[k] = (d[4*k] * 3 + d[4*k+1] * 6 + d[4*k+2]) / 10;
    const found = findFrame(gray, c.width, c.height);
    const ref = REF[i - 1];
    const ok = found && [[0, 1, 0], [2, 3, 0], [0, 2, 1], [1, 3, 1]].every(([p, q, axis]) =>
      Math.abs((found[q][axis] - found[p][axis]) / (ref[q][axis] - ref[p][axis]) - 1) < 0.12);
    frames.push({ corners: ok ? found : ref, ok, viewport });
  }
  return frames;
}
// reference coordinates -> PDF user space of the scanned page
function mapper(i) {
  const ref = REF[i], { corners: c, viewport } = state.frames[i];
  const L = ref[0][0], R = ref[1][0], T = ref[0][1], B = ref[2][1];
  return (x, y) => {
    const u = (x - L) / (R - L), v = (y - T) / (B - T);
    const mix = k => (c[0][k]*(1-u) + c[1][k]*u) * (1-v) + (c[2][k]*(1-u) + c[3][k]*u) * v;
    return viewport.convertToPdfPoint(mix(0), mix(1));
  };
}

/* ---------- writing the PDF ---------- */
let missing = new Set();
function safe(font, s) { // the built-in PDF font only knows Western European characters
  return [...s.normalize('NFC')].map(ch => {
    try { font.encodeText(ch); return ch; } catch {
      missing.add(ch);
      const base = ({ 'ı': 'i', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D' })[ch] || ch.normalize('NFD').replace(/\p{M}/gu, '');
      try { font.encodeText(base); return base; } catch { return '?'; }
    }
  }).join('');
}
function wrap(font, text, size, width) {
  const out = [], max = typeof width === 'function' ? width : () => width;
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (line && font.widthOfTextAtSize(next, size) > max(out.length)) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
  }
  return out;
}
const fmtDate = v => v ? v.split('-').reverse().join('.') : '';
const visible = f => !f.show || f.show(A);

async function build() {
  missing = new Set();
  const doc = await PDFDocument.load(state.blank.slice());
  while (doc.getPageCount() > 5) doc.removePage(5);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages(), maps = [0,1,2,3,4].map(mapper), extra = [];
  const unit = i => state.frames[i].viewport.width / state.frames[i].viewport.scale / 1000; // points per reference unit
  function put(p, x, y, s, size) {
    const map = maps[p - 1], [px, py] = map(x, y), [qx, qy] = map(x + 100, y);
    pages[p - 1].drawText(s, { x: px, y: py, size: size * unit(p - 1) / 0.612, font, color: INK,
      rotate: degrees(Math.atan2(qy - py, qx - px) * 180 / Math.PI) });
  }
  const centred = (p, x, y, s) => put(p, x - font.widthOfTextAtSize(s, 9) / 0.612 / 2, y, s, 9);
  function cross(p, x, y) {
    const map = maps[p - 1];
    for (const [a, b] of [[[-7,-7],[7,7]], [[-7,7],[7,-7]]]) {
      const [x1, y1] = map(x + a[0], y + a[1]), [x2, y2] = map(x + b[0], y + b[1]);
      pages[p - 1].drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 1.3, color: INK });
    }
  }
  for (const f of FIELDS) {
    const v = A[f.id];
    if (!f.p || !v || !visible(f)) continue;
    if (f.type === 'choice') {
      const o = f.options.find(o => o[0] === v);
      if (o) cross(f.p, o[2], o[3]);
    } else if (f.type === 'date') {
      if (f.whole) put(f.p, f.whole, f.y, fmtDate(v), 9);
      else fmtDate(v).split('.').forEach((s, i) => centred(f.p, f.xs[i], f.y, s));
    } else if (f.type === 'time') {
      const [xs, y] = f.at ? f.at(A) : [f.xs, f.y];
      v.split(':').slice(0, 2).forEach((s, i) => centred(f.p, xs[i], y, s));
    } else {
      const text = safe(font, v.trim());
      const slots = [...(f.first ? [f.first] : []), ...f.ys.map(y => [f.x, y, f.w])];
      const width = i => (slots[i] || slots[slots.length - 1])[2] * 0.612;
      let size = 9, lines = wrap(font, text, size, width);
      const fits = () => lines.length <= slots.length && lines.every((l, i) => font.widthOfTextAtSize(l, size) <= width(i));
      while (!fits() && size > 6.5) { size -= 0.5; lines = wrap(font, text, size, width); }
      if (fits()) lines.forEach((l, i) => put(f.p, slots[i][0], slots[i][1], l, size));
      else { put(f.p, f.x, f.ys[0], 'siehe Ergänzungsblatt', 9); extra.push([f.label, text]); }
    }
  }

  const head = safe(font, [A.az && 'Unser Zeichen: ' + A.az, A.name, A.datum && 'Unfall vom ' + fmtDate(A.datum)].filter(Boolean).join('     '));
  const newPage = title => {
    const pg = doc.addPage([595.28, 841.89]);
    pg.drawText(title, { x: 40, y: 800, size: 13, font: bold });
    pg.drawText(head, { x: 40, y: 782, size: 9, font });
    return pg;
  };
  const sk = state.sketch;
  if (sk.img) {
    put(5, 170, 700, 'Siehe Anlage: Skizze zum Unfall.', 9);
    const png = await doc.embedPng(sketchCanvas().toDataURL('image/png'));
    const pg = newPage('Anlage zu 4.4 – Skizze zum Unfall');
    const k = Math.min(515 / png.width, 640 / png.height);
    pg.drawImage(png, { x: 40, y: 765 - png.height * k, width: png.width * k, height: png.height * k });
    let y = 765 - png.height * k - 18;
    for (const [key, label, color, dash] of ROUTES) {
      if (sk.lines[key].length < 2) continue;
      pg.drawLine({ start: { x: 40, y: y + 3 }, end: { x: 72, y: y + 3 }, thickness: 2.5, color: rgb(...color), dashArray: dash.map(d => d / 3) });
      pg.drawText(label, { x: 80, y, size: 9, font });
      y -= 14;
    }
    pg.drawText('A = Arbeitsstätte, X = Unfallstelle, W = Wohnung', { x: 40, y: y - 2, size: 9, font });
  }
  if (extra.length) {
    let pg = newPage('Ergänzungsblatt'), y = 755;
    const line = (s, f) => {
      if (y < 50) { pg = newPage('Ergänzungsblatt (Fortsetzung)'); y = 755; }
      pg.drawText(s, { x: 40, y, size: 10, font: f });
      y -= 14;
    };
    for (const [label, text] of extra) {
      wrap(bold, safe(bold, label), 10, 515).forEach(l => line(l, bold));
      wrap(font, text, 10, 515).forEach(l => line(l, font));
      y -= 8;
    }
  }
  if (state.signed) await insertSigned(doc);
  return doc.save();
}

async function insertSigned(doc) {
  const { bytes, type, page } = state.signed;
  const old = doc.getPage(page - 1).getSize();
  if (type === 'pdf') {
    const src = await PDFDocument.load(bytes.slice());
    const [copy] = await doc.copyPages(src, [0]);
    doc.removePage(page - 1);
    doc.insertPage(page - 1, copy);
  } else {
    const img = type === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    doc.removePage(page - 1);
    const pg = doc.insertPage(page - 1, [old.width, old.height]);
    const k = Math.min(old.width / img.width, old.height / img.height);
    pg.drawImage(img, { x: (old.width - img.width * k) / 2, y: (old.height - img.height * k) / 2, width: img.width * k, height: img.height * k });
  }
}

/* ---------- sketch ---------- */
const ROUTES = [
  ['actual', 'Tatsächlicher Weg am Unfalltag', [0.84, 0, 0], []],
  ['direct', 'Direkter Weg zwischen Wohnung und Arbeitsstätte', [0, 0, 0], [30, 20]],
  ['planned', 'Geplanter, nicht mehr zurückgelegter Weiterweg', [0.35, 0.35, 0.35], [8, 12]],
];
function sketchCanvas(c = el('canvas')) {
  const { img, lines, marks } = state.sketch;
  const k = Math.max(1, 1600 / Math.max(img.width, img.height));
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'), s = Math.max(c.width, c.height) / 1600;
  g.drawImage(img, 0, 0, c.width, c.height);
  for (const [key, , color, dash] of ROUTES) {
    const pts = lines[key];
    if (!pts.length) continue;
    g.strokeStyle = g.fillStyle = `rgb(${color.map(v => v * 255).join(',')})`;
    g.lineWidth = (key === 'actual' ? 12 : 6) * s;
    g.setLineDash(dash.map(d => d * s));
    g.beginPath();
    pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * c.width, y * c.height));
    g.stroke();
    if (pts.length === 1) g.fillRect(pts[0][0] * c.width - 5, pts[0][1] * c.height - 5, 10, 10);
  }
  g.setLineDash([]);
  g.font = `bold ${34 * s}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [letter, [x, y]] of Object.entries(marks)) {
    g.beginPath(); g.arc(x * c.width, y * c.height, 26 * s, 0, 7);
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5 * s; g.strokeStyle = '#000'; g.stroke();
    g.fillStyle = '#000'; g.fillText(letter, x * c.width, y * c.height);
  }
  return c;
}

/* ---------- user interface ---------- */
function control(f) {
  const box = el('div', { className: 'q' });
  box.dataset.id = f.id;
  const set = v => { A[f.id] = v; changed(); refresh(); };
  if (f.type === 'choice') {
    box.append(el('span', { textContent: f.label }));
    const radios = f.options.map(([val, label]) => {
      const r = el('input', { type: 'radio', name: f.id, value: val, checked: A[f.id] === val, onchange: () => set(val) });
      box.append(el('label', { className: 'r' }, r, ' ' + label));
      return r;
    });
    box.append(el('button', { type: 'button', textContent: 'leer lassen', onclick: () => { radios.forEach(r => r.checked = false); set(''); } }));
  } else {
    const input = el(f.area ? 'textarea' : 'input', { id: 'f_' + f.id, value: A[f.id] || '' });
    if (f.area) input.rows = 3; else input.type = f.type;
    input.oninput = () => set(input.value);
    box.append(el('label', { textContent: f.label, htmlFor: input.id }), input);
  }
  if (f.hint) box.append(el('div', { className: 'hint', textContent: f.hint }));
  return box;
}
function refresh() {
  for (const f of FIELDS) {
    const box = document.querySelector(`.q[data-id="${f.id}"]`);
    if (box) box.hidden = !visible(f);
  }
}
function fileInput(label, accept, onfile, id) {
  const input = el('input', { type: 'file', accept, id });
  input.onchange = () => input.files[0] && onfile(input.files[0]);
  return el('div', { className: 'q' }, el('label', { textContent: label, htmlFor: id }), input);
}

function filesStep(main) {
  const status = el('div', { id: 'status' });
  const report = () => {
    status.textContent = '';
    if (!state.frames) return;
    const bad = state.frames.flatMap((f, i) => f.ok ? [] : [i + 1]);
    status.append(el('p', { className: bad.length ? 'warn' : '', textContent: bad.length
      ? `Auf Seite ${bad.join(', ')} wurde der Tabellenrahmen nicht erkannt. Die Texte können dort verrutschen. Bitte gerade, ganz und in der richtigen Reihenfolge scannen.`
      : 'Scan erkannt: alle 5 Seiten ausgerichtet.' }));
  };
  main.append(el('p', { textContent: 'Scannen Sie Ihren leeren Fragebogen (5 Seiten, in der richtigen Reihenfolge) als ein PDF.' }),
    fileInput('Leerer Fragebogen (PDF)', 'application/pdf', async file => {
      status.textContent = 'Lese Scan …';
      state.blank = state.frames = null;
      try {
        const bytes = await bytesOf(file);
        state.frames = await analyse(bytes);
        state.blank = bytes; changed(); report();
      } catch (e) { status.textContent = 'Fehler: ' + e.message; }
    }, 'blank'), status,
    el('p', { className: 'hint', textContent: 'Füllen Sie nur aus, was Sie wissen. Leere Antworten bleiben leer. Sie schreiben in Ihren eigenen Worten; es wird nichts übersetzt oder ergänzt.' }));
  report();
}

function sketchStep(main) {
  const sk = state.sketch;
  const canvas = el('canvas', { id: 'sketch' });
  const draw = () => { canvas.hidden = !sk.img; if (sk.img) sketchCanvas(canvas); };
  const tools = el('div', { className: 'tools' });
  const names = [['A', 'A Arbeit'], ['X', 'X Unfall'], ['W', 'W Wohnung'], ['actual', 'Tatsächlicher Weg (rot)'], ['direct', 'Direkter Weg (gestrichelt)'], ['planned', 'Weiterweg (gepunktet)']];
  const pick = () => [...tools.children].forEach(b => b.classList.toggle('on', b.value === sk.tool));
  for (const [v, label] of names) tools.append(el('button', { type: 'button', value: v, textContent: label, onclick: () => { sk.tool = v; pick(); } }));
  pick();
  const edit = (label, fn) => el('button', { type: 'button', textContent: label, onclick: () => { fn(); changed(); draw(); } });
  canvas.onclick = e => {
    const r = canvas.getBoundingClientRect(), p = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    if (sk.tool.length === 1) sk.marks[sk.tool] = p; else sk.lines[sk.tool].push(p);
    changed(); draw();
  };
  main.append(el('p', { textContent: 'Optional: Machen Sie einen Screenshot eines Kartendienstes (am besten ohne eingezeichnete Route), auf dem Arbeit, Unfallstelle und Wohnung zu sehen sind. Wählen Sie ein Werkzeug und klicken Sie auf die Karte. Wege Punkt für Punkt entlang der Straßen klicken.' }),
    fileInput('Karten-Screenshot (PNG oder JPG)', 'image/png,image/jpeg', file => {
      const img = new Image();
      img.onload = () => { sk.img = img; sk.marks = {}; for (const k in sk.lines) sk.lines[k] = []; changed(); draw(); };
      img.src = URL.createObjectURL(file);
    }, 'map'), tools,
    el('div', { className: 'tools' },
      edit('Letzten Punkt entfernen', () => sk.tool.length === 1 ? delete sk.marks[sk.tool] : sk.lines[sk.tool].pop()),
      edit('Skizze verwerfen', () => { sk.img = null; sk.marks = {}; for (const k in sk.lines) sk.lines[k] = []; })),
    canvas);
  draw();
}

function outputStep(main) {
  if (!state.blank) { main.append(el('p', { className: 'warn', textContent: 'Bitte zuerst in Schritt 1 den leeren Fragebogen laden.' })); return; }
  const msg = el('div', { id: 'msg' }), view = el('div', { id: 'view' });
  const warn = s => msg.append(el('p', { className: 'warn', textContent: s }));
  async function make() {
    msg.textContent = 'Erstelle PDF …';
    try {
      const bytes = await build();
      msg.textContent = ''; view.textContent = '';
      if (missing.size) warn('Diese Zeichen kann die Schrift nicht darstellen und wurden ersetzt: ' + [...missing].join(' '));
      if (state.signed && state.signedAt !== state.version) warn(`Sie haben nach dem Hochladen der Unterschrift etwas geändert. Seite ${state.signed.page} stammt aus Ihrem Scan und zeigt diese Änderungen nicht. Bitte prüfen oder neu unterschreiben.`);
      if (state.url) URL.revokeObjectURL(state.url);
      state.url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      view.append(el('p', {}, el('a', { href: state.url, download: 'wegeunfall-ausgefuellt.pdf', textContent: 'PDF herunterladen' })),
        el('iframe', { src: state.url, title: 'Vorschau' }));
    } catch (e) { msg.textContent = 'Fehler: ' + e.message; }
  }
  const page = el('input', { type: 'number', min: 1, max: 5, value: state.signed ? state.signed.page : 5, id: 'signpage' });
  main.append(
    el('p', { textContent: '1. PDF erstellen und jede Seite prüfen. 2. Seite 5 ausdrucken, unterschreiben, einscannen. 3. Den Scan hier hochladen und das PDF neu erstellen.' }),
    el('p', {}, el('button', { type: 'button', className: 'main', id: 'make', textContent: 'PDF erstellen', onclick: make })),
    msg, view, el('h2', { textContent: 'Unterschriebene Seite einsetzen' }),
    el('div', { className: 'q' }, el('label', { textContent: 'Ersetzt Seite', htmlFor: 'signpage' }), page),
    fileInput('Unterschriebene Seite (einseitiges PDF, PNG oder JPG)', 'application/pdf,image/png,image/jpeg', async file => {
      const n = Number(page.value);
      try {
        if (!(n >= 1 && n <= 5 && Number.isInteger(n))) throw new Error('Seite muss zwischen 1 und 5 liegen.');
        const bytes = await bytesOf(file);
        const type = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg';
        if (type === 'pdf' && (await PDFDocument.load(bytes.slice())).getPageCount() !== 1) throw new Error('Das PDF darf nur eine Seite haben.');
        state.signed = { bytes, type, page: n }; state.signedAt = state.version;
        await make();
      } catch (e) { msg.textContent = 'Fehler: ' + e.message; }
    }, 'signed'),
    el('button', { type: 'button', textContent: 'Unterschriebene Seite entfernen', onclick: () => { state.signed = null; make(); } }),
    el('p', { className: 'hint', textContent: 'Anschließend alle Seiten an die BG RCI schicken (Post oder Online-Antwort, Link auf Seite 1 Ihres Schreibens).' }));
}

function show(n) {
  state.step = Math.max(0, Math.min(STEPS.length - 1, n));
  const step = STEPS[state.step], main = $('main');
  main.textContent = '';
  main.append(el('h2', { textContent: step.title }));
  if (step.files) filesStep(main);
  else if (step.sketch) sketchStep(main);
  else if (step.output) outputStep(main);
  else main.append(...step.fields.map(control));
  [...$('nav').children].forEach((b, i) => i === state.step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  $('back').disabled = state.step === 0;
  $('next').disabled = state.step === STEPS.length - 1;
  refresh();
  scrollTo(0, 0);
}
STEPS.forEach((s, i) => $('nav').append(el('button', { type: 'button', textContent: s.title, onclick: () => show(i) })));
$('back').onclick = () => show(state.step - 1);
$('next').onclick = () => show(state.step + 1);
addEventListener('beforeunload', e => { if (state.version) e.preventDefault(); });
show(0);
