'use strict';
/* Daily site report builder. Everything runs in the browser. Nothing is uploaded anywhere. */
const W = 1080, H = 1440;
const CATS = ['الأعمال المعمارية', 'الأعمال الإنشائية', 'الأعمال الميكانيكية', 'الأعمال الكهربائية', 'أعمال اللاندسكيب', 'أعمال القبو', 'أعمال الواجهات'];
const ROLES = ['مدير المشروع', 'مهندس موقع', 'مشرف', 'مراقب جودة', 'نجار', 'حداد', 'بنّاء', 'عامل لياسة', 'دهان', 'عامل بلاط', 'كهربائي', 'سباك', 'عامل'];
const COL = { dark: '#2b2b2b', sand: '#b8a58c', light: '#e6e1d9', grey: '#f3f1ed', line: '#8a7f70' };

const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const blank = () => ({ settings: { project: '', title: 'التقرير اليومي', date: todayStr(), logos: [], hero: '' }, manpower: { rows: [], image: '', staff: [], labor: [], equip: [] }, qty: [], supplies: [], works: [], pages: [] });
let S = blank();
const openSet = new Set(['s1']);

/* ---------- storage (IndexedDB, with localStorage fallback) ---------- */
const DB = {
  open() { return new Promise((res, rej) => { const r = indexedDB.open('dailyreport', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async get(k) { try { const db = await this.open(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); } catch (e) { try { return JSON.parse(localStorage.getItem('dr_' + k)); } catch (e2) { return null; } } },
  async set(k, v) { try { const db = await this.open(); await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { try { localStorage.setItem('dr_' + k, JSON.stringify(v)); } catch (e2) { toast('تعذر الحفظ التلقائي، اعمل نسخة احتياطية'); } } }
};
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => DB.set('state', S), 400); };

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3200); }
function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  const names = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  return d + ' – ' + names[m - 1] + ' ' + y;
}
function readImg(file, max, png) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d'); if (!png) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(im, 0, 0, c.width, c.height);
      res(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.8));
    }; im.onerror = rej; im.src = fr.result; };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
async function cropCover(src, w, h) { // returns jpeg dataURL cropped to w:h
  const im = await loadImg(src); if (!im) return src;
  const sc = 2, cw = Math.round(w * sc), ch = Math.round(h * sc);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
  const k = Math.max(cw / im.width, ch / im.height), dw = im.width * k, dh = im.height * k;
  x.drawImage(im, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', 0.85);
}
async function fitContain(src, bx, by, bw, bh) { const im = await loadImg(src); if (!im) return { x: bx, y: by, w: bw, h: bh }; const k = Math.min(bw / im.width, bh / im.height); const w = im.width * k, h = im.height * k; return { x: bx + (bw - w) / 2, y: by + (bh - h) / 2, w, h }; }

/* ---------- slide model ---------- */
const R = (x, y, w, h, o = {}) => Object.assign({ t: 'rect', x, y, w, h }, o);
const T = (x, y, w, h, text, o = {}) => Object.assign({ t: 'text', x, y, w, h, text, size: 32, color: '#222', align: 'center', valign: 'middle' }, o);
const I = (x, y, w, h, src, o = {}) => Object.assign({ t: 'img', x, y, w, h, src, fit: 'cover' }, o);

function headerEls(slide) {
  const st = S.settings, logos = st.logos.filter(Boolean);
  const els = [];
  const showHead = !(st.coverOnly && !slide.cover);
  if (logos[0] && !st.noWatermark) els.push(I(120, 330, 840, 760, logos[0], { fit: 'contain', opacity: 0.07 }));
  if (showHead) els.push(R(0, 0, W, 134, { fill: COL.dark }));
  if (!showHead) { } else if (logos.length) {
    const n = logos.length, gap = 14, sw = Math.min(250, (W - 40 - gap * (n - 1)) / n), tot = n * sw + (n - 1) * gap;
    let x0 = (W - tot) / 2;
    logos.forEach((l, i) => { const x = x0 + (n - 1 - i) * (sw + gap); els.push(R(x, 18, sw, 98, { fill: '#ffffff', r: 14 })); els.push(I(x + 10, 24, sw - 20, 86, l, { fit: 'contain' })); });
  } else els.push(T(20, 10, W - 40, 114, st.project || 'التقرير اليومي', { color: '#fff', size: 34, bold: true }));
  slide.els.unshift(...els.slice(0, els.length));
}
function tableCell(els, x, y, w, h, text, o = {}) {
  els.push(R(x, y, w, h, { fill: o.fill || '#fff', line: COL.line }));
  els.push(T(x + 4, y, w - 8, h, text, Object.assign({ size: 26 }, o.text || {})));
}
function photoGrid(s, chunk, ay, ah) {
  const n = chunk.length, g = 12, aw = 1020;
  const rh = (rows) => (ah - g * (rows - 1)) / rows;
  if (n === 1) { const w = Math.min(aw, ah * 0.65); s.els.push(I((W - w) / 2, ay, w, ah, chunk[0], { r: 14, shadow: true })); }
  else if (n === 2) { for (let i = 0; i < 2; i++) s.els.push(I(40 + i * 510, ay, 490, ah, chunk[i], { r: 14, shadow: true })); }
  else if (n === 3) { const h = Math.min(760, ah); for (let i = 0; i < 3; i++) s.els.push(I(30 + i * 348, ay + (ah - h) / 2, 336, h, chunk[i], { r: 14, shadow: true })); }
  else if (n === 4) { const h = rh(2); for (let i = 0; i < 4; i++) s.els.push(I(40 + (i % 2) * 510, ay + Math.floor(i / 2) * (h + g), 490, h, chunk[i], { r: 14, shadow: true })); }
  else { const h = rh(2), first = 3, second = n - 3;
    for (let i = 0; i < n; i++) { const r = Math.floor(i / 3), inRow = r === 0 ? first : second, c = i % 3, off = (3 - inRow) * 348 / 2; s.els.push(I(30 + off + c * 348, ay + r * (h + g), 336, h, chunk[i], { r: 14, shadow: true })); } }
}
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
function mpTables() { // [{title, cols:[[h,w]], rows:[[...]], foot:[[...]]}]
  const mp = S.manpower, out = [];
  if ((mp.labor || []).length) {
    const rows = mp.labor.map((r, i) => [String(i + 1), r.item || '', r.contractor || '', r.count === '' || r.count == null ? '' : String(r.count), r.place || '']);
    const by = {}; mp.labor.forEach(r => { const k = (r.contractor || '—').trim(); by[k] = (by[k] || 0) + num(r.count); });
    const tot = mp.labor.reduce((a, r) => a + num(r.count), 0);
    const foot = Object.keys(by).map(k => ['', 'إجمالي ' + k, '', String(by[k]), '']).concat([['', 'إجمالي العمالة', '', String(tot), '']]);
    out.push({ title: 'بيان أعداد اليد العاملة بالموقع', cols: [['م', 50], ['البند', 400], ['المقاول', 200], ['العدد', 90], ['مكان العمل', 280]], rows, foot });
  }
  if ((mp.staff || []).length) {
    const tot = mp.staff.reduce((a, r) => a + num(r.count), 0), lab = (mp.labor || []).reduce((a, r) => a + num(r.count), 0), eq = (mp.equip || []).reduce((a, r) => a + num(r.count), 0);
    out.push({ title: 'الكادر الإداري والهندسي', cols: [['م', 70], ['التخصص', 700], ['العدد', 250]], rows: mp.staff.map((r, i) => [String(i + 1), r.role || '', String(r.count == null ? '' : r.count)]),
      foot: [['', 'إجمالي الكادر الإداري والهندسي', String(tot)], ['', 'إجمالي العمالة', String(lab)], ['', 'الإجمالي العام (الكادر + العمالة)', String(tot + lab)], ['', 'عدد المعدات', String(eq)]] });
  }
  const eqs = (mp.equip || []).filter(r => num(r.count) > 0);
  if (eqs.length) out.push({ title: 'المعدات بالموقع', cols: [['م', 70], ['المعدة / الماكينة', 700], ['العدد', 250]], rows: eqs.map((r, i) => [String(i + 1), r.name || '', String(r.count)]), foot: [['', 'إجمالي المعدات', String(eqs.reduce((a, r) => a + num(r.count), 0))]] });
  return out;
}
function tablePages(t) {
  const per = 18, rh = 56, pages = [], rows = t.rows;
  const n = Math.max(1, Math.ceil((rows.length + t.foot.length) / per));
  const all = rows.map(r => ({ r })).concat(t.foot.map(r => ({ r, foot: true })));
  for (let p = 0; p < n; p++) {
    const s = { els: [] }; let y = 270;
    s.els.push(T(20, 150, W - 40, 90, t.title, { size: 42, bold: true }));
    const draw = (cells, fill, bold, color) => { let x = 30 + 1020; t.cols.forEach((c, i) => { x -= c[1]; tableCell(s.els, x, y, c[1], rh, cells[i] == null ? '' : cells[i], { fill, text: { bold, color: color || '#222', size: ((cells[i] || '').length > 70 ? 14 : (cells[i] || '').length > 36 ? 17 : 22) } }); }); y += rh; };
    draw(t.cols.map(c => c[0]), COL.dark, true, '#fff');
    all.slice(p * per, (p + 1) * per).forEach((o, i) => o.foot ? draw(o.r, COL.sand, true) : draw(o.r, i % 2 ? COL.grey : '#fff', false));
    headerEls(s); pages.push(s);
  }
  return pages;
}
function buildSlides() {
  const st = S.settings, out = [];
  // cover
  { const s = { els: [], cover: true };
    s.cover = true;
    s.els.push(T(20, 160, W - 40, 90, st.title || 'التقرير اليومي', { size: 56, bold: true }));
    if (st.project) s.els.push(T(40, 260, W - 80, 130, st.project, { size: 40, bold: true }));
    s.els.push(T(40, 405, W - 80, 70, fmtDate(st.date), { size: 36, bold: true, color: '#555' }));
    if (st.hero) s.els.push(I(40, 510, W - 80, 890, st.hero, { fit: 'cover', r: 18, shadow: true }));
    headerEls(s); out.push(s); }
  // manpower
  const mp = S.manpower;
  mpTables().forEach(t => tablePages(t).forEach(sl => out.push(sl)));
  if (mp.image || mp.rows.length) {
    const rowsPer = 17, pages = mp.image ? 1 : Math.max(1, Math.ceil(mp.rows.length / rowsPer));
    for (let p = 0; p < pages; p++) {
      const s = { els: [] };
      s.els.push(T(20, 160, W - 40, 90, 'بيان أعداد اليد العاملة بالموقع', { size: 44, bold: true }));
      if (mp.image) s.els.push(I(30, 270, W - 60, 1110, mp.image, { fit: 'contain' }));
      else {
        const cols = [['م', 70], ['المسمى الوظيفي', 450], ['الشركة / المقاول', 360], ['العدد', 160]];
        const rh = 62; let y = 280;
        const draw = (cells, fill, bold, color) => { let x = 30 + 1020; cols.forEach((c, i) => { x -= c[1]; tableCell(s.els, x, y, c[1], rh, cells[i], { fill, text: { bold, color: color || '#222' } }); }); y += rh; };
        draw(cols.map(c => c[0]), COL.dark, true, '#fff');
        const slice = mp.rows.slice(p * rowsPer, (p + 1) * rowsPer);
        slice.forEach((r, i) => draw([String(p * rowsPer + i + 1), r.role || '', r.company || '', String(r.count || '')], (i % 2 ? COL.grey : '#fff'), false));
        if (p === pages - 1) { const tot = mp.rows.reduce((a, r) => a + (parseFloat(r.count) || 0), 0); draw(['', 'إجمالي اليد العاملة', '', String(tot)], COL.sand, true); }
      }
      headerEls(s); out.push(s);
    }
  }
  // quantities
  if ((S.qty || []).length) {
    const rowsPer = 17, pages = Math.ceil(S.qty.length / rowsPer);
    for (let p = 0; p < pages; p++) {
      const s = { els: [] };
      s.els.push(T(20, 160, W - 40, 90, 'الكميات المنفذة', { size: 44, bold: true }));
      const cols = [['م', 70], ['البند', 480], ['الوحدة', 150], ['كمية اليوم', 170], ['الإجمالي', 170]];
      const rh = 62; let y = 280;
      const draw = (cells, fill, bold, color) => { let x = 30 + 1020; cols.forEach((c, i) => { x -= c[1]; tableCell(s.els, x, y, c[1], rh, cells[i], { fill, text: { bold, color: color || '#222', size: 24 } }); }); y += rh; };
      draw(cols.map(c => c[0]), COL.dark, true, '#fff');
      S.qty.slice(p * rowsPer, (p + 1) * rowsPer).forEach((r, i) => draw([String(p * rowsPer + i + 1), r.item || '', r.unit || '', String(r.qty == null ? '' : r.qty), String(r.total == null ? '' : r.total)], i % 2 ? COL.grey : '#fff', false));
      headerEls(s); out.push(s);
    }
  }
  // supplies
  S.supplies.forEach(sp => {
    const s = { els: [] }, ph = sp.photos.filter(Boolean);
    s.els.push(R(20, 150, W - 40, 80, { fill: COL.sand }));
    s.els.push(T(20, 150, W - 40, 80, 'التوريدات الخاصة بالمشروع', { size: 40, bold: true }));
    if (ph.length === 1) s.els.push(I(90, 260, 900, 880, ph[0], { r: 18, shadow: true }));
    else if (ph.length >= 2) { s.els.push(I(90, 260, 900, 430, ph[0], { r: 18, shadow: true })); s.els.push(I(90, 710, 900, 430, ph[1], { r: 18, shadow: true })); }
    else s.els.push(R(90, 260, 900, 880, { fill: COL.grey, line: '#ccc' }));
    s.els.push(R(190, 1180, 700, 96, { fill: COL.dark, r: 48 }));
    s.els.push(T(190, 1180, 700, 96, sp.material || '', { size: 36, bold: true, color: '#fff' }));
    if (sp.supplier) s.els.push(T(40, 1300, W - 80, 70, 'المورد: ' + sp.supplier, { size: 32, bold: true }));
    headerEls(s); out.push(s);
  });
  // works divider + works
  if (S.works.length) {
    const s = { els: [] };
    s.els.push(R(0, 520, W, 160, { fill: COL.sand }));
    s.els.push(T(0, 520, W, 160, 'الأعمال المنفذة بالمشروع', { size: 54, bold: true }));
    headerEls(s); out.push(s);
  }
  S.works.forEach(w => {
    const ph = w.photos.filter(Boolean), chunks = [];
    for (let i = 0; i < Math.max(1, ph.length); i += 6) chunks.push(ph.slice(i, i + 6));
    chunks.forEach(chunk => {
      const s = { els: [] };
      s.els.push(T(20, 150, W - 40, 80, w.cat || '', { size: 40, bold: true }));
      if (chunk.length === 0) s.els.push(R(30, 245, 1020, 950, { fill: COL.grey, line: '#ccc' })); else photoGrid(s, chunk, 245, 950);
      // table
      const rh = 64, y = 1226, lw = 200;
      tableCell(s.els, 30 + 1020 - lw, y, lw, rh, 'الأعمال', { fill: COL.light, text: { bold: true } });
      tableCell(s.els, 30, y, 1020 - lw, rh, w.work || '', { text: { bold: true } });
      tableCell(s.els, 30 + 1020 - lw, y + rh, lw, rh, 'المكان', { fill: COL.light, text: { bold: true } });
      tableCell(s.els, 30, y + rh, 1020 - lw, rh, w.zone || '', {});
      tableCell(s.els, 30 + 1020 - lw, y + 2 * rh, lw, rh, 'المبنى', { fill: COL.light, text: { bold: true } });
      tableCell(s.els, 700, y + 2 * rh, 150, rh, w.building || '', {});
      tableCell(s.els, 480, y + 2 * rh, 220, rh, w.floor || '', {});
      tableCell(s.els, 30, y + 2 * rh, 450, rh, w.location || '', {});
      headerEls(s); out.push(s);
    });
  });
  // custom pages
  (S.pages || []).forEach(pg => {
    const ph = pg.photos.filter(Boolean), chunks = [];
    for (let i = 0; i < Math.max(1, ph.length); i += 6) chunks.push(ph.slice(i, i + 6));
    chunks.forEach((chunk, ci) => {
      const s = { els: [] }; const hasText = ci === 0 && (pg.text || '').trim();
      s.els.push(T(20, 150, W - 40, 80, pg.title || '', { size: 40, bold: true }));
      let ay = 245, ah = 1150;
      if (hasText) { s.els.push(R(30, 245, 1020, 330, { fill: COL.grey, line: COL.line })); s.els.push(T(50, 255, 980, 310, pg.text, { size: 30, align: 'right', valign: 'top' })); ay = 595; ah = 800; }
      if (chunk.length) photoGrid(s, chunk, ay, ah);
      headerEls(s); out.push(s);
    });
  });
  // end
  { const s = { els: [] };
    s.els.push(R(0, 520, W, 150, { fill: COL.sand }));
    s.els.push(T(0, 520, W, 150, 'نهاية التقرير اليومي', { size: 56, bold: true }));
    if (st.project) s.els.push(T(40, 720, W - 80, 90, st.project, { size: 34, bold: true, color: '#555' }));
    s.els.push(T(40, 860, W - 80, 160, 'شكراً لكم', { size: 90, bold: true, color: '#8a7a64' }));
    headerEls(s); out.push(s); }
  return out;
}

/* ---------- HTML renderer ---------- */
function renderEl(e) {
  const d = document.createElement('div'); d.className = 'e'; const s = d.style;
  s.left = e.x + 'px'; s.top = e.y + 'px'; s.width = e.w + 'px'; s.height = e.h + 'px';
  if (e.t === 'rect') { if (e.fill) s.background = e.fill; if (e.line) s.border = '1.5px solid ' + e.line; if (e.r) s.borderRadius = e.r + 'px'; s.boxSizing = 'border-box'; }
  else if (e.t === 'text') { d.classList.add('t'); s.fontSize = e.size + 'px'; s.color = e.color; s.fontWeight = e.bold ? 700 : 400; s.justifyContent = e.align === 'center' ? 'center' : (e.align === 'left' ? 'flex-start' : 'flex-end'); s.alignItems = 'center'; s.textAlign = e.align; d.textContent = e.text; if (e.align === 'right') s.justifyContent = 'flex-start'; }
  else if (e.t === 'img') { s.overflow = 'hidden'; if (e.r) s.borderRadius = e.r + 'px'; if (e.shadow) { s.boxShadow = '0 6px 16px #0005'; } if (e.opacity) s.opacity = e.opacity; const im = document.createElement('img'); im.src = e.src; im.style.cssText = 'width:100%;height:100%;object-fit:' + e.fit + ';display:block'; d.appendChild(im); }
  return d;
}
function renderSlide(sl) { const d = document.createElement('div'); d.className = 'slide'; sl.els.forEach(e => d.appendChild(renderEl(e))); return d; }
let prevT;
function renderPreview() {
  clearTimeout(prevT); prevT = setTimeout(() => {
    const pv = document.getElementById('preview'); pv.innerHTML = '';
    buildSlides().forEach((sl, i, a) => {
      const wrap = document.createElement('div'); wrap.className = 'slidewrap'; wrap.appendChild(renderSlide(sl)); pv.appendChild(wrap);
      const c = document.createElement('div'); c.className = 'cap'; c.textContent = (i + 1) + ' / ' + a.length; pv.appendChild(c);
    });
    fitSlides();
  }, 200);
}
function fitSlides() {
  const pv = document.getElementById('preview'), avail = Math.min(620, pv.clientWidth - 4);
  const k = avail / W;
  pv.querySelectorAll('.slidewrap').forEach(w => { w.style.width = (W * k) + 'px'; w.style.height = (H * k) + 'px'; w.firstChild.style.transform = 'scale(' + k + ')'; });
}
window.addEventListener('resize', fitSlides);

/* ---------- exports ---------- */
async function exportPPTX() {
  if (typeof PptxGenJS === 'undefined') return toast('تعذر تحميل مكتبة PowerPoint');
  toast('جاري تجهيز الملف...');
  const p = new PptxGenJS(); p.defineLayout({ name: 'RPT', width: 15, height: 20 }); p.layout = 'RPT'; p.rtlMode = true;
  const u = v => v / 72;
  const hx = c => { c = c.replace('#', ''); return c.length === 3 ? c.split('').map(z => z + z).join('') : c; };
  for (const sl of buildSlides()) {
    const s = p.addSlide();
    for (const e of sl.els) {
      if (e.t === 'rect') s.addShape(e.r ? p.ShapeType.roundRect : p.ShapeType.rect, { x: u(e.x), y: u(e.y), w: u(e.w), h: u(e.h), fill: e.fill ? { color: hx(e.fill) } : { type: 'none' }, line: e.line ? { color: hx(e.line), width: 1 } : { type: 'none' }, rectRadius: e.r ? Math.min(u(e.r), u(Math.min(e.w, e.h)) / 2) : undefined });
      else if (e.t === 'text') s.addText(e.text || '', { x: u(e.x), y: u(e.y), w: u(e.w), h: u(e.h), fontFace: 'Tahoma', fontSize: e.size * 0.9, bold: !!e.bold, color: hx(e.color), align: e.align, valign: 'middle', rtlMode: true, margin: 0, fit: 'shrink' });
      else if (e.t === 'img') {
        let data, x = e.x, y = e.y, w = e.w, h = e.h;
        if (e.fit === 'contain') { const f = await fitContain(e.src, e.x, e.y, e.w, e.h); x = f.x; y = f.y; w = f.w; h = f.h; data = e.src; }
        else data = await cropCover(e.src, e.w, e.h);
        s.addImage({ data, x: u(x), y: u(y), w: u(w), h: u(h), transparency: e.opacity ? Math.round((1 - e.opacity) * 100) : 0 });
      }
    }
  }
  await p.writeFile({ fileName: 'التقرير-اليومي-' + S.settings.date + '.pptx' });
  toast('تم تحميل ملف PowerPoint');
}
function exportPDF() { toast('اختر "Save as PDF" / حفظ كـ PDF من نافذة الطباعة'); setTimeout(() => { document.querySelectorAll('.slidewrap').forEach(w => { w.style.width = ''; w.style.height = ''; }); window.print(); setTimeout(fitSlides, 500); }, 600); }
window.addEventListener('afterprint', fitSlides);
function backup() { const b = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'daily-report-backup-' + S.settings.date + '.json'; a.click(); }
document.getElementById('restoreF').addEventListener('change', async ev => { const f = ev.target.files[0]; if (!f) return; try { S = Object.assign(blank(), JSON.parse(await f.text())); save(); renderAll(); toast('تم الاسترجاع'); } catch (e) { toast('الملف غير صالح'); } ev.target.value = ''; });
function newDay() { if (!confirm('بدء تقرير يوم جديد؟ سيتم حفظ تقرير اليوم الحالي في التقارير المحفوظة، والاحتفاظ بالشعارات واسم المشروع والوظائف (بدون أعداد).')) return; const o = S.settings, rows = S.manpower.rows; saveReport().then(() => { S = blank(); S.settings.project = o.project; S.settings.logos = o.logos; S.settings.title = o.title; S.settings.coverOnly = o.coverOnly; S.settings.noWatermark = o.noWatermark; S.manpower.rows = rows.map(r => ({ role: r.role, company: r.company, count: '' })); save(); renderAll(); }); }

/* ---------- editor ---------- */
function upd(path, v) { const k = path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; save(); renderPreview(); }
const inp = (path, val, ph) => `<input type="text" value="${esc(val)}" placeholder="${esc(ph || '')}" oninput="upd('${path}',this.value)">`;
async function addPhotos(path, files, max) { const o = path.split('.').reduce((a, k) => a[k], S); for (const f of files) { if (max && o.length >= max) break; try { o.push(await readImg(f, 1400)); } catch (e) { } } save(); renderAll(); }
async function setImg(path, file, png, max) { if (!file) return; const v = await readImg(file, max || 1400, png); const k = path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; save(); renderAll(); }
function del(path, i) { path.split('.').reduce((a, k) => a[k], S).splice(i, 1); save(); renderAll(); }
function mv(path, i, d) { const a = path.split('.').reduce((a, k) => a[k], S); const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); renderAll(); }
function thumbs(path, arr) { return `<div class="thumbs">${arr.map((p, i) => `<div><img src="${p}"><b onclick="del('${path}',${i})">×</b></div>`).join('')}</div>`; }
function renderEditor() {
  const st = S.settings, ed = document.getElementById('editor');
  const sec = (id, title, body) => `<details data-id="${id}" ${openSet.has(id) ? 'open' : ''}><summary>${title}</summary><div class="sec">${body}</div></details>`;
  const logos = [0, 1, 2, 3].map(i => `<div class="row"><span>شعار ${i + 1}</span>${st.logos[i] ? `<img src="${st.logos[i]}" style="height:36px;max-width:90px;object-fit:contain"><button class="sm red" onclick="rmLogo(${i})">حذف</button>` : ''}<input type="file" accept="image/*" onchange="setLogo(${i},this.files[0])"></div>`).join('');
  const s1 = `<label>اسم المشروع</label>${inp('settings.project', st.project)}
   <label>عنوان التقرير</label>${inp('settings.title', st.title)}
   <label>التاريخ</label><input type="date" value="${esc(st.date)}" oninput="upd('settings.date',this.value)">
   <label>الشعارات (حتى 4، تترتب تلقائياً في شريط أعلى الصفحة، والأول يظهر كعلامة مائية)</label>${logos}
   <label>صورة الغلاف (المشروع)</label><div class="row">${st.hero ? `<img src="${st.hero}" style="height:40px"><button class="sm red" onclick="S.settings.hero='';save();renderAll()">حذف</button>` : ''}<input type="file" accept="image/*" onchange="setImg('settings.hero',this.files[0])"></div>
   <label><input type="checkbox" ${st.coverOnly ? 'checked' : ''} onchange="upd('settings.coverOnly',this.checked)"> إظهار الشعارات في صفحة الغلاف فقط</label>
   <label><input type="checkbox" ${st.noWatermark ? 'checked' : ''} onchange="upd('settings.noWatermark',this.checked)"> إخفاء العلامة المائية</label>
   <p class="hint">الشعارات واسم المشروع تتحفظ على جهازك فقط، ولا تتبعت لأي مكان.</p>
   <button class="dark sm" onclick="loadDemo()">تحميل مثال تجريبي</button>`;
  const mp = S.manpower;
  const s2 = `${mp.rows.map((r, i) => `<div class="card"><div class="row">${inp(`manpower.rows.${i}.role`, r.role, 'المسمى الوظيفي')}<input type="number" min="0" value="${esc(r.count)}" placeholder="العدد" oninput="upd('manpower.rows.${i}.count',this.value)" style="max-width:90px"><button class="sm red" onclick="del('manpower.rows',${i})">×</button></div>${inp(`manpower.rows.${i}.company`, r.company, 'الشركة / المقاول')}</div>`).join('')}
   <div class="row"><button onclick="S.manpower.rows.push({role:'',company:'',count:''});save();renderAll()">+ إضافة صف</button><button class="dark" onclick="addRoles()">إضافة الوظائف الشائعة</button></div>
   <div class="row"><button class="dark" onclick="document.getElementById('mf').click()">استيراد من ملف Excel / CSV</button><button class="dark" onclick="downloadTemplate('mp')">تحميل نموذج الملف</button></div><input id="mf" type="file" accept=".xlsx,.xls,.csv" hidden onchange="importFile('mp',this.files[0]);this.value=''"><p class="hint">أعمدة الملف: المسمى الوظيفي، الشركة، العدد</p>
   <label>أو ارفع صورة لجدول اليد العاملة (بدل الجدول)</label><div class="row">${mp.image ? `<img src="${mp.image}" style="height:40px"><button class="sm red" onclick="S.manpower.image='';save();renderAll()">حذف</button>` : ''}<input type="file" accept="image/*" onchange="setImg('manpower.image',this.files[0],false,2000)"></div>`;
  const mpx = S.manpower;
  const sX = `<div class="row"><button onclick="document.getElementById('xf').click()">استيراد تلقائي (تنسيق تقرير العمالة والمعدات)</button></div><input id="xf" type="file" accept=".xlsx,.xls" hidden onchange="importFile('sheet',this.files[0]);this.value=''">
   <div class="row"><button class="dark" onclick="document.getElementById('xm').click()">استيراد من أي ملف (اختيار الأعمدة)</button></div><input id="xm" type="file" accept=".xlsx,.xls,.csv" hidden onchange="openMapper(this.files[0],'labor');this.value=''"><p class="hint">يقرأ ملف تقرير العمالة والمعدات بنفس تنسيقه: الكادر الإداري والهندسي، العمالة بالمقاول ومكان العمل، والمعدات. بعد الاستيراد تقدر تعدّل كل رقم هنا.</p>
   <b>الكادر الإداري والهندسي</b>` + (mpx.staff || []).map((r, i) => `<div class="row">${inp(`manpower.staff.${i}.role`, r.role, 'التخصص')}<input type="number" min="0" style="max-width:80px" value="${esc(r.count)}" oninput="upd('manpower.staff.${i}.count',this.value)"><button class="sm red" onclick="del('manpower.staff',${i})">×</button></div>`).join('') + `<button class="sm" onclick="S.manpower.staff.push({role:'',count:''});save();renderAll()">+ إضافة</button>
   <br><br><b>العمالة</b>` + (mpx.labor || []).map((r, i) => `<div class="card"><div class="row">${inp(`manpower.labor.${i}.item`, r.item, 'البند')}<input type="number" min="0" style="max-width:80px" value="${esc(r.count)}" oninput="upd('manpower.labor.${i}.count',this.value)"><button class="sm red" onclick="del('manpower.labor',${i})">×</button></div><div class="row">${inp(`manpower.labor.${i}.contractor`, r.contractor, 'المقاول')}${inp(`manpower.labor.${i}.place`, r.place, 'مكان العمل')}</div></div>`).join('') + `<button class="sm" onclick="S.manpower.labor.push({item:'',contractor:'',count:'',place:''});save();renderAll()">+ إضافة بند عمالة</button>
   <br><br><b>المعدات</b>` + (mpx.equip || []).map((r, i) => `<div class="row">${inp(`manpower.equip.${i}.name`, r.name, 'المعدة')}<input type="number" min="0" style="max-width:80px" value="${esc(r.count)}" oninput="upd('manpower.equip.${i}.count',this.value)"><button class="sm red" onclick="del('manpower.equip',${i})">×</button></div>`).join('') + `<button class="sm" onclick="S.manpower.equip.push({name:'',count:''});save();renderAll()">+ إضافة معدة</button>`;
  const qy = S.qty || [];
  const sQ = `<div class="row"><button onclick="document.getElementById('qf').click()">استيراد من ملف (اختيار الأعمدة)</button><button class="dark" onclick="downloadTemplate('qty')">تحميل نموذج الملف</button></div><input id="qf" type="file" accept=".xlsx,.xls,.csv" hidden onchange="openMapper(this.files[0],'qty');this.value=''"><p class="hint">أعمدة الملف: البند، الوحدة، كمية اليوم، الإجمالي (اختياري)</p>` + qy.map((r, i) => `<div class="card"><div class="row">${inp(`qty.${i}.item`, r.item, 'البند')}<button class="sm red" onclick="del('qty',${i})">×</button></div><div class="row">${inp(`qty.${i}.unit`, r.unit, 'الوحدة')}${inp(`qty.${i}.qty`, r.qty, 'كمية اليوم')}${inp(`qty.${i}.total`, r.total, 'الإجمالي')}</div></div>`).join('') + `<button onclick="S.qty=S.qty||[];S.qty.push({item:'',unit:'',qty:'',total:''});save();renderAll()">+ إضافة بند</button>`;
  const sS = `<div class="row"><button onclick="saveReport()">حفظ تقرير اليوم</button></div><div id="savedList" class="hint">...</div>`;
  const s3 = S.supplies.map((sp, i) => `<div class="card"><div class="row">${inp(`supplies.${i}.material`, sp.material, 'المادة (مثال: مواد لياسة)')}<button class="sm" onclick="mv('supplies',${i},-1)">↑</button><button class="sm" onclick="mv('supplies',${i},1)">↓</button><button class="sm red" onclick="del('supplies',${i})">×</button></div>${inp(`supplies.${i}.supplier`, sp.supplier, 'المورد')}${thumbs(`supplies.${i}.photos`, sp.photos)}<input type="file" accept="image/*" multiple onchange="addPhotos('supplies.${i}.photos',this.files,2)"><div class="hint">حتى صورتين</div></div>`).join('') + `<button onclick="S.supplies.push({material:'',supplier:'',photos:[]});save();renderAll()">+ إضافة توريد</button>`;
  const s4 = `<datalist id="cats">${CATS.map(c => `<option value="${c}">`).join('')}</datalist>` + S.works.map((w, i) => `<div class="card"><div class="row"><b>عمل ${i + 1}</b><button class="sm" onclick="mv('works',${i},-1)">↑</button><button class="sm" onclick="mv('works',${i},1)">↓</button><button class="sm" onclick="dup(${i})">نسخ</button><button class="sm red" onclick="del('works',${i})">×</button></div>
    <label>القسم</label><input type="text" list="cats" value="${esc(w.cat)}" oninput="upd('works.${i}.cat',this.value)">
    <label>الأعمال</label>${inp(`works.${i}.work`, w.work, 'مثال: لياسة')}
    <label>المكان</label>${inp(`works.${i}.zone`, w.zone, 'مثال: ZONE 3')}
    <div class="row"><div><label>المبنى</label>${inp(`works.${i}.building`, w.building, 'F1')}</div><div><label>الدور / الموقع</label>${inp(`works.${i}.floor`, w.floor, 'الملحق')}</div></div>
    <label>تفاصيل الموقع</label>${inp(`works.${i}.location`, w.location, 'مثال: منطقة المسابح')}
    <label>الصور</label>${thumbs(`works.${i}.photos`, w.photos)}<input type="file" accept="image/*" multiple onchange="addPhotos('works.${i}.photos',this.files)"><div class="hint">كل 6 صور في صفحة، وبعدها تكمل في صفحة تالية</div></div>`).join('') + `<button onclick="S.works.push({cat:'${CATS[0]}',work:'',zone:'',building:'',floor:'',location:'',photos:[]});save();renderAll()">+ إضافة عمل منفذ</button>`;
  const s5 = (S.pages || []).map((pg, i) => `<div class="card"><div class="row"><b>صفحة ${i + 1}</b><button class="sm" onclick="mv('pages',${i},-1)">↑</button><button class="sm" onclick="mv('pages',${i},1)">↓</button><button class="sm red" onclick="del('pages',${i})">×</button></div>
    <label>عنوان الصفحة</label>${inp(`pages.${i}.title`, pg.title, 'مثال: ملاحظات الموقع')}
    <label>النص (اختياري)</label><textarea rows="4" oninput="upd('pages.${i}.text',this.value)">${esc(pg.text)}</textarea>
    <label>الصور</label>${thumbs(`pages.${i}.photos`, pg.photos)}<input type="file" accept="image/*" multiple onchange="addPhotos('pages.${i}.photos',this.files)"></div>`).join('') + `<button onclick="S.pages=S.pages||[];S.pages.push({title:'',text:'',photos:[]});save();renderAll()">+ إضافة صفحة جديدة</button>`;
  ed.innerHTML = sec('s1', '١. بيانات التقرير', s1) + sec('sx', '٢. العمالة والمعدات (من ملف Excel)', sX) + sec('s2', '٢-أ. جدول يد عاملة بسيط (بديل)', s2) + sec('s3', '٣. التوريدات', s3) + sec('s4', '٤. الأعمال المنفذة', s4) + sec('s5', '٥. صفحات إضافية (حرة)', s5) + sec('sq', '٢-ب. الكميات (من ملف)', sQ).replace('<details data-id="sq"', '<details data-id="sq"') + sec('s6', '٦. التقارير المحفوظة', sS) + sec('s7', '٧. المستخدمون والصلاحيات', `<p class="hint" style="font-size:13px;color:#444"><b>مفيش حسابات ولا تسجيل دخول في هذه النسخة.</b> التطبيق بيشتغل بالكامل على جهازك: البيانات والتقارير المحفوظة موجودة في متصفح هذا الجهاز فقط، ولا تتبعت لأي سيرفر، وأي شخص يفتح الموقع من نفس المتصفح يشوف نفس البيانات. مفيش أدوار (مدير / مهندس / مشاهد) لأنها مش هتكون آمنة بدون سيرفر.<br>للمشاركة بين أكتر من شخص: استخدم زر "نسخة احتياطية" وابعت الملف، والشخص التاني يضغط "استرجاع".<br>حسابات حقيقية وصلاحيات وتخزين مشترك محتاجة سيرفر (Firebase مجاني ممكن)، وده تطوير لاحق لو حبيت.</p>`);
  refreshSaved();
  ed.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { d.open ? openSet.add(d.dataset.id) : openSet.delete(d.dataset.id); }));
}
function renderAll() { renderEditor(); renderPreview(); }
async function setLogo(i, f) { if (!f) return; S.settings.logos[i] = await readImg(f, 700, true); S.settings.logos = S.settings.logos.filter((v, k) => v || k < 4); save(); renderAll(); }
function rmLogo(i) { S.settings.logos.splice(i, 1); save(); renderAll(); }
function addRoles() { ROLES.forEach(r => S.manpower.rows.push({ role: r, company: '', count: '' })); save(); renderAll(); }
function dup(i) { const c = JSON.parse(JSON.stringify(S.works[i])); c.photos = []; S.works.splice(i + 1, 0, c); save(); renderAll(); }

/* ---------- demo data (generic placeholders) ---------- */
function ph(w, h, c1, c2, label) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold ' + Math.round(w / 9) + 'px Tahoma,Arial'; x.textAlign = 'center'; x.fillText(label, w / 2, h / 2); return c.toDataURL('image/jpeg', 0.8); }
function loadDemo() {
  S.settings.project = 'مشروع تجريبي'; S.settings.hero = ph(1200, 800, '#7b8a97', '#c9b99b', 'صورة المشروع');
  const lg = (t, c) => { const cv = document.createElement('canvas'); cv.width = 400; cv.height = 140; const x = cv.getContext('2d'); x.fillStyle = c; x.font = 'bold 64px Tahoma,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 200, 70); return cv.toDataURL('image/png'); };
  S.settings.logos = [lg('شعار 1', '#8a7a64'), lg('شعار 2', '#3b6ea5'), lg('شعار 3', '#2e7d4f')];
  S.manpower.rows = [['مدير المشروع', 'المقاول الرئيسي', 1], ['مهندس موقع', 'المقاول الرئيسي', 3], ['مشرف', 'مقاول الباطن', 4], ['عامل لياسة', 'مقاول الباطن', 22], ['دهان', 'مقاول الباطن', 12], ['عامل بلاط', 'مقاول الباطن', 15]].map(a => ({ role: a[0], company: a[1], count: a[2] }));
  S.supplies = [{ material: 'مواد لياسة', supplier: 'مورد تجريبي', photos: [ph(1000, 800, '#9a8f7c', '#5d5547', 'توريد')] }];
  const p = (n, l) => ph(n === 'l' ? 900 : 600, n === 'l' ? 600 : 900, '#6d7f6a', '#c4b79a', l);
  S.pages = [{ title: 'ملاحظات الموقع', text: 'ملاحظة تجريبية: تم الانتهاء من أعمال اللياسة في المنطقة الثالثة.\nالمطلوب: توريد مواد إضافية.', photos: [p('l', '١'), p('l', '٢')] }];
  S.works = [
    { cat: 'الأعمال المعمارية', work: 'لياسة', zone: 'ZONE 3', building: 'F1', floor: 'الملحق', location: 'منطقة المسابح', photos: [p('p', '١'), p('p', '٢'), p('p', '٣')] },
    { cat: 'الأعمال المعمارية', work: 'تركيب بورسلان الأرضيات', zone: 'ZONE 1', building: 'B1', floor: 'الطابق الأرضي', location: 'الممر الرئيسي', photos: [p('p', '١'), p('p', '٢')] },
    { cat: 'أعمال اللاندسكيب', work: 'تركيب جرانيت أرضيات', zone: 'ZONE 1', building: 'A,B', floor: 'الموقع العام', location: 'الممر الأوسط', photos: [p('l', '١'), p('l', '٢'), p('p', '٣'), p('p', '٤')] },
    { cat: 'أعمال القبو', work: 'دهانات', zone: 'BASEMENT - ZONE 2', building: 'D2', floor: 'القبو', location: '', photos: [p('p', '١'), p('l', '٢')] }
  ];
  save(); renderAll(); toast('تم تحميل مثال تجريبي');
}

/* ---------- saved reports + file import ---------- */
async function listSaved() { return (await DB.get('saved')) || {}; }
async function saveReport() { const a = await listSaved(); a[S.settings.date] = JSON.parse(JSON.stringify(S)); await DB.set('saved', a); await DB.set('state', S); toast('تم حفظ تقرير ' + fmtDate(S.settings.date)); refreshSaved(); }
async function refreshSaved() {
  const el = document.getElementById('savedList'); if (!el) return; const a = await listSaved(); const ks = Object.keys(a).sort().reverse();
  el.innerHTML = ks.length ? ks.map(k => `<div class="card"><div class="row"><b>${esc(fmtDate(k))}</b><span>${esc(a[k].settings.project || '')}</span><button class="sm" onclick="openSaved('${k}')">فتح</button><button class="sm red" onclick="delSaved('${k}')">حذف</button></div></div>`).join('') : 'لا توجد تقارير محفوظة بعد. التقارير تتحفظ على جهازك فقط.';
}
async function openSaved(k) { const a = await listSaved(); if (!a[k]) return; await saveReport(); S = Object.assign(blank(), a[k]); save(); renderAll(); toast('تم فتح تقرير ' + fmtDate(k)); }
async function delSaved(k) { if (!confirm('حذف التقرير المحفوظ؟')) return; const a = await listSaved(); delete a[k]; await DB.set('saved', a); refreshSaved(); }
function parseSheet(g) {
  const nz = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  let hr = g.findIndex(r => r.some(c => nz(c) === 'التخصص')); if (hr < 0) return null;
  const h = g[hr].map(nz); let end = g.length;
  const colHas = (c, re) => g.slice(hr + 1).some(r => re.test(nz(r[c])));
  const stopRow = (c) => { for (let i = hr + 1; i < g.length; i++) if (/^(المجموع|ملخص|إجمالي|اجمالي)/.test(nz(g[i][c]))) return i; return g.length; };
  const res = { staff: [], labor: [], equip: [], project: nz((g[hr - 3] || []).find(c => nz(c)) || '') };
  const sc = h.indexOf('التخصص'), se = stopRow(sc);
  for (let i = hr + 1; i < se; i++) { const role = nz(g[i][sc]); if (role) res.staff.push({ role, count: nz(g[i][sc + 1]) }); }
  h.forEach((t, c) => { if (t === 'البند') { const e = stopRow(c); for (let i = hr + 1; i < e; i++) { const item = nz(g[i][c]); if (item) res.labor.push({ item, contractor: nz(g[i][c + 1]), count: nz(g[i][c + 2]), place: nz(g[i][c + 3]) }); } } });
  h.forEach((t, c) => { if (/^معدة|^معدات/.test(t)) { const e = stopRow(c); for (let i = hr + 1; i < e; i++) { const name = nz(g[i][c]); if (name) res.equip.push({ name, count: nz(g[i][c + 1]) }); } } });
  return res;
}
const norm = v => String(v == null ? '' : v).trim();
function pickCol(head, keys, fallback) { const i = head.findIndex(h => keys.some(k => norm(h).toLowerCase().includes(k))); return i >= 0 ? i : fallback; }
async function importFile(kind, f) {
  if (!f) return; if (typeof XLSX === 'undefined') return toast('تعذر تحميل مكتبة Excel');
  if (kind === 'sheet') {
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); let res = null;
      for (const nm of wb.SheetNames) { const ws = wb.Sheets[nm]; const rg = XLSX.utils.decode_range(ws['!ref']); rg.s.r = 0; rg.s.c = 0; ws['!ref'] = XLSX.utils.encode_range(rg); const g = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }); res = parseSheet(g); if (res) break; }
      if (!res) return toast('ما لقيتش تنسيق العمالة والمعدات في الملف');
      S.manpower.staff = res.staff; S.manpower.labor = res.labor; S.manpower.equip = res.equip;
      if (res.project && !S.settings.project) S.settings.project = res.project;
      save(); renderAll(); toast('تم الاستيراد: ' + res.staff.length + ' كادر، ' + res.labor.length + ' بند عمالة، ' + res.equip.length + ' معدة'); openSet.add('sx'); renderEditor();
    } catch (e) { console.error(e); toast('تعذر قراءة الملف'); }
    return;
  }
  try {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).filter(r => r.some(c => norm(c)));
    if (rows.length < 2) return toast('الملف فاضي أو ما فيهوش صفوف');
    if (kind === 'sheet') return;
    const head = rows[0], data = rows.slice(1);
    if (kind === 'mp') { const a = pickCol(head, ['مسمى', 'وظيف', 'role'], 0), b = pickCol(head, ['شركة', 'مقاول', 'company'], 1), c = pickCol(head, ['عدد', 'count'], 2);
      S.manpower.rows = data.map(r => ({ role: norm(r[a]), company: norm(r[b]), count: norm(r[c]) })).filter(r => r.role); }
    else { const a = pickCol(head, ['بند', 'وصف', 'item'], 0), b = pickCol(head, ['وحد', 'unit'], 1), c = pickCol(head, ['يوم', 'كمي', 'qty'], 2), d = pickCol(head, ['إجمالي', 'اجمالي', 'تراكم', 'total'], 3);
      S.qty = data.map(r => ({ item: norm(r[a]), unit: norm(r[b]), qty: norm(r[c]), total: norm(r[d]) })).filter(r => r.item); }
    save(); renderAll(); toast('تم استيراد ' + (kind === 'mp' ? S.manpower.rows.length : S.qty.length) + ' صف');
  } catch (e) { toast('تعذر قراءة الملف'); }
}
function downloadTemplate(kind) {
  const d = kind === 'mp' ? [['المسمى الوظيفي', 'الشركة', 'العدد'], ['عامل لياسة', 'مقاول الباطن', 10], ['دهان', 'مقاول الباطن', 5]] : [['البند', 'الوحدة', 'كمية اليوم', 'الإجمالي'], ['لياسة', 'م2', 120, 800], ['بلاط', 'م2', 60, 300]];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(d), 'Sheet1'); XLSX.writeFile(wb, kind === 'mp' ? 'نموذج-اليد-العاملة.xlsx' : 'نموذج-الكميات.xlsx');
}


/* ---------- column mapper (any Excel/CSV layout) ---------- */
const TARGETS = {
  labor: { name: 'العمالة (بند / مقاول / عدد / مكان)', path: 'manpower.labor', fields: [['item', 'البند', ['بند', 'وصف', 'عمل', 'item']], ['contractor', 'المقاول', ['مقاول', 'شركة', 'contractor', 'company']], ['count', 'العدد', ['عدد', 'count', 'qty']], ['place', 'مكان العمل', ['مكان', 'موقع', 'منطقة', 'place']]] },
  staff: { name: 'الكادر الإداري والهندسي', path: 'manpower.staff', fields: [['role', 'التخصص / المسمى', ['تخصص', 'مسمى', 'وظيف', 'role']], ['count', 'العدد', ['عدد', 'count']]] },
  equip: { name: 'المعدات', path: 'manpower.equip', fields: [['name', 'المعدة', ['معد', 'ماكين', 'equip']], ['count', 'العدد', ['عدد', 'count']]] },
  qty: { name: 'الكميات', path: 'qty', fields: [['item', 'البند', ['بند', 'وصف', 'item']], ['unit', 'الوحدة', ['وحد', 'unit']], ['qty', 'كمية اليوم', ['يوم', 'كمي', 'qty']], ['total', 'الإجمالي', ['إجمالي', 'اجمالي', 'تراكم', 'total']]] },
  mp: { name: 'جدول يد عاملة بسيط', path: 'manpower.rows', fields: [['role', 'المسمى الوظيفي', ['مسمى', 'وظيف', 'role']], ['company', 'الشركة', ['شركة', 'مقاول', 'company']], ['count', 'العدد', ['عدد', 'count']]] }
};
let MAP = null;
const colName = i => { let n = '', k = i + 1; while (k > 0) { const m = (k - 1) % 26; n = String.fromCharCode(65 + m) + n; k = Math.floor((k - 1) / 26); } return n; };
async function openMapper(file, target) {
  if (!file) return; if (typeof XLSX === 'undefined') return toast('تعذر تحميل مكتبة Excel');
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const grids = wb.SheetNames.map(nm => { const ws = wb.Sheets[nm]; if (!ws['!ref']) return []; const rg = XLSX.utils.decode_range(ws['!ref']); rg.s.r = 0; rg.s.c = 0; ws['!ref'] = XLSX.utils.encode_range(rg); return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }); });
    MAP = { names: wb.SheetNames, grids, sheet: 0, hdr: 0, target: target || 'labor', cols: {}, stop: true };
    autoHeader(); autoCols(); drawMapper();
  } catch (e) { console.error(e); toast('تعذر قراءة الملف'); }
}
function autoHeader() {
  const g = MAP.grids[MAP.sheet] || [], kw = TARGETS[MAP.target].fields.flatMap(f => f[2]); let best = -1, bi = 0;
  g.slice(0, 30).forEach((r, i) => { const sc = r.filter(c => { const t = norm(c).toLowerCase(); return t && t.length < 40 && kw.some(w => t.includes(w)); }).length; if (sc > best) { best = sc; bi = i; } });
  MAP.hdr = best > 0 ? bi : Math.max(0, g.findIndex(r => r.filter(c => norm(c)).length >= 2));
}
function autoCols() {
  const g = MAP.grids[MAP.sheet] || [], h = (g[MAP.hdr] || []).map(norm), T = TARGETS[MAP.target];
  const key = MAP.target + '|' + h.join('|'); let saved = null; try { saved = (JSON.parse(localStorage.getItem('dr_maps') || '{}'))[key]; } catch (e) { }
  MAP.cols = {}; T.fields.forEach((f, k) => { if (saved && saved[f[0]] != null) MAP.cols[f[0]] = saved[f[0]]; else { const i = h.findIndex(x => f[2].some(w => x.toLowerCase().includes(w))); MAP.cols[f[0]] = i >= 0 ? i : ''; } });
}
function mappedRows() {
  const g = MAP.grids[MAP.sheet] || [], T = TARGETS[MAP.target], out = [], sc = MAP.cols[T.fields[0][0]];
  for (let i = MAP.hdr + 1; i < g.length; i++) {
    const r = g[i];
    if (MAP.stop && r.some(c => /^(المجموع|إجمالي|اجمالي|ملخص)/.test(norm(c)))) break;
    const o = {}; T.fields.forEach(f => { const c = MAP.cols[f[0]]; o[f[0]] = c === '' || c == null ? '' : norm(r[c]); });
    if (o[T.fields[0][0]]) out.push(o);
  }
  return out;
}
function drawMapper() {
  let ov = document.getElementById('mapper'); if (!ov) { ov = document.createElement('div'); ov.id = 'mapper'; ov.style.cssText = 'position:fixed;inset:0;background:#000a;z-index:60;overflow:auto;padding:14px'; document.body.appendChild(ov); }
  const g = MAP.grids[MAP.sheet] || [], h = g[MAP.hdr] || [], T = TARGETS[MAP.target], ncol = Math.max(0, ...g.slice(0, 60).map(r => r.length));
  const opts = sel => `<option value="">— لا شيء —</option>` + Array.from({ length: ncol }, (_, i) => `<option value="${i}" ${String(sel) === String(i) ? 'selected' : ''}>${colName(i)}: ${esc(norm(h[i]).slice(0, 30))}</option>`).join('');
  const rows = mappedRows().slice(0, 6);
  ov.innerHTML = `<div style="background:#fff;max-width:640px;margin:0 auto;border-radius:12px;padding:14px">
   <h3 style="margin:0 0 8px">استيراد من ملف: اختيار الأعمدة</h3>
   <label>الصفحة (Sheet)</label><select onchange="MAP.sheet=+this.value;autoHeader();autoCols();drawMapper()">${MAP.names.map((n, i) => `<option value="${i}" ${i === MAP.sheet ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
   <label>يتم استيراده كـ</label><select onchange="MAP.target=this.value;autoHeader();autoCols();drawMapper()">${Object.keys(TARGETS).map(k => `<option value="${k}" ${k === MAP.target ? 'selected' : ''}>${TARGETS[k].name}</option>`).join('')}</select>
   <label>رقم صف العناوين في الملف</label><input type="number" min="1" value="${MAP.hdr + 1}" onchange="MAP.hdr=Math.max(0,+this.value-1);autoCols();drawMapper()">
   ${T.fields.map(f => `<label>${f[1]}</label><select onchange="MAP.cols['${f[0]}']=this.value;drawMapper()">${opts(MAP.cols[f[0]])}</select>`).join('')}
   <label><input type="checkbox" ${MAP.stop ? 'checked' : ''} onchange="MAP.stop=this.checked;drawMapper()"> التوقف عند صف "المجموع / الإجمالي"</label>
   <div class="hint">معاينة (أول ${rows.length} صفوف من ${mappedRows().length}):</div>
   <div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12px">${rows.map(r => `<tr>${T.fields.map(f => `<td style="border:1px solid #ccc;padding:3px">${esc(r[f[0]])}</td>`).join('')}</tr>`).join('') || '<tr><td>لا توجد صفوف، راجع الأعمدة</td></tr>'}</table></div>
   <div class="row" style="margin-top:10px"><button onclick="applyMap(false)">استبدال البيانات الحالية</button><button class="dark" onclick="applyMap(true)">إضافة للموجود</button><button class="red" onclick="closeMapper()">إلغاء</button></div></div>`;
}
function closeMapper() { const o = document.getElementById('mapper'); if (o) o.remove(); MAP = null; }
function applyMap(add) {
  const T = TARGETS[MAP.target], rows = mappedRows(); if (!rows.length) return toast('مفيش صفوف للاستيراد');
  const k = T.path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]];
  const last = k[k.length - 1]; o[last] = add ? (o[last] || []).concat(rows) : rows;
  const g = MAP.grids[MAP.sheet] || [], hs = (g[MAP.hdr] || []).map(norm); try { const m = JSON.parse(localStorage.getItem('dr_maps') || '{}'); m[MAP.target + '|' + hs.join('|')] = MAP.cols; localStorage.setItem('dr_maps', JSON.stringify(m)); } catch (e) { }
  const n = rows.length; closeMapper(); save(); openSet.add(MAP === null ? 'sx' : 'sx'); renderAll(); toast('تم استيراد ' + n + ' صف (والتنسيق اتحفظ للمرة الجاية)');
}

/* ---------- init ---------- */
(async function () {
  const v = await DB.get('state'); if (v && v.settings) S = Object.assign(blank(), v);
  renderAll();
})();


/* ---------- Word export ---------- */
async function exportDOCX() {
  if (typeof docx === 'undefined') return toast('تعذر تحميل مكتبة Word');
  toast('جاري تجهيز ملف Word...');
  const D = docx, st = S.settings, FONT = 'Tahoma';
  const bytes = u => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const run = (t, o = {}) => new D.TextRun(Object.assign({ text: String(t == null ? '' : t), font: FONT, rightToLeft: true }, o));
  const para = (t, o = {}) => new D.Paragraph({ bidirectional: true, alignment: o.align || D.AlignmentType.CENTER, pageBreakBefore: !!o.brk, spacing: { before: o.before || 80, after: o.after || 80 }, children: [run(t, { bold: !!o.bold, size: (o.size || 24), color: o.color })] });
  async function pic(src, maxW, maxH) { const im = await loadImg(src); if (!im) return null; const k = Math.min(maxW / im.width, maxH / im.height, 1e9); const type = src.startsWith('data:image/png') ? 'png' : 'jpg'; return new D.ImageRun({ type, data: bytes(src), transformation: { width: Math.round(im.width * k), height: Math.round(im.height * k) } }); }
  const border = { style: D.BorderStyle.SINGLE, size: 4, color: '8A7F70' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (t, o = {}) => new D.TableCell({ borders, width: o.w ? { size: o.w, type: D.WidthType.PERCENTAGE } : undefined, columnSpan: o.span, shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined, verticalAlign: D.VerticalAlign.CENTER, children: [para(t, { bold: o.bold, size: 22, before: 40, after: 40, color: o.color })] });
  const table = rows => new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, rows });
  const photosTable = async (arr, cols, mw, mh) => {
    const rows = []; for (let i = 0; i < arr.length; i += cols) { const cells = []; for (let j = 0; j < cols; j++) { const src = arr[i + j]; const r = src ? await pic(src, mw, mh) : null; cells.push(new D.TableCell({ borders: { top: { style: D.BorderStyle.NONE }, bottom: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE } }, children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 60, after: 60 }, children: r ? [r] : [] })] })); } rows.push(new D.TableRow({ children: cells })); }
    return new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, rows });
  };
  const ch = [];
  // cover
  ch.push(para(st.title || 'التقرير اليومي', { bold: true, size: 56, before: 200 }));
  if (st.project) ch.push(para(st.project, { bold: true, size: 40 }));
  ch.push(para(fmtDate(st.date), { bold: true, size: 32, color: '555555' }));
  if (st.hero) { const r = await pic(st.hero, 520, 420); if (r) ch.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 200 }, children: [r] })); }
  // manpower (imported sheet)
  for (const t of mpTables()) {
    ch.push(para(t.title, { bold: true, size: 36, brk: true }));
    const tw = t.cols.reduce((a, c) => a + c[1], 0), w = t.cols.map(c => Math.round(c[1] / tw * 100));
    const rows = [new D.TableRow({ tableHeader: true, children: t.cols.map((c, i) => cell(c[0], { w: w[i], fill: '2B2B2B', bold: true, color: 'FFFFFF' })) })];
    t.rows.forEach((r, i) => rows.push(new D.TableRow({ children: r.map((v, k) => cell(v, { w: w[k], fill: i % 2 ? 'F3F1ED' : undefined })) })));
    t.foot.forEach(r => rows.push(new D.TableRow({ children: r.map((v, k) => cell(v, { w: w[k], fill: 'B8A58C', bold: true })) })));
    ch.push(table(rows));
  }
  // manpower (simple)
  const mp = S.manpower;
  if (mp.image || mp.rows.length) {
    ch.push(para('بيان أعداد اليد العاملة بالموقع', { bold: true, size: 36, brk: true }));
    if (mp.image) { const r = await pic(mp.image, 560, 760); if (r) ch.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [r] })); }
    else {
      const hd = ['م', 'المسمى الوظيفي', 'الشركة / المقاول', 'العدد'], w = [8, 42, 35, 15];
      const rows = [new D.TableRow({ tableHeader: true, children: hd.map((h, i) => cell(h, { w: w[i], fill: '2B2B2B', bold: true, color: 'FFFFFF' })) })];
      mp.rows.forEach((r, i) => rows.push(new D.TableRow({ children: [String(i + 1), r.role, r.company, r.count].map((v, k) => cell(v, { w: w[k], fill: i % 2 ? 'F3F1ED' : undefined })) })));
      const tot = mp.rows.reduce((a, r) => a + (parseFloat(r.count) || 0), 0);
      rows.push(new D.TableRow({ children: [cell('', { w: w[0], fill: 'B8A58C' }), cell('إجمالي اليد العاملة', { w: w[1], fill: 'B8A58C', bold: true }), cell('', { w: w[2], fill: 'B8A58C' }), cell(String(tot), { w: w[3], fill: 'B8A58C', bold: true })] }));
      ch.push(table(rows));
    }
  }
  if ((S.qty || []).length) {
    ch.push(para('الكميات المنفذة', { bold: true, size: 36, brk: true }));
    const hd = ['م', 'البند', 'الوحدة', 'كمية اليوم', 'الإجمالي'], w = [7, 43, 14, 18, 18];
    const rows = [new D.TableRow({ tableHeader: true, children: hd.map((h, i) => cell(h, { w: w[i], fill: '2B2B2B', bold: true, color: 'FFFFFF' })) })];
    S.qty.forEach((r, i) => rows.push(new D.TableRow({ children: [String(i + 1), r.item, r.unit, r.qty, r.total].map((v, k) => cell(v, { w: w[k], fill: i % 2 ? 'F3F1ED' : undefined })) })));
    ch.push(table(rows));
  }
  for (const sp of S.supplies) {
    ch.push(para('التوريدات الخاصة بالمشروع', { bold: true, size: 36, brk: true }));
    ch.push(await photosTable(sp.photos.filter(Boolean), 1, 460, 300));
    ch.push(para(sp.material || '', { bold: true, size: 30 }));
    if (sp.supplier) ch.push(para('المورد: ' + sp.supplier, { size: 26 }));
  }
  if (S.works.length) ch.push(para('الأعمال المنفذة بالمشروع', { bold: true, size: 44, brk: true, before: 1500 }));
  for (const w of S.works) {
    const ph = w.photos.filter(Boolean);
    ch.push(para(w.cat || '', { bold: true, size: 36, brk: true }));
    if (ph.length) ch.push(await photosTable(ph, ph.length === 1 ? 1 : (ph.length === 2 || ph.length === 4 ? 2 : 3), ph.length === 1 ? 300 : (ph.length === 2 || ph.length === 4 ? 230 : 150), ph.length === 1 ? 420 : 260));
    ch.push(para('', {}));
    ch.push(table([
      new D.TableRow({ children: [cell('الأعمال', { w: 20, fill: 'E6E1D9', bold: true }), cell(w.work, { w: 80, span: 3, bold: true })] }),
      new D.TableRow({ children: [cell('المكان', { w: 20, fill: 'E6E1D9', bold: true }), cell(w.zone, { w: 80, span: 3 })] }),
      new D.TableRow({ children: [cell('المبنى', { w: 20, fill: 'E6E1D9', bold: true }), cell(w.building, { w: 20 }), cell(w.floor, { w: 25 }), cell(w.location, { w: 35 })] })
    ]));
  }
  for (const pg of (S.pages || [])) {
    ch.push(para(pg.title || '', { bold: true, size: 36, brk: true }));
    (pg.text || '').split('\n').forEach(l => ch.push(para(l, { size: 26, align: D.AlignmentType.RIGHT })));
    const ph = pg.photos.filter(Boolean); if (ph.length) ch.push(await photosTable(ph, ph.length === 1 ? 1 : 2, ph.length === 1 ? 320 : 230, 300));
  }
  ch.push(para('نهاية التقرير اليومي', { bold: true, size: 44, brk: true, before: 1500 }));
  ch.push(para('شكراً لكم', { bold: true, size: 56, color: '8A7A64' }));
  // header logos
  const logos = st.logos.filter(Boolean), hr = [];
  for (const l of logos) { const r = await pic(l, 110, 40); if (r) { hr.push(r); hr.push(run('   ')); } }
  const header = new D.Header({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: hr })] });
  const doc = new D.Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 900, left: 900, right: 900 } } }, headers: { default: header }, children: ch }] });
  const blob = await D.Packer.toBlob(doc);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'التقرير-اليومي-' + st.date + '.docx'; document.body.appendChild(a); a.click(); a.remove();
  toast('تم تحميل ملف Word');
}
