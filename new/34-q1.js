function mpStruct() { if (useGrid()) { S.settings.simple = true; toast('تم التبديل للعرض المبسط حتى يظهر التعديل في التقرير'); } }
function syncListsFromGrid() {
  const m = gridMatrix(); if (!m) return;
  const ps = parseSheet(m); if (!ps) return;
  if (ps.staff.length) S.manpower.staff = ps.staff;
  if (ps.labor.length) S.manpower.labor = ps.labor;
  if (ps.equip.length) S.manpower.equip = ps.equip;
}
let EDIT_ON = false;
function editCell(i) {
  const g = S.manpower.grid, c = g && g.cells[i]; if (!c) return;
  if (c.f) return toast('هذه الخلية محسوبة تلقائياً من الأرقام');
  const cur = c.t === '\u0001DATE' ? gridText(c.t) : c.t; const v = prompt('قيمة الخلية:', cur); if (v === null) return;
  c.t = String(v).trim(); recalcGrid(); syncListsFromGrid(); save(); renderAll();
}
function gridText(t) { if (t !== '\u0001DATE') return t; const [y, m, d] = (S.settings.date || '').split('-'); return d ? d + '/' + m + '/' + y : ''; }
function fitFs(t, w, h, cap) { // font size in sheet px so that wrapped text fits the cell
  if (!t) return 10; let fs = Math.max(8, cap);
  const words = t.split(' ');
  for (let i = 0; i < 60; i++) {
    const cw = fs * 0.58, per = Math.max(1, Math.floor((w * 0.94) / cw)); let lines = 1, cur = 0, ok = true;
    for (const wd of words) { if (wd.length > per) ok = false; if (cur === 0) cur = wd.length; else if (cur + 1 + wd.length <= per) cur += 1 + wd.length; else { lines++; cur = wd.length; } }
    if (ok && lines * fs * 1.3 <= h * 0.96) return fs; fs *= 0.92; if (fs < 5) break;
  }
  return Math.max(4, fs);
}
function gridLayout() { // pure geometry in sheet px
  const g = S.manpower.grid, cum = [0]; g.colw.forEach(w => cum.push(cum[cum.length - 1] + w)); const rc = [0]; g.rowh.forEach(h => rc.push(rc.at(-1) + h));
  const Wn = cum.at(-1), Hn = rc.at(-1);
  return g.cells.map(c => { const w = cum[Math.min(g.nc, c.c + c.cs)] - cum[c.c], h = rc[Math.min(g.nr, c.r + c.rs)] - rc[c.r]; const left = g.rtl ? Wn - cum[c.c] - w : cum[c.c]; const t = gridText(c.t); const big = c.fill && !/^#(f2f2f2|ffffff|fff)$/i.test(c.fill); const mul = ((S.settings.sheet || {}).font || 100) / 100; const fs = fitFs(t, w, h, (c.fs ? c.fs : Math.min(h * 0.3, c.cs > 3 ? 110 : 60)) * mul); return { x: left, y: rc[c.r], w, h, t, fill: c.fill, bold: c.b !== undefined ? c.b : (!!big || c.cs > 1), fs }; }).concat([{ Wn, Hn, meta: true }]);
}
function gridSheet(land) {
  const s = { els: [], grid: true }, sh = S.settings.sheet || {}, L = gridLayout(), meta = L.pop();
  const top = land ? 108 : 142, availH = (land ? W - 112 - 12 : Hc() - 160) - (pnOn() ? 34 : 0), availW = land ? Hc() - 24 : 1056, cx = land ? Hc() / 2 : W / 2;
  const kb = Math.min(availW / meta.Wn, availH / meta.Hn), us = (sh.scale || 100) / 100;
  const kx = kb * us * (sh.wItem || 100) / 100, ky = kb * us * (sh.rowH || 100) / 100, kt = Math.min(kx, ky);
  const x0 = cx - meta.Wn * kx / 2 + (sh.dx || 0), y0 = top + (sh.dy || 0);
  L.forEach((c, ci) => { s.els.push(Object.assign(R(x0 + c.x * kx, y0 + c.y * ky, c.w * kx, c.h * ky, { fill: c.fill || '#ffffff', line: '#7d7468' }), { g: 1, ci, tc: 1 })); if (c.t) s.els.push(Object.assign(T(x0 + c.x * kx + 1, y0 + c.y * ky, c.w * kx - 2, c.h * ky, c.t, { size: 6, bold: c.bold }), { g: 1, ci, tc: 1, size: Math.max(3, c.fs * kt * ((S.settings.fontScale || 100) / 100)) })); });
  if (!land) headerEls(s); return s;
}
function tablePages(t) {
  const per = 18, rh = 56, pages = [], rows = t.rows;
  const n = Math.max(1, Math.ceil((rows.length + t.foot.length) / per));
  const all = rows.map(r => ({ r })).concat(t.foot.map(r => ({ r, foot: true })));
  for (let p = 0; p < n; p++) {
    const s = { els: [] }; let y = 270;
    s.els.push(T(20, 150, W - 40, 90, t.title, { size: 42, bold: true, bind: t.bind }));
    const fz = Math.max(0.5, (t.fs || 100) / 100);
    const draw = (cells, fill, bold, color) => { let x = 30 + 1020; t.cols.forEach((c, i) => { x -= c[1]; tableCell(s.els, x, y, c[1], rh, cells[i] == null ? '' : cells[i], { fill, text: { bold, color: color || '#222', size: Math.round(((cells[i] || '').length > 70 ? 14 : (cells[i] || '').length > 36 ? 17 : 22) * fz) } }); }); y += rh; };
    draw(t.cols.map(c => c[0]), COL.dark, true, '#fff');
    all.slice(p * per, (p + 1) * per).forEach((o, i) => o.foot ? draw(o.r, COL.sand, true) : draw(o.r, i % 2 ? COL.grey : '#fff', false));
    headerEls(s); pages.push(s);
  }
  return pages;
}
const hdrS = () => { const b = S.settings.bar = S.settings.bar || {}, t = S.settings.tile = S.settings.tile || {}; if (b.c == null) b.c = '#2b2b2b'; if (b.on === undefined) b.on = true; if (t.c == null) t.c = '#ffffff'; if (t.on === undefined) t.on = true; return { bar: b, tile: t }; };
const isDark = c => { c = (c || '#fff').replace('#', ''); if (c.length === 3) c = c.split('').map(z => z + z).join(''); const n = parseInt(c, 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 140; };
const mgS = () => { const m = S.settings.margin = S.settings.margin || {}; ['t', 'b', 'l', 'r'].forEach(k => { if (m[k] == null) m[k] = 8; }); return m; };
const wmS = () => { const w = S.settings.wm = S.settings.wm || {}; if (w.on === undefined) w.on = true; if (w.op == null) w.op = 10; if (w.size == null) w.size = 70; return w; };
const isLand = () => (S.settings.orient === 'l');
const PG = { tpl: [15, 20, 'القالب الأصلي 15×20 بوصة'], a4: [8.268, 11.693, 'A4'], a3: [11.693, 16.535, 'A3'] };
const pgKey = () => PG[S.settings.page] ? S.settings.page : 'a4';
const Hc = () => pgKey() === 'tpl' ? H : Math.round(W * PG[pgKey()][1] / PG[pgKey()][0]);
const ipp = () => PG[pgKey()][0] / W; // inches per canvas px
const pgW = () => isLand() ? Hc() : W, pgH = () => isLand() ? W : Hc();
const staffOn = () => false; /* قسم الكادر الفني (2-أ) أُلغي: البيانات القديمة محفوظة في S.manpower.rows ولا تُعرض */
const pnOn = () => S.settings.pageNums !== false;
function applyMargins(sl) {
  const m = mgS(), pw = pgW(), ph = pgH(), px = 1 / (ipp() * 25.4), l = m.l * px, r = m.r * px, t = m.t * px, b = m.b * px;
  const k = Math.min((pw - l - r) / pw, (ph - t - b) / ph); if (k >= 0.999) return sl;
  const ox = l + ((pw - l - r) - pw * k) / 2, oy = t + ((ph - t - b) - ph * k) / 2;
  return Object.assign({}, sl, { els: sl.els.map(e => { if (e.t === 'rect' && e.x <= 0 && e.y <= 0 && e.w >= pw - 1 && e.h >= ph - 1) return e; const n = Object.assign({}, e); n.x = ox + e.x * k; n.y = oy + e.y * k; n.w = e.w * k; n.h = e.h * k; if (e.t === 'text') n.size = Math.max(3, e.size * k); if (e.r) n.r = e.r * k; return n; }) });
}
const ftS = () => Object.assign({ on: false, right: '{project} | {date} | {page_name}' }, (S.settings && S.settings.footer) || {});
function setFt(k, v) { S.settings.footer = Object.assign(ftS(), { [k]: v }); save(); renderAll(); }
function slideName(sl) { const H = pgH(); const c = sl.els.filter(e => e.t === 'text' && e.text && e.y > 100 && e.y < H * 0.4 && e.size >= 14); c.sort((a, b) => b.size - a.size || a.y - b.y); return c[0] ? String(c[0].text).replace(/\s+/g, ' ').trim() : ''; }
const ftText = (tpl, name) => String(tpl || '').replace(/\{project\}/g, S.settings.project || '').replace(/\{date\}/g, S.settings.date || '').replace(/\{title\}/g, S.settings.title || '').replace(/\{page_name\}/g, name || '').replace(/(\s*\|\s*){2,}/g, ' | ').replace(/^\s*\|\s*|\s*\|\s*$/g, '').trim();
const tocS = () => ({ on: false });
function tocName(k) { if (GNAMES[k]) return SN(k, GNAMES[k]); const b = (S.blocks || []).find(x => 'b:' + x.id === k); return b ? (b.title || BTYPES[b.type]) : k; }
function tocEntries(shift) { const P = window.GPAGES || {}; return grpOrder().filter(k => !isOff(k) && P[k] && P[k][1] > 0).map(k => [tocName(k), P[k][0] + shift]); }
function tocSlide(entries) { const s = { els: [] }, W2 = pgW(), top = isLand() ? 190 : 250, avail = pgH() - top - 90, rh = Math.max(34, Math.min(74, Math.floor(avail / Math.max(1, entries.length)))), fs = Math.max(16, Math.round(rh * 0.42)); s.els.push(T(20, isLand() ? 112 : 150, W2 - 40, 80, TT('toc', 'فهرس التقرير'), { size: 46, bold: true, bind: 'settings.titles.toc' })); entries.forEach((e, i) => { const y = top + i * rh; if (i % 2 === 0) s.els.push(R(40, y, W2 - 80, rh - 6, { fill: COL.grey, r: 10 })); s.els.push(R(W2 - 40 - 12 - 8, y + (rh - 6) / 2 - 4, 8, 8, { fill: COL.sand, r: 4 })); { const nm = String(e[0] || ''), nm2 = nm.length > 70 ? nm.slice(0, 67) + '…' : nm; s.els.push(T(70, y, W2 - 190, rh - 6, nm2, { size: nm2.length > 48 ? Math.max(12, Math.round(fs * 0.62)) : fs, bold: true, align: 'right' })); } s.els.push(T(54, y, 110, rh - 6, String(e[1]), { size: fs, bold: true, color: '#8a7a64', align: 'left' })); }); headerEls(s); return s; }
function buildSlides() {
  const out = buildSlides0().map(applyMargins); const ft = ftS();
  if (tocS().on && out.length > (S.settings.noCover ? 0 : 1)) { const P = window.GPAGES || {}, sh = {}; Object.keys(P).forEach(k => { sh[k] = [P[k][0] + 1, P[k][1]]; }); window.GPAGES = sh; out.splice(S.settings.noCover ? 0 : 1, 0, applyMargins(Object.assign(tocSlide(tocEntries(0)), { tocPg: true }))); }
  if (ft.on) { out.forEach((sl, i) => { if (sl.cover) return; const W = pgW(), H = pgH(), name = slideName(sl); if (pnOn()) sl.els.push(T(24, H - 46, 220, 34, 'صفحة ' + (i + 1) + ' من ' + out.length, { size: 20, color: '#666', bold: false, align: 'left' })); const tx = ftText(ft.right, name); if (tx) sl.els.push(T(W - 24 - W * 0.62, H - 46, W * 0.62, 34, tx, { size: 20, color: '#666', bold: false, align: 'right' })); }); return out; }
  if (!pnOn()) return out;
  out.forEach((sl, i) => { sl.els.push(T(pgW() / 2 - 80, pgH() - 46, 160, 34, 'صفحة ' + (i + 1) + ' من ' + out.length, { size: 20, color: '#666', bold: false })); });
  return out;
}
