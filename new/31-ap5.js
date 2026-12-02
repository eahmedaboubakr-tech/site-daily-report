const isMetaPath = p => /\.(emf|wmf)$/i.test(p || '');

function impDate(t) {
  const n = impNorm(t).toLowerCase(); let m = n.match(/(\d{1,2})\s*[-–/]\s*(\d{1,2})\s*[-–/]\s*(\d{4})/);
  if (m) return m[3] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
  m = n.match(/(\d{1,2})\s*[-–]?\s*([^\d\s][^\d]*?)\s*(\d{4})/);
  if (m) { const w = m[2].trim(); for (let i = 0; i < 12; i++) if (AR_MONTHS[i].some(x => w.startsWith(impNorm(x).toLowerCase()) || impNorm(x).toLowerCase().startsWith(w))) return m[3] + '-' + String(i + 1).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0'); }
  return '';
}
const IMP_LBL = { work: ['الاعمال'], zone: ['المكان'], bld: ['المبني', 'المبنى'] };
async function impBlobImg(z, path) {
  const f = z.file(path); if (!f) return null; const ext = (path.split('.').pop() || '').toLowerCase();
  if (isMetaPath(path)) return metaImg(z, path);
  if (!['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) return null;
  const mime = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : ext === 'bmp' ? 'image/bmp' : 'image/jpeg';
  try { const b = await f.async('blob'); return await readImg(new File([b], 'i.' + ext, { type: mime }), 1400, ext === 'png'); } catch (e) { return null; }
}
const relMap = async (z, p) => { const f = z.file(p); const m = {}; if (!f) return m; const d = new DOMParser().parseFromString(await f.async('string'), 'application/xml'); [...(d.getElementsByTagName ? d.getElementsByTagName('Relationship') : [])].forEach(r => { m[r.getAttribute('Id')] = r.getAttribute('Target'); }); return m; };
const xmlP = async (z, p) => { const f = z.file(p); return f ? new DOMParser().parseFromString((await f.async('string')).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' '), 'application/xml') : null; };
const ln = (el, n) => el && el.getElementsByTagName ? [...el.getElementsByTagName('*')].filter(e => e.localName === n) : [];
const kids = (el, n) => el && el.children ? [...el.children].filter(e => e.localName === n) : [];
function paraText(p) { let s = ''; (function w(n) { if (!n || !n.children) return; for (const c of n.children) { if (c.localName === 't') s += c.textContent; else if (c.localName === 'br' || c.localName === 'tab') s += ' '; else if (c.localName === 'fld' || c.localName === 'r' || c.localName === 'hyperlink' || c.localName === 'smartTag' || c.localName === 'ins' || c.localName === 'sdt' || c.localName === 'sdtContent' || c.localName === 'fldSimple') w(c); } })(p); return s.replace(/\s+/g, ' ').trim(); }
const resolveMedia = (base, t) => { if (!t) return ''; if (t.startsWith('/')) return t.slice(1); const parts = base.split('/'); parts.pop(); t.split('/').forEach(s => { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s); }); return parts.join('/'); };
// --- PPTX -> pages
async function pptxPages(z) {
  const pres = await xmlP(z, 'ppt/presentation.xml'), sz = ln(pres, 'sldSz')[0], SW = sz ? +sz.getAttribute('cx') || 9144000 : 9144000, SH = sz ? +sz.getAttribute('cy') || 6858000 : 6858000;
  const prel = await relMap(z, 'ppt/_rels/presentation.xml.rels'); let order = ln(pres, 'sldId').map(e => prel[e.getAttribute('r:id') || e.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')]).filter(Boolean).map(t => resolveMedia('ppt/presentation.xml', t));
  if (!order.length) order = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  const pages = [];
  for (const sp of order) {
    let d; try { d = await xmlP(z, sp); } catch (e) { d = null; } if (!d || !d.documentElement || d.documentElement.localName === 'parsererror') { pages.push({ texts: [], tables: [], pics: [], shapes: [], bad: true }); continue; } const rels = await relMap(z, sp.replace('slides/', 'slides/_rels/') + '.rels').catch(() => ({})), tree = ln(d, 'spTree')[0] || d.documentElement, pg = { texts: [], tables: [], pics: [], shapes: [] };
    const geo = el => { const x = ln(el, 'xfrm')[0]; if (!x) return null; const o = ln(x, 'off')[0], e = ln(x, 'ext')[0]; if (!o || !e) return null; if (!+e.getAttribute('cx') && !+e.getAttribute('cy')) return null; return { x: +o.getAttribute('x') / SW, y: +o.getAttribute('y') / SH, w: +e.getAttribute('cx') / SW, h: +e.getAttribute('cy') / SH }; };
    const walk = el => { if (!el || !el.children) return; for (const c of el.children) {
      if (c.localName === 'sp') { const ps = ln(c, 'p').map(paraText).filter(x => x && !/^صفحة\s*\d+\s*من\s*\d+$/.test(x)); if (ps.length) pg.shapes.push({ g: geo(c), ps }); }
      else if (c.localName === 'pic') { const b = ln(c, 'blip')[0]; const id = b && (b.getAttribute('r:embed') || b.getAttribute('embed')); if (id && rels[id]) pg.pics.push({ g: geo(c), path: resolveMedia(sp, rels[id]) }); }
      else if (c.localName === 'graphicFrame') { const t = ln(c, 'tbl')[0]; if (t) pg.tables.push({ g: geo(c), rows: ln(t, 'tr').map(tr => kids(tr, 'tc').map(tc => ln(tc, 'p').map(paraText).filter(Boolean).join(' '))) }); else if (ln(c, 'oleObj').length) { ln(c, 'pic').forEach(pc => { const b = ln(pc, 'blip')[0], id = b && (b.getAttribute('r:embed') || b.getAttribute('embed')); if (id && rels[id]) pg.pics.push({ g: geo(c), path: resolveMedia(sp, rels[id]) }); }); } }
      else if (c.localName === 'grpSp') walk(c); } };
    try { pg.emb = Object.values(rels).filter(t => /embeddings\/[^/]+\.xls[xm]?$/i.test(t) && !/^file:/i.test(t)).map(t => resolveMedia(sp, t)); } catch (e) { pg.emb = []; }
    try { walk(tree); } catch (e) { pg.bad = true; } pages.push(pg);
  }
  return pages;
}
// --- DOCX -> pages
async function docxPages(z) {
  const doc = await xmlP(z, 'word/document.xml'); if (!doc) throw new Error('لا يوجد word/document.xml في الملف'); const rels = await relMap(z, 'word/_rels/document.xml.rels'), body = ln(doc, 'body')[0] || (doc && doc.documentElement), pages = []; let cur = { texts: [], tables: [], pics: [], shapes: [] };
  const push = () => { if (cur.texts.length || cur.tables.length || cur.pics.length) pages.push(cur); cur = { texts: [], tables: [], pics: [], shapes: [] }; };
  const blips = el => ln(el, 'blip').map(b => b.getAttribute('r:embed')).filter(id => id && rels[id]).map(id => ({ g: null, path: resolveMedia('word/document.xml', rels[id]) }));
  for (const c of (body && body.children ? body.children : [])) {
    if (c.localName === 'p') {
      const pb = ln(c, 'pageBreakBefore').length > 0; if (pb) push();
      const t = paraText(c); if (t) cur.texts.push(t); blips(c).forEach(p => cur.pics.push(p));
      if (ln(c, 'br').some(b => b.getAttribute('w:type') === 'page')) push();
    } else if (c.localName === 'tbl') {
      const rows = kids(c, 'tr').map(tr => kids(tr, 'tc').map(tc => ln(tc, 'p').map(paraText).filter(Boolean).join(' '))), im = blips(c);
      if (im.length && rows.every(r => r.every(x => !x))) im.forEach(p => cur.pics.push(p)); else { cur.tables.push({ g: null, rows }); im.forEach(p => cur.pics.push(p)); }
    }
  }
  push();
  const logos = []; for (const n of Object.keys(z.files).filter(n => /^word\/header\d*\.xml$/.test(n))) { const h = await xmlP(z, n), hr = await relMap(z, n.replace('word/', 'word/_rels/') + '.rels'); ln(h, 'blip').forEach(b => { const id = b.getAttribute('r:embed'); if (id && hr[id]) logos.push(resolveMedia(n, hr[id])); }); }
  pages.forEach(p => { p.hdrLogos = logos; });
  return pages;
}
// --- classify and fill
function impInfo(tables) {
  const r = { work: '', zone: '', building: '', floor: '', location: '' }; let ok = false;
  tables.forEach(t => t.rows.forEach(row => {
    const cells = row.map(x => x || ''), li = cells.findIndex(x => ['الاعمال', 'المكان', 'المبني'].includes(impNorm(x)));
    if (li < 0) return; ok = true; const lab = impNorm(cells[li]); let vals = cells.filter((x, i) => i !== li && x !== ''); if (li === cells.length - 1) vals = vals.reverse();
    if (lab === 'الاعمال') r.work = vals.join(' '); else if (lab === 'المكان') r.zone = vals.join(' ');
    else { r.building = cells.filter((x, i) => i !== li)[li === 0 ? 0 : cells.length - 2 - 0] || ''; const v = li === 0 ? cells.slice(1) : cells.slice(0, -1).reverse(); r.building = v[0] || ''; r.floor = v[1] || ''; r.location = v[2] || ''; }
  }));
  return ok ? r : null;
}
const impNum = v => { const n = parseFloat(String(v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? '' : n; };
function impBody(t) { const rows = t.rows.slice(1).filter(r => r.some(Boolean)); return rows.filter(r => !(String(r[0] || '').trim() === '' && /^(اجمالي|الاجمالي|عدد|مجموع)/.test(impNorm(r[1] || '')))); }

/* ---------- recover tables drawn as shapes (v40) ---------- */
function shapeTable(p) {
  const N = x => impNorm(String(x || '')).replace(/\s+/g, ' ').trim(), cells = (p.shapes || []).filter(q => q.g && q.ps && q.ps.length).map(q => ({ g: q.g, t: q.ps.join(' ').replace(/\s+/g, ' ').trim() }));
  const is = (c, re) => re.test(N(c.t)); if (cells.length < 8) return null;
  const hdrs = cells.filter(c => is(c, /^(البند|المقاول|العدد|مكان العمل|التخصص|المعده( \/ الماكينه)?|المعدات|الماكينه)$/));
  if (hdrs.length < 2) return null;
  const hy = Math.min(...hdrs.map(c => c.g.y)), hrow = hdrs.filter(c => Math.abs(c.g.y - hy) < 0.01); if (hrow.length < 2) return null;
  const by = re => hrow.find(c => is(c, re)), cItem = by(/^البند$/), cCon = by(/^المقاول$/), cCnt = by(/^العدد$/), cPl = by(/^مكان العمل$/), cRole = by(/^التخصص$/), cEq = by(/^(المعده|المعدات|الماكينه|المعده \/ الماكينه)$/);
  let kind = '', cols = {}; if (cItem && cCon) { kind = 'labor'; cols = { item: cItem, contractor: cCon, count: cCnt, place: cPl }; } else if (cRole && cCnt) { kind = 'staff'; cols = { role: cRole, count: cCnt }; } else if (cEq && cCnt) { kind = 'equip'; cols = { name: cEq, count: cCnt }; } else return null;
  const hh = Math.max(...hrow.map(c => c.g.h)), data = cells.filter(c => c.g.y > hy + hh * 0.6 && !hrow.includes(c)); const ks = Object.keys(cols).filter(k => cols[k]);
  const colOf = c => { const cx = c.g.x + c.g.w / 2; let best = null, bd = 9; ks.forEach(k => { const h = cols[k], d = Math.abs(cx - (h.g.x + h.g.w / 2)); if (d < bd && cx > h.g.x - 0.01 && cx < h.g.x + h.g.w + 0.01) { bd = d; best = k; } }); return best; };
  const rows = []; data.slice().sort((a, b) => (a.g.y + a.g.h / 2) - (b.g.y + b.g.h / 2)).forEach(c => { const cy = c.g.y + c.g.h / 2, k = colOf(c); if (!k) return; let r = rows.find(r => Math.abs(r.cy - cy) < Math.max(c.g.h, r.h) * 0.45); if (!r) { r = { cy, h: c.g.h, v: {} }; rows.push(r); } r.v[k] = r.v[k] ? r.v[k] + ' ' + c.t : c.t; });
  const out = rows.filter(r => !/^(الاجمالي|اجمالي|عدد المعدات|المجموع)/.test(N(r.v.item || r.v.role || r.v.name || ''))).map(r => { const o = {}; ks.forEach(k => { o[k] = (r.v[k] || '').trim(); }); return o; }).filter(o => (o.item || o.role || o.name || '').trim());
  return { kind, rows: out };
}
/* ---------- per-page import: pick sheet, pick part, choose page, copy or link ---------- */
function impOptsDlg() { return new Promise(res => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#0006;z-index:20000;display:flex;align-items:center;justify-content:center;direction:rtl'; d.innerHTML = '<div style="background:#fff;border-radius:12px;padding:18px 22px;min-width:280px;font-size:14px"><b>استيراد الملف</b><p style="margin:8px 0">صفحات ثابتة مع الاستيراد (يمكن تعديلها أو حذفها لاحقاً):</p><label style="display:block;margin:4px 0"><input type="checkbox" id="io_c" checked> الغلاف</label><label style="display:block;margin:4px 0"><input type="checkbox" id="io_e" checked> صفحة الختام</label>'+(((S.blocks || []).length + (S.pages || []).length) >= 3 ? '<div style="margin-top:8px;padding-top:8px;border-top:1px solid #eee"><label style="display:block;margin:4px 0"><input type="radio" name="io_m" id="io_rep" checked> استبدال التقرير الحالي (تُحفظ نسخة منه أولاً)</label><label style="display:block;margin:4px 0"><input type="radio" name="io_m" id="io_add"> إضافة بعد الصفحات الحالية</label></div>' : '')+'<div style="margin-top:12px;display:flex;gap:8px"><button id="io_ok" style="background:#2e7d4f;color:#fff;border:0;border-radius:6px;padding:6px 16px">استيراد</button><button id="io_no" style="border:1px solid #bbb;border-radius:6px;padding:6px 16px;background:#fff">إلغاء</button></div></div>'; document.body.appendChild(d); const q = id => d.querySelector('#' + id); q('io_ok').onclick = () => { const o = { replace: !!(q('io_rep') && q('io_rep').checked), cover: q('io_c').checked, toc: false, end: q('io_e').checked }; d.remove(); res(o); }; q('io_no').onclick = () => { d.remove(); res(null); }; }); }

function tplLay(id) { const t = allTpls().find(x => x.id === (id || (S.settings || {}).tplId)); return Object.assign({ band: false, tf: 'grey', cols: 0, fit: 'contain', tmax: 30 }, (t && t.lay) || {}); }
function cvGridRects(srcs, y0, GAP, yMax) {
  const A = CVA(), n = srcs.length, ds = srcs.map(x => { const d = dimsOf(x); return (d && d.w > 0 && d.h > 0) ? d.w / d.h : 4 / 3; });
  const areaH = Math.max(0.15, (yMax || 0.985) - y0), fw = 0.96, gx = GAP, gy = GAP * A.w / A.h; let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), cw = (fw - gx * (cols - 1)) / cols, chh = (areaH - gy * (rows - 1)) / rows; if (cw <= 0 || chh <= 0) continue;
    let sc = 0; const rc = ds.map(q => { const w = Math.min(cw * A.w, chh * A.h * q), h = w / q; sc += w * h; return { w: w / A.w, h: h / A.h }; });
    if (!best || sc > best.sc * 1.001) best = { cols, rows, cw, chh, rc, sc };
  }
  const out = [], b = best; if (!b) return out;
  const used = b.rows * b.chh + (b.rows - 1) * gy, yTop = y0 + Math.max(0, (areaH - used) / 2);
  for (let k = 0; k < n; k++) {
    const r = Math.floor(k / b.cols), c = k % b.cols, inRow = Math.min(b.cols, n - r * b.cols), rowW = inRow * b.cw + (inRow - 1) * gx, xs = 0.02 + (fw - rowW) / 2;
    const cx = xs + c * (b.cw + gx), cy = yTop + r * (b.chh + gy), q = b.rc[k];
    out.push({ x: cx + (b.cw - q.w) / 2, y: cy + (b.chh - q.h) / 2, w: q.w, h: q.h });
  }
  return out;
}
function fixImportedCanvas(b) {
  if (!b || b.type !== 'canvas' || !b.objs || !b.objs.length) return false;
  const ph = b.objs.filter(o => o.k === 'photo' && o.img);
  const phTop = ph.length ? Math.min.apply(null, ph.map(o => o.y)) : 1;
  const txs = b.objs.filter(o => o.k === 'text').sort((m, n) => m.y - n.y);
  let titles = (txs.length && txs[0].y < 0.25 && txs[0].y < phTop) ? [txs[0]] : [];
  if (!titles.length && txs.length > 1) { const tt = txs.slice().sort((m, n) => (n.size || 0) - (m.size || 0))[0]; if (tt && (tt.size || 0) > Math.max.apply(null, txs.filter(x => x !== tt).map(x => x.size || 0)) && String(tt.text || '').length < 120) titles = [tt]; }
  if (!titles.length && txs.length === 1 && txs[0].y > phTop && String(txs[0].text || '').length < 60 && (txs[0].bold || (txs[0].size || 0) >= 26)) titles = [txs[0]];
  const body = b.objs.filter(o => (o.k === 'table' || o.k === 'rect' || o.k === 'line' || o.k === 'text') && titles.indexOf(o) < 0);
  if (!ph.length) return false;
  if (ph.length < 2 && !body.length) return false;
  let y0 = 0.02;
  titles.forEach(t => { t.x = 0.02; t.w = 0.96; if (t.y > phTop - 0.005) t.y = 0.02; t.h = Math.max(t.h || 0.06, 0.06); y0 = Math.max(y0, t.y + t.h + 0.015); });
  body.sort((m, n) => m.y - n.y);
  body.forEach(o => { if (o.k === 'table') o.h = Math.min(o.h || 0.15, 0.28); });
  const PWx = pgW(), PHx = pgH();
  const need = (o, w) => { const s = o.size || 22, cpl = Math.max(4, Math.floor(PWx * w / (s * 0.56))); const ln = String(o.text || '').split('\n').reduce((n, t) => n + Math.max(1, Math.ceil(t.length / cpl)), 0); return (ln * s * 1.45 + 24) / PHx; };
  const bodyW = 0.96;
  body.forEach(o => { if (o.k === 'text') { let g = 0; while (need(o, bodyW) > 0.22 && (o.size || 22) > 12 && g++ < 30) o.size = (o.size || 22) - 1; o.h = need(o, bodyW); o.align = 'right'; o.rtl = true; } });
  let bh = 0; body.forEach(o => { bh += (o.h || 0.1) + 0.012; });
  let yMax = 0.985 - bh;
  if (yMax - y0 < 0.15) yMax = Math.min(0.985, y0 + 0.15);
  cvGridRects(ph.map(o => o.img), y0, 0.012, yMax).forEach((r, i) => { Object.assign(ph[i], r, { fit: 'contain', r: 0 }); });
  let yb = yMax + 0.015;
  const bx = 0.02;
  body.forEach(o => { const tx = o.k === 'text'; o.x = tx ? bx : 0.02; o.w = tx ? bodyW : 0.96; o.y = yb; yb += (o.h || 0.1) + 0.012; });
  b.sem = null; b.semN = 0; b.autoPh = false;
  return true;
}
function cvMigrateOld() { let n = 0; (S.blocks || []).forEach(b => { if (!b || b.type !== 'canvas' || b.fx || !b.objs) return; const ph = b.objs.filter(o => o.k === 'photo' && o.img); if (!ph.length) return; const top = Math.min.apply(null, ph.map(o => o.y)); const above = b.objs.filter(o => (o.k === 'table' || o.k === 'text') && o.y > 0.05 && o.y + o.h <= top + 0.02); if (!above.length) return; b.fx = 1; try { if (fixImportedCanvas(b)) n++; } catch (e) { } }); if (n) { save(); renderAll(); toast('تم ترتيب ' + n + ' صفحة تلقائياً (الصور متساوية والنصوص والجداول تحتها)'); } }
function cvSizePct(bid, id, p) { const o = cvObj(bid, id); if (!o) return; const r = o.h / o.w, cx = o.x + o.w / 2, cy = o.y + o.h / 2; o.w = Math.max(0.03, (+p || 5) / 100); o.h = Math.max(0.02, o.w * r); o.x = cx - o.w / 2; o.y = cy - o.h / 2; const b = cvBlk(bid); if (b && o.k === 'photo') b.autoPh = false; save(); renderPreview(); }
function cvAlign(bid, id, w) { const o = cvObj(bid, id); if (!o) return; if (w === 'l') o.x = 0.02; else if (w === 'r') o.x = 0.98 - o.w; else if (w === 'c') o.x = (1 - o.w) / 2; else if (w === 't') o.y = 0.02; else if (w === 'b') o.y = 0.98 - o.h; else if (w === 'm') o.y = (1 - o.h) / 2; const b = cvBlk(bid); if (b && o.k === 'photo') b.autoPh = false; save(); renderAll(); }
function cvMObjs() { if (!CVMULTI) return []; return CVMULTI.ids.map(i => cvObj(CVMULTI.b, i)).filter(Boolean); }
function cvMDone() { const b = cvBlk(CVMULTI && CVMULTI.b); if (b) b.autoPh = false; save(); renderAll(); }
function cvMAlign(w) { const L = cvMObjs(); if (L.length < 2) return; const x1 = Math.min.apply(null, L.map(o => o.x)), x2 = Math.max.apply(null, L.map(o => o.x + o.w)), y1 = Math.min.apply(null, L.map(o => o.y)), y2 = Math.max.apply(null, L.map(o => o.y + o.h)); L.forEach(o => { if (w === 'l') o.x = x1; else if (w === 'r') o.x = x2 - o.w; else if (w === 'c') o.x = (x1 + x2) / 2 - o.w / 2; else if (w === 't') o.y = y1; else if (w === 'b') o.y = y2 - o.h; else if (w === 'm') o.y = (y1 + y2) / 2 - o.h / 2; }); cvMDone(); }
function cvMDist(ax) { const L = cvMObjs(); if (L.length < 3) return toast('التوزيع يحتاج 3 عناصر أو أكثر'); const X = ax === 'h', p = X ? 'x' : 'y', s = X ? 'w' : 'h'; L.sort((m, n) => m[p] - n[p]); const lo = L[0][p], hi = Math.max.apply(null, L.map(o => o[p] + o[s])), tot = L.reduce((n, o) => n + o[s], 0), gap = (hi - lo - tot) / (L.length - 1); let c = lo; L.forEach(o => { o[p] = c; c += o[s] + gap; }); cvMDone(); }
function cvMSame(w) { const L = cvMObjs(); if (L.length < 2) return; const f = L[0]; L.forEach(o => { if (o === f) return; if (w === 'w') { if (o.k === 'photo') o.h = o.h * f.w / o.w; o.w = f.w; } else { o.w = f.w; o.h = f.h; } }); cvMDone(); }
function cvMDel() { if (!CVMULTI) return; const b = cvBlk(CVMULTI.b); if (!b) return; const ids = CVMULTI.ids; b.objs = b.objs.filter(o => ids.indexOf(o.id) < 0); CVMULTI = null; CVSEL = null; cvAutoPhotos(b); save(); renderAll(); toast('تم حذف العناصر المحددة (Ctrl+Z للتراجع)'); }
function cvMAll() { const sk = SLIDE_KEYS[SEL] || ''; const b = sk.indexOf('b:') === 0 ? cvBlk(sk.slice(2)) : null; if (!b || b.type !== 'canvas' || !(b.objs || []).length) return false; CVMULTI = { b: b.id, ids: b.objs.map(o => o.id) }; CVSEL = { b: b.id, id: b.objs[b.objs.length - 1].id }; renderAll(); return true; }
function cvMNudge(dx, dy) { const L = cvMObjs(); L.forEach(o => { o.x += dx; o.y += dy; }); cvMDone(); }
function cvMDup() { const L = cvMObjs(), b = cvBlk(CVMULTI && CVMULTI.b); if (!b) return; const ids = []; L.forEach(o => { const c = JSON.parse(JSON.stringify(o)); c.id = cvId(); c.x += 0.03; c.y += 0.03; b.objs.push(c); ids.push(c.id); }); CVMULTI = { b: b.id, ids }; CVSEL = { b: b.id, id: ids[ids.length - 1] }; cvMDone(); }
function cvFixAll() { let n = 0; (S.blocks || []).forEach(b => { if (b && b.type === 'canvas') { try { if (fixImportedCanvas(b)) n++; } catch (e) { } } }); if (n) { save(); renderAll(); toast('تم التنسيق التلقائي لـ ' + n + ' صفحة'); } else toast('لا توجد صفحات صور ونصوص تحتاج تنسيقاً'); }
function cvAutoPhotos(b) {
  if (!b || b.type !== 'canvas' || b.autoPh === false || !(b.sem || b.autoPh)) return false;
  const ph = (b.objs || []).filter(o => o.k === 'photo' && o.img); if (!ph.length) return false;
  let y0 = 0; (b.objs || []).forEach(o => { if (o.k !== 'photo') y0 = Math.max(y0, o.y + o.h + 0.012); });
  if (y0 > 0.7) y0 = 0.7;
  cvGridRects(ph.map(o => o.img), y0, 0.012).forEach((r, i) => { Object.assign(ph[i], r, { fit: 'contain', r: 0 }); });
  return true;
}
function cvAutoBtn(bid) { const b = cvBlk(bid); if (!b) return; b.autoPh = true; cvAutoPhotos(b); save(); renderAll(); }
function layoutSem(sem, imgs, tplId) {
  applyTplCol(tplId); const L = tplLay(tplId), objs = [], PW = pgW(), PH = pgH(); let y = 0; const GAP = 0.012, paras = sem.paras || [], tabs = sem.tabs || [], title = sem.title || '';
  if (title) { const o = cvNew('text', 0); if (L.band) Object.assign(o, { x: 0, y: 0.005, w: 1, h: 0.075, size: fitSize(title, PW * 0.94, PH * 0.075, 44, 20), bold: true, align: 'center', text: title, fill: COL.sand, color: '#ffffff' }); else Object.assign(o, { x: 0.02, y: 0.005, w: 0.96, h: 0.07, size: fitSize(title, PW * 0.94, PH * 0.07, 44, 20), bold: true, align: 'center', text: title, color: COL.dark }); objs.push(o); y = 0.09; }
  const rest = 0.975 - y;
  if (paras.length) {
    const txt = paras.join('\n'); const share = (imgs.length || tabs.length) ? 0.45 : 0.85; const need = (() => { const s = 26; const cpl = Math.max(4, Math.floor(PW * 0.9 / (s * 0.56))); const ln = paras.reduce((n, t) => n + Math.max(1, Math.ceil(t.length / cpl)), 0); return (ln * s * 1.4 + 40) / PH; })();
    const dense = !imgs.length && !tabs.length && txt.length > 500; const h = dense ? Math.min(0.88 * rest, Math.max(0.06, need)) : Math.min(share * rest, Math.max(0.06, need)); const o = cvNew('text', 0);
    Object.assign(o, { x: 0.04, y, w: 0.92, h, size: fitSize(txt, PW * 0.9, PH * h - 20, L.tmax || 30, 12), text: txt, align: 'right', fill: L.tf === 'none' ? '' : (L.tf === 'light' ? COL.light : COL.grey) }); objs.push(o); y += h + GAP;
  }
  if (tabs.length) { const avail = Math.min(0.45, (0.975 - y) * (imgs.length ? 0.55 : 0.95)); const each = avail / tabs.length; for (const t of tabs) { const rows = t.rows; const h = Math.min(each, 0.012 + rows.length * 0.034); const o = cvNew('table', 0); Object.assign(o, { x: 0.03, y, w: 0.94, h, rows, size: 20 }); objs.push(o); y += h + GAP; } }
  if (imgs.length) {
    const rects = cvGridRects(imgs, y, GAP); imgs.forEach((im, k) => { const o = cvNew('photo', 0); Object.assign(o, rects[k], { img: im, fit: 'contain', r: 0 }); objs.push(o); });
  }
  applyTplCol(); return objs;
}
function relayoutBlock(b) { if (!b || !b.sem || !b.objs || b.objs.length !== b.semN) return false; const imgs = b.objs.filter(o => o.k === 'photo').map(o => o.img); b.objs = layoutSem(b.sem, imgs, b.tplId || ''); b.semN = b.objs.length; return true; }
function relayoutAll() { let n = 0; (S.blocks || []).forEach(b => { if (relayoutBlock(b)) n++; }); return n; }
const GENERIC = true;
async function importOffice(file, only) {
  if (!file) return say('لم يتم اختيار ملف', 'err');
  if (!only) { const oo = await impOptsDlg(); if (!oo) return; window.__impOpts = oo; if (oo.replace) { try { await saveReport(); } catch (e) { } const keep = S.settings; S = blank(); try { S.settings = Object.assign(S.settings, { logos: keep.logos, wm: keep.wm, bar: keep.bar, tile: keep.tile, tplId: keep.tplId, margin: keep.margin, orient: keep.orient }); } catch (e) { } } }
  const snap = only ? JSON.stringify({ mp: S.manpower, qty: S.qty || [], works: S.works, sup: S.supplies, pages: S.pages || [], set: S.settings }) : null; say('جاري تحميل مكتبة القراءة ...'); if (!(await ensureLib('JSZip'))) return say('تعذر تحميل مكتبة قراءة الملفات. تأكد من الاتصال بالإنترنت (أو أن المواقع cdn.jsdelivr.net و unpkg.com غير محجوبة) ثم أعد المحاولة.', 'err');
  const isP = /\.pptx$/i.test(file.name), isD = /\.docx$/i.test(file.name); if (!isP && !isD) return say('الملف "' + file.name + '" ليس .pptx أو .docx. الصيغ القديمة .ppt و .doc غير مدعومة (احفظه من PowerPoint أو Word بصيغة pptx أو docx).', 'err');
  say('جاري قراءة الملف ' + file.name + ' ...');
  let z, pages; try { z = await JSZip.loadAsync(await file.arrayBuffer()); pages = isP ? await pptxPages(z) : await docxPages(z); if (isP && !only) { const px = await z.file('ppt/presentation.xml').async('string'), m = /<p:sldSz[^>]*cx="(\d+)"[^>]*cy="(\d+)"/.exec(px); if (m) { const so = (+m[1] > +m[2]) ? 'l' : 'p', cur = S.settings.orient === 'l' ? 'l' : 'p'; if (so !== cur) { if ((S.blocks || []).length + (S.pages || []).length < 1 || (window.__impOpts || {}).replace) S.settings.orient = so; else if (await askConfirm('الملف المستورد ' + (so === 'l' ? 'عرضي (Landscape)' : 'طولي (Portrait)') + ' والتقرير الحالي ' + (cur === 'l' ? 'عرضي' : 'طولي') + '. هل أجعل اتجاه التقرير كله مثل الملف المستورد؟', 'نعم، حوّل')) S.settings.orient = so; } } } } catch (e) { console.warn(e); return say('تعذر قراءة الملف (قد يكون تالفاً أو ليس بصيغة pptx/docx حديثة): ' + (e && e.message || e), 'err'); }
  const rep = { cover: false, works: 0, supplies: 0, pages: 0, tables: [], skipped: [], photos: 0, log: [], file: file.name || '' };
  const LG = s => rep.log.push(s);
  let curSlide = 0; const works = [], supplies = [], extra = [], st = S.settings; const mp = S.manpower; const SHT = {};
  // watermark: a full-width picture repeated on several slides
  let wmPath = ''; if (isP) { const cnt = {}; pages.forEach(p => new Set(p.pics.filter(q => q.g && q.g.w >= 0.97 && q.g.y > 0.05).map(q => q.path)).forEach(k => { cnt[k] = (cnt[k] || 0) + 1; })); const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; if (best && best[1] >= 2) wmPath = best[0]; }
  const sigOf = {}, sigCnt = {}; for (const p of pages) for (const q of p.pics) { if (!sigOf[q.path]) { const f = z.file(q.path); if (f) { const u = await f.async('uint8array'); let h = u.length; for (let k = 0; k < u.length; k += 997) h = (h * 31 + u[k]) | 0; sigOf[q.path] = h; } } }
  pages.forEach(p => new Set(p.pics.map(q => sigOf[q.path])).forEach(k => { sigCnt[k] = (sigCnt[k] || 0) + 1; })); const rep3 = q => sigCnt[sigOf[q.path]] >= 3 && pages.length >= 4;
  if (!wmPath) { const c = pages.flatMap(p => p.pics).filter(q => rep3(q) && q.g && q.g.w > 0.4 && q.g.h > 0.15).sort((a, b) => b.g.w * b.g.h - a.g.w * a.g.h)[0]; if (c) wmPath = c.path; }
  const isWm = q => q.path === wmPath || (wmPath && sigOf[q.path] === sigOf[wmPath]);
  // small pictures repeated in the top strip of many slides are the source deck's header logos
  const logoCnt = {}, logoX = {}; if (isP) pages.forEach((p, pi) => { if (pi === 0) return; new Set(p.pics.filter(q => q.g && q.g.y < 0.12 && q.g.h < 0.18 && q.g.w <= 0.6 && !isWm(q)).map(q => q.path)).forEach(k => { logoCnt[k] = (logoCnt[k] || 0) + 1; }); p.pics.forEach(q => { if (q.g && q.g.y < 0.12 && q.g.h < 0.18 && q.g.w <= 0.6 && !isWm(q) && !(q.path in logoX)) logoX[q.path] = q.g.x; }); });
  const minLogoN = pages.length >= 8 ? Math.max(2, Math.floor((pages.length - 1) * 0.5)) : 2;
  const stripLogoPaths = Object.keys(logoCnt).filter(k => logoCnt[k] >= minLogoN).sort((a, b) => (logoX[b] || 0) - (logoX[a] || 0)).slice(0, 4);
  const isLogoPic = q => stripLogoPaths.indexOf(q.path) >= 0;
  const photoPics = p => { let a = p.pics.filter(q => !isWm(q) && !rep3(q) && !isLogoPic(q)); if (isP) a = a.filter(q => !q.g || (q.g.w < 0.97 && !(q.g.y < 0.1 && q.g.h < 0.15) && !(q.g.w > 0.8 && q.g.h < 0.1) && q.g.w * q.g.h > 0.01)); if (isP) { a.sort((m, n) => !m.g || !n.g ? 0 : (Math.abs(m.g.y - n.g.y) > 0.06 ? m.g.y - n.g.y : (n.g.x - m.g.x))); } return a; };
  const readPics = async arr => { const out = []; for (const q of arr) { const im = await impBlobImg(z, q.path); if (im) out.push(im); } rep.photos += out.length; return out; };
  const fbBlocks = []; rep.perSlide = [];
  const fallbackPage = async (p, i, why) => {
    let objs = []; const PW = pgW(), PH = pgH(), px = v => v / PH; const lines = (p.shapes || []).filter(s => s.ps && s.ps.length);
    lines.sort((m, k) => ((m.g ? m.g.y : 0.5) - (k.g ? k.g.y : 0.5)) || ((k.g ? k.g.x : 0) - (m.g ? m.g.x : 0)));
    const seen = new Set(), paras = []; lines.forEach(s => s.ps.forEach(t => { t = String(t || '').trim(); if (t && !seen.has(t)) { seen.add(t); paras.push(t); } }));
    const pics = (p.pics || []).filter(q => !isWm(q) && !rep3(q) && !isLogoPic(q) && !(q.g && q.g.y < 0.1 && q.g.h < 0.15 && q.g.w > 0.5)); let got = 0, lost = 0;
    const imgs = []; for (const q of pics) { const im = await impBlobImg(z, q.path); if (im) { imgs.push(im); got++; } else lost++; }
    const tabs = (p.tables || []).filter(t => t.rows && t.rows.length);
    const title = paras.length ? paras.shift() : ''; const sem = { title, paras: paras.slice(), tabs: tabs.map(t => ({ rows: t.rows })) }; objs = layoutSem(sem, imgs, '');
    if (title && !paras.length && !tabs.length && !imgs.length) { fbBlocks.push({ _i: i, id: 'b' + Date.now().toString(36) + i + 'd', type: 'divider', title: uniqueName(title.slice(0, 40)), text: '', cols: [], rows: [], photos: [], scale: 100 }); rep.pages++; rep.perSlide.push('صفحة ' + (i + 1) + ': صفحة عنوان فاصلة'); return true; }
    if (!objs.length) { rep.perSlide.push('صفحة ' + (i + 1) + ': فارغة في الملف الأصلي (لا نص ولا صور مدعومة)'); return false; }
    const id = 'b' + Date.now().toString(36) + i; const first = title || (lines[0] && lines[0].ps[0]) || '';
    fbBlocks.push({ _i: i, id, type: 'canvas', title: uniqueName((first || 'صفحة ' + (i + 1)).slice(0, 40)), text: '', cols: [], rows: [], photos: [], scale: 100, chart: { kind: 'line', cum: false }, objs, sem, semN: objs.length, imp: 1 });
    rep.pages++; rep.photos += got;
    rep.perSlide.push('صفحة ' + (i + 1) + ': تم استيرادها كصفحة حرة منسقة (عنوان ثم نص ثم جدول ثم صور بدون تداخل) (' + lines.length + ' نص، ' + (p.tables || []).length + ' جدول، ' + got + ' صورة' + (lost ? '، ' + lost + ' صورة بصيغة غير مدعومة (EMF/WMF) لم تظهر' : '') + ')' + (why ? ' - ' + why : ''));
    return true;
  };
  extra.push = function (...xs) { xs.forEach(o => { if (o && o._i == null) o._i = curSlide; }); return Array.prototype.push.apply(this, xs); };
  for (let i = 0; i < pages.length; i++) {
    curSlide = i;
    const p = pages[i]; say('جاري الاستيراد: الصفحة ' + (i + 1) + ' من ' + pages.length + ' ...'); await new Promise(r => setTimeout(r, 0));
    if (p.bad) { if (!(await fallbackPage(p, i, 'الصفحة تالفة جزئياً'))) rep.skipped.push('صفحة ' + (i + 1) + ': ملف الصفحة تالف أو غير مفهوم'); continue; }
    try {
    // v45: text and tables hidden inside EMF/WMF pictures (e.g. Excel ranges pasted as metafiles)
    const metaGrids = [];
    if (p.pics.some(q => isMetaPath(q.path))) {
      for (const q of p.pics) {
        if (!isMetaPath(q.path)) continue;
        const m = await metaTexts(z, q.path); if (!m) { LG('صفحة ' + (i + 1) + ': تعذر فك صورة ميتا-ملف (' + q.path.split('/').pop() + ')'); continue; }
        const gr = metaToGrid(m); if (gr && gr.length >= 3) metaGrids.push(gr);
        const lines = gr ? gr.map(r => r.filter(Boolean).join(' ')).filter(Boolean) : metaLines(m);
        if (!GENERIC) lines.forEach(l => p.shapes.push({ g: null, ps: [l] }));
        LG('صفحة ' + (i + 1) + ': فُكّت صورة ' + (q.path.split('.').pop() || '').toUpperCase() + ' واستُخرج منها ' + m.texts.length + ' نصاً');
      }
    }
    const all = p.shapes.flatMap(s => s.ps).concat(p.texts), allN = all.map(impNorm).join(' | ');
    const info = impInfo(p.tables);
    // skip the source file's own index/TOC pages: the site builds its TOC automatically
    const headTxt = all.slice(0, 3).map(impNorm).join(' ');
    if (/فهرس|المحتويات/.test(headTxt)) { if (await fallbackPage(p, i, 'فهرس من الملف الأصلي')) { LG('صفحة ' + (i + 1) + ': فهرس المصدر كصفحة حرة'); } else rep.skipped.push('صفحة ' + (i + 1) + ': صفحة فهرس فارغة'); continue; }
    // picture-only page right after the cover: usually the source deck's decorative index/divider
    if (isP && i === 1 && !all.join('').trim() && !p.tables.length) { if (await fallbackPage(p, i, 'صفحة صور بعد الغلاف')) { LG('صفحة ' + (i + 1) + ': صفحة صور كصفحة حرة'); } else rep.skipped.push('صفحة ' + (i + 1) + ': صفحة بلا محتوى مدعوم'); continue; }
    if (!GENERIC && metaGrids.length) {
      let got = 0;
      metaGrids.forEach(gr => { const ps = parseSheet(gr); if (ps && ps.staff.length + ps.labor.length + ps.equip.length > 0) { SHT.staff = (SHT.staff || []).concat(ps.staff); SHT.labor = (SHT.labor || []).concat(ps.labor); SHT.equip = (SHT.equip || []).concat(ps.equip); got += ps.staff.length + ps.labor.length + ps.equip.length; if (ps.project && !st.project) st.project = ps.project; } });
      if (got) { rep.tables.push('شيت العمالة والمعدات من صورة داخل الملف (ص' + (i + 1) + ': ' + got + ' صف)'); rep.check = true; LG('صفحة ' + (i + 1) + ': استُرجع شيت العمالة/المعدات من صورة ميتا-ملف (' + got + ' صفاً)'); continue; }
    }
    if (i === 0 && !info && !p.tables.length && !/التوريدات/.test(allN)) { // cover
      const lines = isP ? p.shapes.slice().sort((a, b) => (a.g ? a.g.y : 0) - (b.g ? b.g.y : 0)).flatMap(s => s.ps) : p.texts; let di = lines.findIndex(l => impDate(l)); const date = di >= 0 ? impDate(lines[di]) : '';
      const head = lines.filter((l, k) => k !== di); if (head[0]) { const m = head[0].match(/^(\s*التقرير\s+اليومي)\s+(\S.*)$/); if (m && head.length === 1) { st.title = m[1].trim(); st.project = m[2].trim(); } else st.title = head[0]; } if (head.length > 1) { st.project = head.slice(1).join(' ').replace(/^\s*التقرير\s+اليومي\s*/, '').trim(); } if (date) st.date = date;
      const hero = photoPics(p).sort((a, b) => (b.g ? b.g.w * b.g.h : 0) - (a.g ? a.g.w * a.g.h : 0))[0] || (!isP && p.pics[0]);
      if (hero) { const im = await impBlobImg(z, hero.path); if (im) { st.hero = im; rep.photos++; } }
      if (isP) { const lg = p.pics.filter(q => q.g && q.g.y < 0.1 && q.g.h < 0.15 && q.g.w > 0.5 && !isWm(q)).slice(0, 1); const ims = []; for (const q of lg) { const im = await impBlobImg(z, q.path); if (im) ims.push(im); } if (ims.length && !st.logos.some(Boolean)) { st.logos = ims; const h = hdrS(); h.bar.on = false; h.tile.on = false; } else if (!lg.length && !st.logos.some(Boolean)) { const sm = p.pics.filter(q => q.g && q.g.y < 0.1 && q.g.h < 0.15 && q.g.w <= 0.5 && !isWm(q)).sort((m, n) => n.g.x - m.g.x).slice(0, 4), ims2 = []; for (const q of sm) { const im = await impBlobImg(z, q.path); if (im) ims2.push(im); } if (ims2.length) st.logos = ims2; } }
      else if (p.hdrLogos && p.hdrLogos.length) { const ims = []; for (const q of p.hdrLogos) { const im = await impBlobImg(z, q); if (im) ims.push(im); } if (ims.length && !st.logos.some(Boolean)) st.logos = ims; }
      rep.cover = true; LG('صفحة ' + (i + 1) + ': غلاف (عنوان/مشروع/تاريخ/شعارات)'); continue;
    }
    if (GENERIC) { if (isP && i === pages.length - 1 && /نهايه التقرير|شكرا لكم/.test(allN)) { LG('صفحة ' + (i + 1) + ': صفحة الخاتمة الأصلية (الموقع يضيف خاتمة)'); continue; } if (!(await fallbackPage(p, i, ''))) rep.skipped.push('صفحة ' + (i + 1) + ': لا محتوى مدعوم'); continue; }
    if (info) { // executed work
      const cat = isP ? ((p.shapes.filter(s => s.g && s.g.y > 0.08 && s.g.y < 0.22).sort((a, b) => a.g.y - b.g.y)[0] || { ps: [] }).ps.join(' ')) : (p.texts[0] || '');
      const ph = await readPics(photoPics(p)); works.push({ cat: cat || (CATS && CATS[0]) || '', work: info.work, zone: info.zone, building: info.building, floor: info.floor, location: info.location, photos: ph, scale: 100 }); rep.works++; LG('صفحة ' + (i + 1) + ': عمل منفذ (' + (info.work || '').slice(0, 40) + ') + ' + ph.length + ' صورة'); continue;
    }
    if (/التوريدات/.test(allN) && photoPics(p).length + 0 >= 0 && /التوريدات الخاصه/.test(allN)) {
      let supplier = '', material = ''; const flat = isP ? p.shapes : p.texts.map(t => ({ ps: [t] }));
      flat.forEach(s => { const j = s.ps.join(' '); if (/التوريدات الخاصه/.test(impNorm(j))) return; if (/^المورد/.test(impNorm(j))) { const rest = j.replace(/^\s*المورد\s*[:：]?\s*/, '').trim(); supplier = rest || supplier; } else if (!material && j) material = j; });
      const ph = await readPics(photoPics(p)); supplies.push({ material, supplier, photos: ph, scale: 100 }); rep.supplies++; LG('صفحة ' + (i + 1) + ': توريد (' + (material || '').slice(0, 40) + ') + ' + ph.length + ' صورة'); continue;
    }
    if (isP && !p.tables.length) { const stb = shapeTable(p); if (stb) { SHT[stb.kind] = (SHT[stb.kind] || []).concat(stb.rows); rep.tables.push({ labor: 'العمالة', staff: 'الكادر الإداري والهندسي', equip: 'المعدات' }[stb.kind] + ' (ص' + (i + 1) + ': ' + stb.rows.length + ' صف)'); rep.check = true; LG('صفحة ' + (i + 1) + ': جدول مرسوم كأشكال (' + stb.kind + ') ' + stb.rows.length + ' صفاً'); continue; } }
    if (p.tables.length) { // data tables made by this app
      const t = p.tables[0], title = impNorm(isP ? ((p.shapes.sort((a, b) => (a.g ? a.g.y : 0) - (b.g ? b.g.y : 0))[0] || { ps: [''] }).ps[0]) : p.texts[0]), hdr = (t.rows[0] || []).map(impNorm).join('|');
      if (/الكادر الفني/.test(title) || /المسمي الوظيفي/.test(hdr)) { mp.rows = impBody(t).map(r => ({ role: r[1] || '', company: r[2] || '', count: impNum(r[3]) })); rep.tables.push('الكادر الفني'); continue; }
      if (/الكميات/.test(title) || /كميه اليوم/.test(hdr)) { S.qty = impBody(t).map(r => ({ item: r[1] || '', unit: r[2] || '', qty: impNum(r[3]), total: impNum(r[4]) })); rep.tables.push('الكميات'); continue; }
      if (/اليد العامله|العماله/.test(title) || /المقاول/.test(hdr)) { mp.labor = impBody(t).map(r => ({ item: r[1] || '', contractor: r[2] || '', count: impNum(r[3]), place: r[4] || '' })); mp.grid = null; rep.tables.push('العمالة'); continue; }
      if (/الكادر الاداري/.test(title) || /التخصص/.test(hdr)) { mp.staff = impBody(t).map(r => ({ role: r[1] || '', count: impNum(r[2]) })); mp.grid = null; rep.tables.push('الكادر الإداري والهندسي'); continue; }
      if (/المعدات/.test(title) || /المعده/.test(hdr)) { mp.equip = impBody(t).map(r => ({ name: r[1] || '', count: impNum(r[2]) })); mp.grid = null; rep.tables.push('المعدات'); continue; }
    }
    if (isP && i === pages.length - 1 && /نهايه التقرير|شكرا لكم/.test(allN)) { const ls = p.shapes.slice().sort((x, y) => (x.g ? x.g.y : 0) - (y.g ? y.g.y : 0)).flatMap(q => q.ps); const e = ls.find(l => /نهاي/.test(impNorm(l))), th = ls.find(l => /شكر/.test(impNorm(l))); if (e && e.trim() !== 'نهاية التقرير اليومي') { st.titles = st.titles || {}; st.titles.end = e.trim(); } if (th && th.trim() !== 'شكراً لكم') st.thanks = th.trim(); rep.closing = true; continue; }
    if (/نهايه التقرير|شكرا لكم/.test(allN) || /الاعمال المنفذه بالمشروع/.test(allN) && !photoPics(p).length) continue;
const loosePics = p => p.pics.filter(q => !isWm(q) && !isLogoPic(q) && (!q.g || (q.g.w * q.g.h > 0.04 && q.g.w < 0.97)));
    const asPhotoPage = async (note, strict) => { const lp = strict ? photoPics(p).filter(q => q.g && q.g.w * q.g.h > 0.15) : loosePics(p); const ph = lp.length ? await readPics(lp) : []; if (!ph.length) return false; const lines = isP ? p.shapes.slice().sort((a, b) => (a.g ? a.g.y : 0) - (b.g ? b.g.y : 0)).flatMap(s => s.ps) : p.texts; extra.push({ title: (lines[0] || '').trim(), text: lines.slice(1).join('\n'), photos: ph, scale: 100 }); rep.pages++; if (note) rep.skipped.push('صفحة ' + (i + 1) + ': ' + note); return true; };
    if (/اليد العامله/.test(allN)) { if (p.emb && p.emb.length) continue; if (await asPhotoPage('جدول العمالة موجود في الملف كرابط لملف Excel خارجي أو كصورة، فتم استيراده كصفحة صورة. للحصول على جدول قابل للتعديل ارفع ملف Excel نفسه من زر استيراد الكميات والعمالة', true)) continue; rep.skipped.push('صفحة ' + (i + 1) + ': جدول العمالة رابط لملف Excel خارجي ولا توجد بياناته داخل الملف. ارفع ملف Excel نفسه (استيراد Excel) أو أدخله يدوياً'); continue; }
    const ph = await readPics(photoPics(p)); if (ph.length) { const lines = isP ? p.shapes.slice().sort((a, b) => (a.g ? a.g.y : 0) - (b.g ? b.g.y : 0)).flatMap(s => s.ps) : p.texts; extra.push({ title: lines[0] || '', text: lines.slice(1).join('\n'), photos: ph, scale: 100 }); rep.pages++; LG('صفحة ' + (i + 1) + ': صفحة إضافية (' + ((lines[0] || '').trim() || 'بدون عنوان').slice(0, 40) + ') + ' + ph.length + ' صورة'); }
    else if (await asPhotoPage('')) { } else if (await fallbackPage(p, i, '')) { } else if (all.length || p.pics.length || p.tables.length) rep.skipped.push('صفحة ' + (i + 1) + ': ' + (p.pics.length ? 'الصور داخل الصفحة صور ديكور أو بصيغة غير مدعومة (مثل EMF/WMF)، ولم يظهر نص قابل للقراءة' : 'لا صور ولا بيانات مفهومة') );
    } catch (e) { console.warn(e); { let okf = false; try { okf = await fallbackPage(p, i, 'بعد خطأ في القراءة'); } catch (e2) { } if (!okf) rep.skipped.push('صفحة ' + (i + 1) + ': تعذرت قراءتها (' + (e && e.message || e) + ')'); } }
  }
  if (stripLogoPaths.length && !(st.logos || []).some(Boolean)) { const ims = []; for (const lp of stripLogoPaths) { const im = await impBlobImg(z, lp); if (im) ims.push(im); } if (ims.length) { st.logos = ims; if (rep.cover && !st.logoMode) st.logoMode = 'rest'; LG('شعارات أعلى الصفحات (' + ims.length + ') استُوردت كشعارات التقرير: تظهر أعلى كل صفحة كما في الملف الأصلي'); } }
  if (wmPath) { const im = await impBlobImg(z, wmPath); if (im) { const w = wmS(); w.img = im; w.on = true; } }
  if (SHT.labor || SHT.staff || SHT.equip) { if (SHT.labor) mp.labor = SHT.labor; if (SHT.staff) mp.staff = SHT.staff; if (SHT.equip) mp.equip = SHT.equip; mp.grid = null; }
  // v55: imports ADD to the report; they never replace or merge into existing pages
  fbBlocks.forEach(b => { try { fixImportedCanvas(b); } catch (e) { } }); if (works.length) S.works = (S.works || []).concat(works); if (supplies.length) S.supplies = (S.supplies || []).concat(supplies); if (fbBlocks.length && !only) { /* keep original slide order: every imported slide becomes its own page block, sorted by slide number */ S.blocks = S.blocks || []; const seq = extra.map((pg, k) => Object.assign({ id: 'b' + Date.now().toString(36) + 'p' + k + Math.floor(Math.random() * 1e4).toString(36), type: 'photos', text: '', cols: [], rows: [], photos: [], scale: 100 }, pg)).concat(fbBlocks); seq.sort((m, k) => (m._i || 0) - (k._i || 0)); seq.forEach(b => { delete b._i; S.blocks.push(b); }); try { organizePages(seq, true); } catch (e) { } } else { try { organizePages(extra, true); } catch (e) { } if (extra.length) S.pages = (S.pages || []).concat(extra); if (fbBlocks.length) { S.blocks = S.blocks || []; fbBlocks.forEach(b => S.blocks.push(b)); } }
  save(); hCapture(); renderAll(); window.__impRep = rep;
  if (only) {
    const got = { staff: S.manpower.staff, labor: S.manpower.labor, equip: S.manpower.equip, grid: S.manpower.grid, qty: S.qty, works: S.works, sup: S.supplies, pages: S.pages };
    const bk = JSON.parse(snap); S.manpower = bk.mp; S.qty = bk.qty; S.works = bk.works; S.supplies = bk.sup; S.pages = bk.pages; S.settings = bk.set;
    const names = { mp: 'بيان العمالة والمعدات', qty: 'الكميات المنفذة', sup: 'التوريدات', works: 'الأعمال المنفذة', pages: 'الصفحات الإضافية' };
    let n = 0;
    if (only === 'mp') { ['staff', 'labor', 'equip'].forEach(k => { if ((got[k] || []).length) S.manpower[k] = got[k]; }); if (got.grid) S.manpower.grid = got.grid; n = (S.manpower.staff || []).length + (S.manpower.labor || []).length + (S.manpower.equip || []).length; if (n) S.settings.onePage = true; }
    else if (only === 'qty' && (got.qty || []).length) { S.qty = got.qty; n = S.qty.length; }
    else if (only === 'sup' && got.sup.length) { S.supplies = got.sup; n = got.sup.length; }
    else if (only === 'works' && got.works.length) { S.works = got.works; n = got.works.length; }
    else if (only === 'pages' && got.pages.length) { S.pages = got.pages; n = got.pages.length; }
    save(); hCapture(); renderAll();
    if (!n) return say('لم أجد في الملف بيانات خاصة بصفحة "' + (names[only] || only) + '". جرّب الاستيراد الكامل من الشريط العلوي أو سجّل التفاصيل من هنا:', 'err', ['تنزيل سجل الاستيراد (.txt)', downloadImportLog]);
    return say('✔ تم الاستيراد إلى صفحة "' + names[only] + '" فقط (' + n + ' عنصر). باقي التقرير لم يتغير. يمكنك التراجع بزر "للخلف".', 'ok', ['تنزيل سجل الاستيراد (.txt)', downloadImportLog]);
  }
  const embFiles = only ? [] : []; for (const p of pages) for (const ep of (p.emb || [])) { const f = z.file(ep); if (f && !embFiles.some(x => x.p === ep)) embFiles.push({ p: ep, f }); }
  for (const ef of embFiles.slice(0, 3)) { try { const bl = await ef.f.async('blob'); const cnt = () => ['staff', 'labor', 'equip'].reduce((a, k) => a + ((S.manpower[k] || []).length), 0), n0 = cnt(), fl = new File([bl], 'embedded.xlsx'); await importFile('sheet', fl); if (cnt() === n0 || (S.manpower.staff || []).length + (S.manpower.equip || []).length === 0 && cnt() === n0) await openMapper(fl, 'labor'); rep.tables.push('Excel مدمج داخل الملف (' + ef.p.split('/').pop() + ')'); } catch (e) { console.warn(e); } }
  const msg = 'تم الاستيراد: ' + rep.works + ' عمل، ' + rep.supplies + ' توريد، ' + rep.pages + ' صفحة إضافية، ' + rep.photos + ' صورة' + (rep.tables.length ? '، جداول: ' + rep.tables.join('، ') : '') + (rep.skipped.length ? ' | لم يُستورد: ' + rep.skipped.length + ' (راجع التقرير)' : '');
  { const n = rep.pages + rep.tables.length; say(n ? '✔ تم استيراد ' + n + ' صفحة و ' + rep.photos + ' صورة' + (rep.skipped.length ? '\n⚠ لم يُستورد ' + rep.skipped.length + ' (التفاصيل في السجل)' : '') : '⚠ لم أجد محتوى قابلاً للاستيراد في هذا الملف', n ? 'ok' : 'err', ['تنزيل سجل الاستيراد (.txt)', downloadImportLog]); }
}

function downloadMapLog() {
  const r = window.__mapRep; if (!r) return toast('لا يوجد سجل استيراد بعد');
  const L = ['سجل استيراد Excel / CSV - تطبيق التقرير اليومي', 'الملف: ' + (r.file || '') + '    التاريخ: ' + new Date().toLocaleString('ar-EG'), '========================================', 'الوجهة: ' + r.target, 'الصفحة (Sheet): ' + r.sheet + '    صف العناوين: ' + (r.hdr < 0 ? 'لا يوجد' : r.hdr + 1), '----------------------------------------', 'ربط الأعمدة:', r.map, '----------------------------------------', 'النتيجة: استُورد ' + r.applied + ' صفاً' + (r.existing ? ' (أضيفت إلى ' + r.existing + ' صف موجود)' : '') + (r.dups ? '، وجُهل ' + r.dups + ' صف مكرر' : '') + (r.skipped ? '، وجُهل ' + r.skipped + ' صف عنوان بلا عدد' : '')];
  const blob = new Blob(['\ufeff' + L.join('\r\n')], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'سجل-الاستيراد-' + (S.settings.date || '') + '.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function downloadImportLog() {
  const rep = window.__impRep; if (!rep) return toast('لا يوجد سجل استيراد بعد');
  { const oo = window.__impOpts; if (oo && !only) { st.noCover = !oo.cover; st.noEnd = !oo.end; st.toc = Object.assign(tocS(), { on: oo.toc }); } window.__impOpts = null; }
  const L = [];
  L.push('سجل الاستيراد - تطبيق التقرير اليومي');
  L.push('الملف: ' + (rep.file || '') + '    التاريخ: ' + new Date().toLocaleString('ar-EG'));
  L.push('========================================');
  L.push('الملخص: ' + rep.pages + ' صفحة إضافية، ' + rep.photos + ' صورة');
  if (rep.cover) L.push('الغلاف: تم (عنوان/مشروع/تاريخ/شعارات)');
  (rep.perSlide || []).forEach(x => L.push(x));
  if (rep.tables.length) { L.push('----------------------------------------'); L.push('الجداول المستوردة:'); rep.tables.forEach(t => L.push('  - ' + t)); }
  if (rep.log.length) { L.push('----------------------------------------'); L.push('تفاصيل الصفحات:'); rep.log.forEach(t => L.push('  ' + t)); }
  if (rep.skipped.length) { L.push('----------------------------------------'); L.push('صفحات لم تُستورد (' + rep.skipped.length + '):'); rep.skipped.forEach(t => L.push('  ! ' + t)); }
  if (rep.check) { L.push('----------------------------------------'); L.push('تنبيه: استُرجعت العمالة/الكادر/المعدات تلقائياً من أشكال أو صور داخل الملف. راجع الأسماء والأعداد في القوائم قبل الاعتماد.'); }
  L.push('----------------------------------------');
  L.push('ملاحظة: ما لم يُستورد يبقى في ملفك الأصلي ولم يتغير. يمكنك التراجع عن الاستيراد كله بزر "للخلف" في شريط الأدوات.');
  const blob = new Blob(['\ufeff' + L.join('\r\n')], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'سجل-الاستيراد-' + (S.settings.date || '') + '.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- free canvas page (v35) ---------- */
let CVSEL = null; let CVMULTI = null;
const CVA = () => { const top = isLand() ? 112 : 150; return { x: 20, y: top, w: pgW() - 40, h: pgH() - top - 70 }; };
const cvId = () => 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const cvBlk = bid => (S.blocks || []).find(b => b.id === bid);
const cvObj = (bid, id) => { const b = cvBlk(bid); return b && (b.objs || []).find(o => o.id === id); };
function cvEls(b) {
  const A = CVA(), els = [];
  (b.objs || []).forEach(o => {
    const x = A.x + o.x * A.w, y = A.y + o.y * A.h, w = Math.max(10, o.w * A.w), h = Math.max(10, o.h * A.h), tag = e => { e.oid = o.id; return e; };
    if (o.k === 'text') { if (o.fill) els.push(tag(R(x, y, w, h, { fill: o.fill, r: o.r || 0 }))); els.push(tag(T(x, y, w, h, o.text || '', { size: o.size || 32, bold: !!o.bold, color: o.color || '#222', align: o.align || 'right', valign: 'middle' }))); }
    else if (o.k === 'rect' || o.k === 'oval') els.push(tag(R(x, y, w, h, { fill: o.fill || COL.sand, line: o.line || '', r: o.k === 'oval' ? Math.min(w, h) / 2 : (o.r || 0) })));
    else if (o.k === 'photo') { if (o.img) els.push(tag(I(x, y, w, h, o.img, { fit: o.fit || 'cover', r: o.r || 0 }))); }
    else if (o.k === 'table') { const rows = o.rows && o.rows.length ? o.rows : [['']], nr = rows.length, nc = Math.max(...rows.map(r => r.length)), cw = w / nc, ch = h / nr; rows.forEach((r, i) => { for (let j = 0; j < nc; j++) { const cx = x + (nc - 1 - j) * cw; els.push(tag(R(cx, y + i * ch, cw, ch, { fill: i === 0 ? COL.dark : (i % 2 ? COL.grey : '#fff'), line: COL.line }))); { const cv = r[j] == null ? '' : String(r[j]), pm = i > 0 && /^\s*(\d{1,3}(?:[.,]\d+)?)\s*%\s*$/.exec(cv); if (pm) { const pp = Math.min(100, parseFloat(pm[1].replace(',', '.'))) / 100; if (pp > 0) els.push(tag(R(cx + cw - 4 - (cw - 8) * pp, y + (i + 1) * ch - 12, (cw - 8) * pp, 8, { fill: COL.sand }))); } els.push(tag(T(cx, y + i * ch, cw, ch, cv, { size: o.size || 24, bold: i === 0, color: i === 0 ? '#fff' : '#222', align: 'center', valign: 'middle' }))); } } }); }
  });
  return els;
}
function cvSlide(b) { const s = { els: cvEls(b).map(e => (e.fin = true, e)), cv: b.id }; headerEls(s); return s; }
function cvLoadImg(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
async function cvPng(b) {
  const A = CVA(), c = document.createElement('canvas'); c.width = Math.round(A.w); c.height = Math.round(A.h); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const F = 'Tahoma, Arial, sans-serif', rr = (x, y, w, h, r) => { g.beginPath(); if (r > 0 && g.roundRect) g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else g.rect(x, y, w, h); };
  const wrapT = (txt, w, size, bold) => { g.font = (bold ? 'bold ' : '') + size + 'px ' + F; const out = []; String(txt).split('\n').forEach(par => { let line = ''; par.split(' ').forEach(wd => { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w && line) { out.push(line); line = wd; } else line = t; }); out.push(line); }); return out; };
  const txtIn = (txt, x, y, w, h, size, bold, color, align) => { const lines = wrapT(txt, w - 12, size, bold), lh = size * 1.3, y0 = y + h / 2 - lines.length * lh / 2 + lh / 2; g.fillStyle = color; g.textBaseline = 'middle'; g.direction = 'rtl'; g.textAlign = align === 'center' ? 'center' : align === 'left' ? 'left' : 'right'; const px = align === 'center' ? x + w / 2 : align === 'left' ? x + 6 : x + w - 6; lines.forEach((l, i) => g.fillText(l, px, y0 + i * lh)); };
  for (const o of (b.objs || [])) {
    const x = o.x * A.w, y = o.y * A.h, w = o.w * A.w, h = o.h * A.h;
    if (o.k === 'text') { if (o.fill) { g.fillStyle = o.fill; rr(x, y, w, h, o.r || 0); g.fill(); } txtIn(o.text || '', x, y, w, h, o.size || 32, !!o.bold, o.color || '#222', o.align || 'right'); }
    else if (o.k === 'rect' || o.k === 'oval') { g.fillStyle = o.fill || COL.sand; rr(x, y, w, h, o.k === 'oval' ? Math.min(w, h) / 2 : (o.r || 0)); g.fill(); if (o.line) { g.strokeStyle = o.line; g.lineWidth = 2; g.stroke(); } }
    else if (o.k === 'photo' && o.img) { const im = await cvLoadImg(o.img); if (im) { g.save(); rr(x, y, w, h, o.r || 0); g.clip(); const k = (o.fit === 'contain' ? Math.min : Math.max)(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k; g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); g.restore(); } }
    else if (o.k === 'table') { const rows = o.rows && o.rows.length ? o.rows : [['']], nr = rows.length, nc = Math.max(...rows.map(r => r.length)), cw = w / nc, ch = h / nr; rows.forEach((r, i) => { for (let j = 0; j < nc; j++) { const cx = x + (nc - 1 - j) * cw, cy = y + i * ch; g.fillStyle = i === 0 ? COL.dark : (i % 2 ? COL.grey : '#fff'); g.fillRect(cx, cy, cw, ch); g.strokeStyle = COL.line; g.lineWidth = 1.5; g.strokeRect(cx, cy, cw, ch); { const cv = r[j] == null ? '' : String(r[j]), pm = i > 0 && /^\s*(\d{1,3}(?:[.,]\d+)?)\s*%\s*$/.exec(cv); if (pm) { const pp = Math.min(100, parseFloat(pm[1].replace(',', '.'))) / 100; g.fillStyle = COL.sand; g.fillRect(cx + cw - 4 - (cw - 8) * pp, cy + ch - 12, (cw - 8) * pp, 8); } txtIn(cv, cx, cy, cw, ch, o.size || 24, i === 0, i === 0 ? '#fff' : '#222', 'center'); } } }); }
  }
  return c.toDataURL('image/png');
}
function cvNew(k, n) {
  const d = n * 0.03, base = { id: cvId(), k, x: 0.1 + d, y: 0.12 + d, w: 0.6, h: 0.12 };
  if (k === 'text') return Object.assign(base, { text: 'نص جديد', size: 36, bold: false, color: '#222222', align: 'right', fill: '' });
  if (k === 'rect' || k === 'oval') return Object.assign(base, { w: 0.3, h: k === 'oval' ? 0.16 : 0.12, fill: COL.sand, line: '' });
  if (k === 'table') return Object.assign(base, { w: 0.7, h: 0.2, size: 26, rows: [['العمود 1', 'العمود 2', 'العمود 3'], ['', '', ''], ['', '', '']] });
  return Object.assign(base, { w: 0.6, h: 0.35, img: '', fit: 'cover', r: 14 });
}
function cvTitle(b) { return Object.assign(cvNew('text', 0), { x: 0.02, y: 0, w: 0.96, h: 0.07, size: 44, bold: true, align: 'center', text: b.title || 'عنوان الصفحة' }); }
function cvInit(b) { if (b.objs && b.objs.length) return; b.objs = [cvTitle(b)]; if ((b.text || '').trim()) { const t = cvNew('text', 0); Object.assign(t, { x: 0.04, y: 0.09, w: 0.92, h: 0.12, size: 28, text: b.text }); b.objs.push(t); } (b.photos || []).slice(0, 6).forEach((p, i) => { const o = cvNew('photo', 0); Object.assign(o, { img: p, x: 0.03 + (i % 2) * 0.49, y: 0.23 + Math.floor(i / 2) * 0.25, w: 0.46, h: 0.23 }); b.objs.push(o); }); }
function cvAdd(bid, k) { const b = cvBlk(bid); b.objs = b.objs || []; const o = cvNew(k, b.objs.length % 8); b.objs.push(o); CVSEL = { b: bid, id: o.id }; save(); renderAll(); }
async function cvPhotos(bid, files) { const b = cvBlk(bid); b.objs = b.objs || []; for (const f of files) { const o = cvNew('photo', b.objs.length % 8); o.img = await readImg(f, 1400, false); b.objs.push(o); CVSEL = { b: bid, id: o.id }; } cvAutoPhotos(b); save(); renderAll(); }
async function cvSetPhoto(bid, id, f) { const o = cvObj(bid, id); if (!o || !f) return; o.img = await readImg(f, 1400, false); cvAutoPhotos(cvBlk(bid)); save(); renderAll(); }
function cvScale(bid, id, f) { const o = cvObj(bid, id); if (!o) return; const cx = o.x + o.w / 2, cy = o.y + o.h / 2; o.w = Math.max(0.03, o.w * f); o.h = Math.max(0.02, o.h * f); o.x = cx - o.w / 2; o.y = cy - o.h / 2; const b = cvBlk(bid); if (b && o.k === 'photo') b.autoPh = false; save(); renderAll(); }
function cvFit(bid, id) { const o = cvObj(bid, id); if (!o) return; const A = CVA(); let q = o.w * A.w / (o.h * A.h); if (o.k === 'photo' && o.img) { const d = dimsOf(o.img); q = d.w / d.h; } const y0 = 0.09, aw = 0.96, ah = 0.985 - y0; let w = aw, h = w * A.w / (q * A.h); if (h > ah) { h = ah; w = h * q * A.h / A.w; } Object.assign(o, { x: 0.02 + (aw - w) / 2, y: y0 + (ah - h) / 2, w, h }); const b = cvBlk(bid); if (b && o.k === 'photo') b.autoPh = false; save(); renderAll(); }
function cvSel(bid, id) { CVSEL = { b: bid, id }; renderAll(); }
function cvSet(bid, id, key, v) { const o = cvObj(bid, id); if (!o) return; o[key] = v; save(); renderPreview(); }
function cvTop(bid, id) { const b = cvBlk(bid), o = cvObj(bid, id); if (!b || !o) return; const others = (b.objs || []).filter(x => x.id !== id); if (!others.length) return; o.y = Math.max(0.005, Math.min.apply(null, others.map(x => x.y)) - o.h - 0.015); o.x = 0.02; o.w = Math.max(o.w, 0.5); save(); renderAll(); toast('نُقل العنصر لأعلى الصفحة'); }
function cvBottom(bid, id) { const b = cvBlk(bid), o = cvObj(bid, id); if (!b || !o) return; const others = (b.objs || []).filter(x => x.id !== id); if (!others.length) return; o.y = Math.min(0.985 - o.h, Math.max.apply(null, others.map(x => x.y + x.h)) + 0.015); o.x = 0.02; o.w = 0.96; save(); renderAll(); toast('نُقل العنصر لأسفل الصفحة'); }
function cvFixImp(bid) { const b = cvBlk(bid); if (!b) return; if (fixImportedCanvas(b)) { save(); renderAll(); toast('تم التنسيق التلقائي: صور متساوية والجدول تحتها'); } else toast('التنسيق التلقائي ينطبق على صفحات الصور والجداول المستوردة'); }
async function cvDelAsk(bid, id) { if (await askConfirm('حذف العنصر المحدد من الصفحة؟', 'حذف')) cvDel(bid, id); }
function cvDel(bid, id) { const b = cvBlk(bid); if (!b) return; const was = b.objs.find(o => o.id === id); b.objs = b.objs.filter(o => o.id !== id); if (was && was.k === 'photo') cvAutoPhotos(b); if (CVSEL && CVSEL.id === id) CVSEL = null; save(); renderAll(); }
function cvDup(bid, id) { const b = cvBlk(bid), o = cvObj(bid, id); if (!o) return; const c = JSON.parse(JSON.stringify(o)); c.id = cvId(); c.x += 0.03; c.y += 0.03; b.objs.splice(b.objs.indexOf(o) + 1, 0, c); if (c.k === 'photo') cvAutoPhotos(b); CVSEL = { b: bid, id: c.id }; save(); renderAll(); }
function cvZ(bid, id, d) { const b = cvBlk(bid), a = b.objs, i = a.findIndex(o => o.id === id), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); renderAll(); }
function cvZAll(bid, id, d) { const b = cvBlk(bid), a = b.objs, i = a.findIndex(o => o.id === id); if (i < 0) return; const o = a.splice(i, 1)[0]; if (d > 0) a.push(o); else a.unshift(o); save(); renderAll(); }
function cvOrig(bid, id) { const o = cvObj(bid, id); if (!o || o.k !== 'photo' || !o.img) return; const A = CVA(), d = dimsOf(o.img), cx = o.x + o.w / 2, cy = o.y + o.h / 2; let w = d.w / A.w, h = d.h / A.h; const k = Math.min(1, 0.96 / w, 0.9 / h); w *= k; h *= k; o.x = Math.min(Math.max(cx - w / 2, -w * 0.4), 1 - w * 0.6); o.y = Math.min(Math.max(cy - h / 2, 0), 1 - h); o.w = w; o.h = h; const b = cvBlk(bid); if (b) b.autoPh = false; save(); renderAll(); }
function cvTbl(bid, id, op, r, c, v) { const o = cvObj(bid, id); if (!o) return; if (op === 'cell') o.rows[r][c] = v; else if (op === 'addr') o.rows.push(o.rows[0].map(() => '')); else if (op === 'delr') { if (o.rows.length > 1) o.rows.pop(); } else if (op === 'addc') o.rows.forEach(x => x.push('')); else if (op === 'delc') { if (o.rows[0].length > 1) o.rows.forEach(x => x.pop()); } save(); if (op === 'cell') renderPreview(); else renderAll(); }
function cvUI(b) {
  b.objs = b.objs || []; const sel = CVSEL && CVSEL.b === b.id ? b.objs.find(o => o.id === CVSEL.id) : null, bid = b.id;
  const KN = { text: 'نص', rect: 'مستطيل', oval: 'دائرة', photo: 'صورة', table: 'جدول' };
  const add = `<p class="hint">اضغط على أي عنصر في المعاينة لتحديده، ثم اسحبه لتحريكه أو اسحب المربع الأزرق في زاويته لتغيير حجمه. اضغط مرتين على النص لكتابته مباشرة في الصفحة.</p><div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvAdd('${bid}','text')">+ نص</button><button class="sm" onclick="cvAdd('${bid}','rect')">+ مستطيل</button><button class="sm" onclick="cvAdd('${bid}','oval')">+ دائرة</button><button class="sm" onclick="cvAdd('${bid}','table')">+ جدول</button><button class="sm" onclick="cvAutoBtn('${bid}')">ترتيب الصور تلقائياً</button><button class="sm" title="صور متساوية الحجم والجدول تحتها بهوامش موحدة" onclick="cvFixImp('${bid}')">✨ تنسيق الصفحة تلقائياً</button><button class="sm" onclick="document.getElementById('cvf_${bid}').click()">+ صورة</button><input id="cvf_${bid}" type="file" accept="image/*" multiple style="display:none" onchange="cvPhotos('${bid}',this.files);this.value=''"></div>`;
  const list = b.objs.map(o => `<div class="row"><button class="sm" style="flex:1;text-align:right;${sel && sel.id === o.id ? 'background:#2a7de1;color:#fff' : ''}" onclick="cvSel('${bid}','${o.id}')">${KN[o.k]}${o.k === 'text' ? ': ' + esc((o.text || '').slice(0, 24)) : ''}</button><button class="sm" title="نقل العنصر لأعلى الصفحة" onclick="cvTop('${bid}','${o.id}')">⬆</button><button class="sm" title="نقل العنصر لأسفل الصفحة (تحت باقي العناصر)" onclick="cvBottom('${bid}','${o.id}')">⬇</button></div>`).join('');
  let pr = '';
  if (sel) {
    const id = sel.id, num = (lb, key, mn, mx) => `<label style="display:inline-block;width:48%">${lb}<input type="number" min="${mn}" max="${mx}" value="${Math.round(sel[key] * 100)}" oninput="cvSet('${bid}','${id}','${key}',(+this.value||0)/100)"></label>`;
    pr = `<div class="card" style="border:2px solid #2a7de1"><b>العنصر المحدد: ${KN[sel.k]}</b><div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvZ('${bid}','${id}',1)">للأمام ↑</button><button class="sm" onclick="cvZ('${bid}','${id}',-1)">للخلف ↓</button><button class="sm" onclick="cvZAll('${bid}','${id}',1)">أمام الكل ⇧</button><button class="sm" onclick="cvZAll('${bid}','${id}',-1)">خلف الكل ⇩</button><button class="sm" onclick="cvDup('${bid}','${id}')">تكرار</button><button class="sm red" onclick="cvDelAsk('${bid}','${id}')">حذف</button></div><div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvScale('${bid}','${id}',1.1)">تكبير +</button><button class="sm" onclick="cvScale('${bid}','${id}',1/1.1)">تصغير -</button><button class="sm" onclick="cvFit('${bid}','${id}')">ملء الصفحة</button>${sel.k === 'photo' ? `<button class="sm" onclick="cvOrig('${bid}','${id}')">الحجم الأصلي</button>` : ''}</div>`;
    if (sel.k === 'text') pr += `<textarea rows="3" oninput="cvSet('${bid}','${id}','text',this.value)">${esc(sel.text)}</textarea><div class="row"><label>الحجم</label><input type="number" min="8" max="200" value="${sel.size}" oninput="cvSet('${bid}','${id}','size',+this.value||32)"><label><input type="checkbox" ${sel.bold ? 'checked' : ''} onchange="cvSet('${bid}','${id}','bold',this.checked)"> غامق</label></div><div class="row"><label>اللون</label><input type="color" value="${sel.color || '#222222'}" oninput="cvSet('${bid}','${id}','color',this.value)"><label>الخلفية</label><input type="color" value="${sel.fill || '#ffffff'}" oninput="cvSet('${bid}','${id}','fill',this.value)"><button class="sm" onclick="cvSet('${bid}','${id}','fill','');renderEditor()">بدون</button></div><select onchange="cvSet('${bid}','${id}','align',this.value)">${[['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']].map(a => `<option value="${a[0]}" ${sel.align === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select>`;
    if (sel.k === 'rect' || sel.k === 'oval') pr += `<div class="row"><label>اللون</label><input type="color" value="${sel.fill || '#b8a58c'}" oninput="cvSet('${bid}','${id}','fill',this.value)"><label>الإطار</label><input type="color" value="${sel.line || '#000000'}" oninput="cvSet('${bid}','${id}','line',this.value)"><button class="sm" onclick="cvSet('${bid}','${id}','line','');renderEditor()">بدون</button></div>`;
    if (sel.k === 'photo') pr += `<div class="row"><button class="sm" onclick="document.getElementById('cvs_${id}').click()">تغيير الصورة</button><input id="cvs_${id}" type="file" accept="image/*" style="display:none" onchange="cvSetPhoto('${bid}','${id}',this.files[0])"><select onchange="cvSet('${bid}','${id}','fit',this.value)"><option value="cover" ${sel.fit !== 'contain' ? 'selected' : ''}>ملء الإطار (قص)</option><option value="contain" ${sel.fit === 'contain' ? 'selected' : ''}>كاملة بدون قص</option></select></div>`;
    if (sel.k === 'table') pr += `<div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvTbl('${bid}','${id}','addr')">+ صف</button><button class="sm" onclick="cvTbl('${bid}','${id}','delr')">- صف</button><button class="sm" onclick="cvTbl('${bid}','${id}','addc')">+ عمود</button><button class="sm" onclick="cvTbl('${bid}','${id}','delc')">- عمود</button><label>الخط</label><input type="number" min="8" max="80" value="${sel.size || 24}" oninput="cvSet('${bid}','${id}','size',+this.value||24)"></div>` + sel.rows.map((r, ri) => `<div class="row">${r.map((c, ci) => `<input value="${esc(c)}" oninput="cvTbl('${bid}','${id}','cell',${ri},${ci},this.value)">`).join('')}</div>`).join('');
    pr += `<div class="row" style="flex-wrap:wrap"><label>محاذاة</label><button class="sm" onclick="cvAlign('${bid}','${id}','l')">⇤ يسار</button><button class="sm" onclick="cvAlign('${bid}','${id}','c')">↔ وسط</button><button class="sm" onclick="cvAlign('${bid}','${id}','r')">⇥ يمين</button><button class="sm" onclick="cvAlign('${bid}','${id}','t')">⤒ أعلى</button><button class="sm" onclick="cvAlign('${bid}','${id}','m')">↕ منتصف</button><button class="sm" onclick="cvAlign('${bid}','${id}','b')">⤓ أسفل</button></div>`;
    pr += `<div class="row"><label>حجم العنصر</label><input type="range" min="5" max="200" value="${Math.round(sel.w * 100)}" style="flex:1" oninput="cvSizePct('${bid}','${id}',this.value)"></div>`;
    pr += `<p class="hint">الموضع والحجم (% من الصفحة)</p>${num('يمين/يسار', 'x', -50, 150)}${num('أعلى/أسفل', 'y', -50, 150)}${num('العرض', 'w', 2, 200)}${num('الارتفاع', 'h', 2, 200)}</div>`;
  }
  return add + list + pr;
}
function marginK() { const m = mgS(), pw = pgW(), ph = pgH(), px = 1 / (ipp() * 25.4); return Math.min(1, Math.min((pw - (m.l + m.r) * px) / pw, (ph - (m.t + m.b) * px) / ph)); }
function cvAttach(slideEl, sl) {
  const bid = sl.cv, A = CVA(), mk = marginK(); let drag = null;
  const els = id => [...slideEl.querySelectorAll('[data-oid="' + id + '"]')];
  const paint = () => { slideEl.querySelectorAll('.cvh').forEach(h => h.remove()); slideEl.querySelectorAll('[data-oid]').forEach(e => { e.style.outline = ''; e.style.touchAction = ''; }); if (CVMULTI && CVMULTI.b === bid && CVMULTI.ids.length > 1) { CVMULTI.ids.forEach(id => els(id).forEach(e => { e.style.outline = '4px dashed #e67e22'; e.style.touchAction = 'none'; })); return; } if (!CVSEL || CVSEL.b !== bid) return; const o = cvObj(bid, CVSEL.id); if (!o) return; const L = els(o.id); if (!L.length) return; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; L.forEach(e => { e.style.outline = '4px dashed #2a7de1'; e.style.touchAction = 'none'; x1 = Math.min(x1, e.offsetLeft); y1 = Math.min(y1, e.offsetTop); x2 = Math.max(x2, e.offsetLeft + e.offsetWidth); y2 = Math.max(y2, e.offsetTop + e.offsetHeight); }); const h = document.createElement('div'); h.className = 'cvh'; h.dataset.handle = o.id; h.style.cssText = 'position:absolute;width:70px;height:70px;background:#2a7de1;border:5px solid #fff;border-radius:50%;z-index:99;touch-action:none;left:' + (x2 - 35) + 'px;top:' + (y2 - 35) + 'px'; slideEl.appendChild(h); const g = document.createElement('div'); g.className = 'cvh cvg'; g.dataset.handle = o.id; g.textContent = '✥ اسحب للتحريك'; g.style.cssText = 'position:absolute;background:#2a7de1;color:#fff;font-size:22px;padding:8px 14px;border-radius:12px;border:3px solid #fff;z-index:99;touch-action:none;cursor:grab;white-space:nowrap;left:' + Math.max(0, (x1 + x2) / 2 - 80) + 'px;top:' + Math.max(0, y1 - 52) + 'px'; slideEl.appendChild(g); [['+', 100], ['-', 160]].forEach(z => { const q = document.createElement('div'); q.className = 'cvh cvz'; q.dataset.f = z[0]; q.textContent = z[0] === '+' ? '＋' : '－'; q.title = z[0] === '+' ? 'تكبير' : 'تصغير'; q.style.cssText = 'position:absolute;width:56px;height:56px;line-height:52px;text-align:center;font-size:40px;font-weight:700;background:#2e7d4f;color:#fff;border:3px solid #fff;border-radius:50%;z-index:99;cursor:pointer;touch-action:none;left:' + Math.max(0, (x1 + x2) / 2 + z[1] - 20) + 'px;top:' + Math.max(0, y1 - 54) + 'px'; slideEl.appendChild(q); }); };
  const sc = () => slideEl.getBoundingClientRect().width / pgW();
  slideEl.addEventListener('pointerdown', ev => {
    const hd = ev.target.closest('.cvh'); if (ev.target.isContentEditable) return;
    if (hd && hd.classList.contains('cvz')) { ev.preventDefault(); ev.stopPropagation(); if (CVSEL) cvScale(bid, CVSEL.id, hd.dataset.f === '+' ? 1.12 : 1 / 1.12); return; }
    if (hd) { const o = cvObj(bid, CVSEL.id); if (hd.classList.contains('cvg')) { drag = { m: 'm', x: ev.clientX, y: ev.clientY, o, ox: o.x, oy: o.y, L: els(o.id), moved: true, cyc: [o.id] }; } else { drag = { m: 'r', x: ev.clientX, y: ev.clientY, o, w: o.w, h: o.h }; } slideEl.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    // stacked objects: repeated clicks cycle through everything under the pointer, top first
    const ids = [...new Set(document.elementsFromPoint(ev.clientX, ev.clientY).map(n => n.closest && n.closest('[data-oid]')).filter(n => n && slideEl.contains(n)).map(n => n.dataset.oid))];
    if (ids.length && (ev.shiftKey || ev.ctrlKey || ev.metaKey)) { const m = (CVMULTI && CVMULTI.b === bid) ? CVMULTI : { b: bid, ids: (CVSEL && CVSEL.b === bid) ? [CVSEL.id] : [] }; const t = ids[0], p = m.ids.indexOf(t); if (p >= 0) m.ids.splice(p, 1); else m.ids.push(t); CVMULTI = m.ids.length > 1 ? m : null; CVSEL = m.ids.length ? { b: bid, id: m.ids[m.ids.length - 1] } : null; paint(); renderEditor(); ev.preventDefault(); return; }
    if (ids.length && CVMULTI && CVMULTI.b === bid && CVMULTI.ids.length > 1 && CVMULTI.ids.includes(ids[0])) { const grp = CVMULTI.ids.map(i => cvObj(bid, i)).filter(Boolean).map(o => ({ o, ox: o.x, oy: o.y, L: els(o.id) })); drag = { m: 'g', x: ev.clientX, y: ev.clientY, o: grp[0].o, grp, moved: false }; slideEl.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    CVMULTI = null;
    if (ids.length) { let id = (CVSEL && CVSEL.b === bid && ids.includes(CVSEL.id)) ? CVSEL.id : ids[0]; const was = CVSEL && CVSEL.b === bid && CVSEL.id === id; CVSEL = { b: bid, id }; paint(); if (!was) renderEditor(); const o = cvObj(bid, id); drag = { m: 'm', x: ev.clientX, y: ev.clientY, o, ox: o.x, oy: o.y, L: els(id), moved: false, cyc: ids }; slideEl.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (CVSEL && CVSEL.b === bid) { CVSEL = null; paint(); renderEditor(); }
  });
  slideEl.addEventListener('pointermove', ev => {
    if (!drag) return; const k = sc() * mk, dx = (ev.clientX - drag.x) / k, dy = (ev.clientY - drag.y) / k; drag.moved = true;
    if (drag.m === 'g') { drag.grp.forEach(g => { g.o.x = g.ox + dx / A.w; g.o.y = g.oy + dy / A.h; g.L.forEach(e => { e.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }); }); return; }
    if (drag.m === 'm') { drag.o.x = drag.ox + dx / A.w; drag.o.y = drag.oy + dy / A.h; drag.L.forEach(e => { e.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }); const h = slideEl.querySelector('.cvh'); if (h) h.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }
    else if (drag.o.k === 'photo' && !ev.shiftKey) { const f = Math.max(0.1, (drag.w + dx / A.w) / drag.w); drag.o.w = drag.w * f; drag.o.h = drag.h * f; const h = slideEl.querySelector('.cvh'); if (h) h.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }
    else { drag.o.w = Math.max(0.03, drag.w + dx / A.w); drag.o.h = Math.max(0.02, drag.h + dy / A.h); const h = slideEl.querySelector('.cvh'); if (h) h.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }
  });
  const end = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { if (d.grp) { const bb = cvBlk(bid); if (bb) bb.autoPh = false; } if (d.o && d.o.k === 'photo') { const bb = cvBlk(bid); if (bb) bb.autoPh = false; } save(); renderAll(); } else if (d.m === 'm' && d.cyc && d.cyc.length > 1) { const ci = d.cyc.indexOf(d.o.id); CVSEL = { b: bid, id: d.cyc[(ci + 1) % d.cyc.length] }; paint(); renderEditor(); } };
  slideEl.addEventListener('pointerup', end); slideEl.addEventListener('pointercancel', end);
  slideEl.addEventListener('dblclick', ev => { const t = ev.target.closest('[data-oid]'); if (!t) return; const o = cvObj(bid, t.dataset.oid); if (!o || o.k !== 'text') return; const e = [...slideEl.querySelectorAll('[data-oid="' + o.id + '"]')].find(x => x.classList.contains('t')); if (!e) return; e.contentEditable = 'true'; e.style.outline = '4px solid #2a7de1'; e.focus(); const done = () => { e.removeEventListener('blur', done); o.text = e.innerText.replace(/\n+$/, ''); save(); renderAll(); }; e.addEventListener('blur', done); });
  paint();
}
