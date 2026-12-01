async function ensureLib(n) {
  if (typeof window[n] !== 'undefined') return true;
  for (const u of (LIBS[n] || [])) {
    try { await new Promise((res, rej) => { const el = document.createElement('script'); el.src = u; el.onload = res; el.onerror = rej; document.head.appendChild(el); }); if (typeof window[n] !== 'undefined') return true; } catch (e) { }
  }
  return false;
}
const cleanTxt = v => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
/* ---------- exports ---------- */
LIBS.JSZip = ['https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', 'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'];
// Rebuild the Office zip in the plain layout Office expects, and check every XML part is well formed.
async function repackOffice(data, mime) {
  if (!(await ensureLib('JSZip'))) throw new Error('تعذر تحميل مكتبة الضغط');
  const z = await JSZip.loadAsync(data), names = Object.keys(z.files).filter(n => !z.files[n].dir);
  const rank = n => n === '[Content_Types].xml' ? 0 : n === '_rels/.rels' ? 1 : 2;
  names.sort((a, b) => rank(a) - rank(b));
  const out = new JSZip(), dp = new DOMParser();
  for (const n of names) {
    const bin = await z.file(n).async('uint8array');
    if (/\.(xml|rels)$/i.test(n)) { const doc = dp.parseFromString(new TextDecoder('utf-8').decode(bin), 'application/xml'); if (doc.getElementsByTagName('parsererror').length) throw new Error('XML غير صالح في الجزء ' + n); }
    out.file(n, bin, { createFolders: false, compression: 'DEFLATE' });
  }
  if (!names.includes('[Content_Types].xml')) throw new Error('الملف ناقص: [Content_Types].xml');
  return out.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE', platform: 'DOS' });
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 4000); }
const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation', DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function exportPPTX() {
  toast('جاري تجهيز الملف...');
  if (!(await ensureLib('PptxGenJS'))) return toast('تعذر تحميل مكتبة PowerPoint، تأكد من الإنترنت وحاول مرة أخرى');
  try { await exportPPTX_(); } catch (e) { console.error(e); toast('خطأ أثناء تصدير PowerPoint: ' + (e && e.message || e)); }
}
const docSize = () => { const p = PG[pgKey()], a = Math.round(p[0] * 1440), b = Math.round(p[1] * 1440); return isLand() ? [b, a] : [a, b]; };
async function exportPPTX_() {
  const p = new PptxGenJS(); p.defineLayout({ name: 'RPT', width: pgW() * ipp(), height: pgH() * ipp() }); p.layout = 'RPT'; p.rtlMode = true;
  const u = v => v * ipp(), fk = ipp() * 72;
  const hx = c => { c = c.replace('#', ''); return c.length === 3 ? c.split('').map(z => z + z).join('') : c; };
  const buildTables = els => { // cluster cell rects (flag tc) into native-table groups
    const cells = []; els.forEach((e, i) => { if (e.t === 'rect' && e.tc) { const nx = els[i + 1]; cells.push({ i, r: e, tx: nx && nx.t === 'text' && nx.tc ? nx : null }); } });
    const par = cells.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i])), tol = 2;
    for (let a = 0; a < cells.length; a++) for (let b = a + 1; b < cells.length; b++) { const A = cells[a].r, B = cells[b].r; if (A.x < B.x + B.w + tol && B.x < A.x + A.w + tol && A.y < B.y + B.h + tol && B.y < A.y + A.h + tol) par[find(a)] = find(b); }
    const groups = {}; cells.forEach((c, k) => { (groups[find(k)] = groups[find(k)] || []).push(c); });
    return Object.values(groups);
  };
  const edgesOf = vals => { const a = vals.slice().sort((m, n) => m - n), out = []; a.forEach(v => { if (!out.length || v - out[out.length - 1] > 1.5) out.push(v); }); return out; };
  const idxOf = (arr, v) => { let b = 0, bd = 1e9; arr.forEach((x, i) => { const d = Math.abs(x - v); if (d < bd) { bd = d; b = i; } }); return b; };
  const addNativeTable = (s, g) => {
    const xs = edgesOf(g.flatMap(c => [c.r.x, c.r.x + c.r.w])), ys = edgesOf(g.flatMap(c => [c.r.y, c.r.y + c.r.h]));
    const nc = xs.length - 1, nr = ys.length - 1; if (nc < 1 || nr < 1) return false;
    const occ = Array.from({ length: nr }, () => Array(nc).fill(null)), place = [];
    g.forEach(c => { const c0 = idxOf(xs, c.r.x), c1 = idxOf(xs, c.r.x + c.r.w), r0 = idxOf(ys, c.r.y), r1 = idxOf(ys, c.r.y + c.r.h); if (c1 <= c0 || r1 <= r0) return; for (let rr = r0; rr < r1; rr++) for (let cc = c0; cc < c1; cc++) if (occ[rr][cc]) return; for (let rr = r0; rr < r1; rr++) for (let cc = c0; cc < c1; cc++) occ[rr][cc] = c; place.push({ c, c0, c1, r0, r1 }); });
    const fontOf = c => c.tx ? Math.max(3, c.tx.size * 0.9 * fk) : 8;
    const rowsOut = [], rowH = [];
    for (let rr = 0; rr < nr; rr++) {
      const row = []; let minH = ys[rr + 1] - ys[rr];
      for (let cc = 0; cc < nc; cc++) {
        const o = occ[rr][cc];
        if (!o) { row.push({ text: '', options: { fill: { type: 'none' }, border: [{ type: 'none' }, { type: 'none' }, { type: 'none' }, { type: 'none' }] } }); continue; }
        const pl = place.find(q => q.c === o); if (pl.r0 !== rr || pl.c0 !== cc) continue;
        const c = o, t = c.tx, bd = { type: 'solid', color: hx(c.r.line || '#7d7468'), pt: 0.75 };
        row.push({ text: t ? cleanTxt(t.text) : '', options: { colspan: pl.c1 - pl.c0 > 1 ? pl.c1 - pl.c0 : undefined, rowspan: pl.r1 - pl.r0 > 1 ? pl.r1 - pl.r0 : undefined, fill: c.r.fill ? { color: hx(c.r.fill) } : { type: 'none' }, color: t ? hx(t.color) : '000000', bold: !!(t && t.bold), fontFace: 'Tahoma', fontSize: fontOf(c), align: t ? t.align : 'center', valign: 'middle', rtlMode: true, margin: 0, border: [bd, bd, bd, bd] } });
        if (pl.r1 - pl.r0 === 1) minH = Math.max(minH, fontOf(c) * 1.3 / 72 / ipp());
      }
      rowsOut.push(row); rowH.push(minH);
    }
    const toIn = v => Math.max(0.01, v * ipp());
    s.addTable(rowsOut, { x: u(xs[0]), y: u(ys[0]), w: u(xs[nc] - xs[0]), colW: xs.slice(1).map((v, i) => toIn(v - xs[i])), rowH: rowH.map(toIn), margin: 0, autoPage: false, valign: 'middle' });
    return true;
  };
  for (const sl of buildSlides()) {
    const s = p.addSlide(), tbl = buildTables(sl.els), skip = new Set(), startAt = new Map();
    tbl.forEach(g => { g.forEach(c => { skip.add(c.i); if (c.tx) skip.add(c.i + 1); }); startAt.set(Math.min(...g.map(c => c.i)), g); });
    for (const [ei, e] of sl.els.entries()) {
      if (startAt.has(ei)) { const g = startAt.get(ei); if (!addNativeTable(s, g)) g.forEach(c => { skip.delete(c.i); if (c.tx) skip.delete(c.i + 1); }); }
      if (skip.has(ei)) continue;
      if (e.t === 'rect') s.addShape(e.r ? p.ShapeType.roundRect : p.ShapeType.rect, { x: u(e.x), y: u(e.y), w: u(e.w), h: u(e.h), fill: e.fill ? { color: hx(e.fill) } : { type: 'none' }, line: e.line ? { color: hx(e.line), width: 1 } : { type: 'none' }, rectRadius: e.r ? Math.min(u(e.r), u(Math.min(e.w, e.h)) / 2) : undefined });
      else if (e.t === 'text') s.addText(e.runs ? e.runs.map(r => ({ text: cleanTxt(r.t), options: { bold: !!r.b, italic: !!r.i, underline: !!(r.u || r.link), hyperlink: r.link ? { url: r.link } : undefined } })) : cleanTxt(e.text), { x: u(e.x), y: u(e.y), w: u(e.w), h: u(e.h), fontFace: 'Tahoma', fontSize: Math.max(3, e.size * 0.9 * fk), bold: !!e.bold, color: hx(e.color), align: e.align, valign: 'middle', rtlMode: true, margin: 0, fit: 'shrink' });
      else if (e.t === 'img') {
        let data, x = e.x, y = e.y, w = e.w, h = e.h;
        if (e.fit === 'contain') { const f = await fitContain(e.src, e.x, e.y, e.w, e.h); x = f.x; y = f.y; w = f.w; h = f.h; data = e.src; }
        else data = await cropCover(e.src, e.w, e.h);
        s.addImage({ data, x: u(x), y: u(y), w: u(w), h: u(h), transparency: e.opacity ? Math.round((1 - e.opacity) * 100) : 0 });
      }
    }
  }
  const raw = await p.write({ outputType: 'arraybuffer' });
  saveBlob(await repackOffice(raw, PPTX_MIME), 'daily-report-' + S.settings.date + '.pptx');
  toast('تم تحميل ملف PowerPoint');
}
function exportPDF() { toast('اختر "Save as PDF" / حفظ كـ PDF من نافذة الطباعة'); setTimeout(() => { document.querySelectorAll('.slidewrap').forEach(w => { w.style.width = ''; w.style.height = ''; }); window.print(); setTimeout(fitSlides, 500); }, 600); }
window.addEventListener('afterprint', fitSlides);
function backup() { const b = new Blob([JSON.stringify(Object.assign({}, S, { _contractors: CONTR, _lists: LISTS }))], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'daily-report-backup-' + S.settings.date + '.json'; a.click(); }
document.getElementById('restoreF').addEventListener('change', async ev => { const f = ev.target.files[0]; if (!f) return; try { S = JSON.parse(await f.text()); if (Array.isArray(S._contractors)) { CONTR = S._contractors; saveContr(); } if (S._lists && typeof S._lists === 'object') { LISTS = Object.assign({ roles: [], buildings: [] }, S._lists); saveLists(); } delete S._contractors; delete S._lists; normalize(); save(); renderAll(); toast('تم الاسترجاع'); } catch (e) { toast('الملف غير صالح'); } ev.target.value = ''; });

/* ---------- default settings (template) ---------- */
