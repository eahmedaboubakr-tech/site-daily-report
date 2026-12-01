const guideBox = (txt, btnHtml, tgt) => { const ln = (S.links || []).filter(l => l.target === tgt); return `<div class="card" style="background:#f6f1e7;border:1px solid #d8c9ac;margin-bottom:8px"><b>مدخلات هذه الصفحة</b><div class="hint" style="margin:4px 0 8px">${txt}</div><div class="row">${btnHtml || ''}${ln.length ? `<button class="sm dark" onclick="syncLinks('${tgt}')">مزامنة (${ln.length} رابط محفوظ)</button>` : ''}</div></div>`; };
async function pageImport(target, f) {
  if (!f) return;
  if (/\.(pptx|docx)$/i.test(f.name)) return importOffice(f, target);
  if (!/\.(xlsx|xls|csv)$/i.test(f.name)) return say('صيغة غير مدعومة لهذه الصفحة. استخدم Excel/CSV أو PPTX/Word.', 'err');
  return rangePick(f, target);
}
const a1col = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };
const parseA1 = t => { const m = String(t || '').trim().toUpperCase().match(/^([A-Z]+)(\d+)\s*:\s*([A-Z]+)(\d+)$/); if (!m) return null; const ci = s => s.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; const o = { c1: ci(m[1]), r1: +m[2] - 1, c2: ci(m[3]), r2: +m[4] - 1 }; return (o.r2 >= o.r1 && o.c2 >= o.c1) ? o : null; };
function detectBlocks(g) {
  const occ = r => r.some(c => String(c == null ? '' : c).trim() !== '');
  const bands = []; let cur = null;
  g.forEach((r, i) => { if (!occ(r)) return; if (!cur) cur = { r1: i, r2: i }; else if (i - cur.r2 <= 1) cur.r2 = i; else { bands.push(cur); cur = { r1: i, r2: i }; } });
  if (cur) bands.push(cur);
  return bands.map(b => {
    let c1 = 999, c2 = -1, first = '';
    for (let i = b.r1; i <= b.r2; i++) g[i].forEach((c, j) => { const v = String(c == null ? '' : c).trim(); if (v) { if (j < c1) c1 = j; if (j > c2) c2 = j; if (!first) first = v.slice(0, 32); } });
    return { r1: b.r1, r2: b.r2, c1, c2, label: first };
  }).filter(b => b.c2 >= 0 && (b.r2 > b.r1 || b.label.length > 3));
}
const b64enc = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
const b64dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function subGrid(g, sel) { const out = []; for (let i = sel.r1; i <= Math.min(sel.r2, g.length - 1); i++) { const row = g[i] || [], o = []; for (let j = sel.c1; j <= sel.c2; j++) { let v = String(row[j] == null ? '' : row[j]).replace(/\s+/g, ' ').trim(); if (v && o.length && o[o.length - 1] === v) v = ''; o.push(v); } out.push(o); } return out; }
/* unique page names: repeats get a counter "name (2)", "name (3)" */
function uniqueName(name, skip) {
  name = String(name || '').trim(); if (!name) return name;
  const used = new Set(); (S.blocks || []).forEach(b => { if (b !== skip && b.title) used.add(String(b.title).trim()); }); (S.pages || []).forEach(p => { if (p !== skip && p.title) used.add(String(p.title).trim()); });
  const base = name.replace(/\s*\(\d+\)$/, ''); if (!used.has(name)) return name;
  let n = 2; while (used.has(base + ' (' + n + ')')) n++; return base + ' (' + n + ')';
}
function applyRange(sub, target, link) {
  const nz = v => String(v == null ? '' : v).trim();
  const dataRows = sub.filter(r => r.some(nz));
  if (!dataRows.length) return say('الجزء المحدد فارغ. اختر جزءاً فيه بيانات.', 'err');
  let n = 0;
  if (target === 'newtable') {
    let hi = 0, hc = 0; dataRows.slice(0, 3).forEach((r, i) => { const c = r.filter(nz).length; if (c > hc) { hc = c; hi = i; } });
    const title = dataRows.slice(0, hi).map(r => r.find(nz)).filter(Boolean).join(' — ') || 'جدول من Excel';
    const hdr = dataRows[hi], cols = hdr.map((c, k) => c || ('عمود ' + (k + 1)));
    const rows = dataRows.slice(hi + 1).map(r => cols.map((c, k) => r[k] || ''));
    S.blocks = S.blocks || [];
    if (link && link.blockId) { const b = S.blocks.find(x => x.id === link.blockId); if (b) { b.cols = cols; b.rows = rows; b.title = title; n = rows.length; } }
    if (!n) { const id = 'b' + Date.now().toString(36); S.blocks.push({ id, type: 'table', title: uniqueName(title), cols, rows, text: '', photos: [], scale: 100, chart: { kind: 'line', cum: false } }); if (link) link.blockId = id; n = rows.length; openSet.add('b_' + id); }
  } else if (target === 'mp') {
    const ps = parseSheet(sub);
    if (!ps || !(ps.staff.length + ps.labor.length + ps.equip.length)) return say('هذا الجزء ليس شيت عمالة ومعدات بالتنسيق المعروف. استورديه كـ "صفحة جدول جديدة" بدلاً منه.', 'err');
    if (ps.staff.length) S.manpower.staff = ps.staff; if (ps.labor.length) S.manpower.labor = ps.labor; if (ps.equip.length) S.manpower.equip = ps.equip;
    S.manpower.grid = null; S.settings.onePage = true; n = ps.staff.length + ps.labor.length + ps.equip.length;
  } else if (target === 'qty') {
    const rows = dataRows.filter(r => !/بند|وصف|item/i.test(nz(r[0]))).map(r => ({ item: nz(r[0]), unit: nz(r[1]), qty: nz(r[2]), total: nz(r[3]) })).filter(r => r.item);
    if (!rows.length) return say('لم أجد بنود كميات في هذا الجزء.', 'err');
    S.qty = rows; n = rows.length;
  } else if (target === 'sup') {
    const rows = dataRows.map(r => ({ material: nz(r[0]), supplier: nz(r[1]), photos: [], scale: 100 })).filter(r => r.material && !/مادة|material/i.test(r.material));
    if (!rows.length) return say('لم أجد مواد توريد في هذا الجزء.', 'err');
    if (link && link.idx != null) S.supplies.splice(link.idx, link.cnt || 0, ...rows); else { if (link) { link.idx = S.supplies.length; link.cnt = rows.length; } S.supplies.push(...rows); }
    n = rows.length;
  } else if (target === 'works') {
    const rows = dataRows.map(r => ({ cat: (CATS && CATS[0]) || '', work: r.filter(nz).join(' — '), zone: '', building: '', floor: '', location: '', photos: [], scale: 100 })).filter(r => r.work);
    if (link && link.idx != null) S.works.splice(link.idx, link.cnt || 0, ...rows); else { if (link) { link.idx = S.works.length; link.cnt = rows.length; } S.works.push(...rows); }
    n = rows.length;
  } else if (target === 'pages') {
    const txt = dataRows.map(r => r.filter(nz).join(' — ')).filter(Boolean).join('\n');
    S.pages = S.pages || []; S.pages.push({ title: (dataRows[0].find(nz) || 'صفحة من Excel'), text: txt, photos: [], scale: 100 }); n = 1;
  }
  save(); hCapture(); renderAll();
  return n;
}
async function syncLinks(target) {
  const links = (S.links || []).filter(l => l.target === target);
  if (!links.length) return toast('لا توجد روابط محفوظة لهذه الصفحة');
  if (!(await ensureLib('XLSX'))) return say('تعذر تحميل مكتبة Excel', 'err');
  let done = 0;
  for (const l of links) {
    try {
      const wb = XLSX.read(b64dec(l.b64), { type: 'array' }); const ws = wb.Sheets[l.sheet]; if (!ws) continue;
      const g = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      const n = l.target === 'newtable' ? applyRichRange(rangeRich(wb, l.sheet, l.sel), l) : applyRange(subGrid(g, l.sel), l.target, l);
      if (n) done++;
    } catch (e) { console.warn(e); }
  }
  say(done ? '✔ تم تحديث ' + done + ' جزء مرتبط من ملفاته المخزنة على جهازك.' : 'تعذر تحديث الروابط المحفوظة.', done ? 'ok' : 'err');
}
/* Faithful Excel range -> rich table block: merges kept, spacer columns dropped,
   real column widths, site styling. The block stays editable + linkable. */
function rangeRich(wb, sheetName, sel) {
  const ws = wb.Sheets[sheetName]; if (!ws) return null;
  const g = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
  const grid = [];
  for (let r = sel.r1; r <= Math.min(sel.r2, g.length - 1); r++) { const row = g[r] || [], o = []; for (let c = sel.c1; c <= sel.c2; c++) o.push(String(row[c] == null ? '' : row[c]).replace(/\s+/g, ' ').trim()); grid.push(o); }
  const merges = [];
  (ws['!merges'] || []).forEach(m => {
    const r1 = Math.max(m.s.r, sel.r1), r2 = Math.min(m.e.r, sel.r2), c1 = Math.max(m.s.c, sel.c1), c2 = Math.min(m.e.c, sel.c2);
    if (r2 < r1 || c2 < c1) return;
    merges.push([r1 - sel.r1, c1 - sel.c1, r2 - r1 + 1, c2 - c1 + 1]);
  });
  const colw = [];
  for (let c = sel.c1; c <= sel.c2; c++) { const cd = (ws['!cols'] || [])[c]; colw.push(cd && cd.wch ? Math.round(cd.wch * 8) : 80); }
  return tidyGrid(grid, {}, merges, colw);
}
/* Wide sheet -> offer landscape for the whole report (same in preview, PPTX, Word, PDF).
   Excel's own page orientation for the sheet wins when present; otherwise the sheet's shape decides. */
let _xlOrient = null;
async function sheetOrient(buf, sheetName) {
  try {
    if (!(await ensureLib('JSZip'))) return null;
    const zip = await JSZip.loadAsync(buf), rd = async q => { const f = zip.file(q); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; };
    const wbx = await rd('xl/workbook.xml'), rels = await rd('xl/_rels/workbook.xml.rels'); if (!wbx || !rels) return null;
    const sh = [...wbx.getElementsByTagName('sheet')].find(e => e.getAttribute('name') === sheetName); if (!sh) return null;
    const rel = [...rels.getElementsByTagName('Relationship')].find(e => e.getAttribute('Id') === sh.getAttribute('r:id')); if (!rel) return null;
    const t = rel.getAttribute('Target').replace(/^\//, ''), sx = await rd(t.startsWith('xl/') ? t : 'xl/' + t); if (!sx) return null;
    const ps = sx.getElementsByTagName('pageSetup')[0]; const o = ps && ps.getAttribute('orientation');
    return o === 'landscape' || o === 'portrait' ? o : null;
  } catch (e) { return null; }
}
function offerLandscape(w, h) {
  try {
    const hint = _xlOrient; _xlOrient = null;
    if (S.settings.orient === 'l' || hint === 'portrait') return;
    if (hint !== 'landscape' && !(w > 0 && h > 0 && w / h >= 1.25)) return;
    if (window.confirm('الجدول عريض (شكل أفقي). تحويل التقرير كله إلى وضع عرضي (Landscape) ليظهر بحجمه الصحيح؟')) { S.settings.orient = 'l'; save(); renderAll(); }
  } catch (e) { console.error(e); }
}
function applyRichRange(tp, link) {
  if (!tp || !tp.grid || !tp.grid.length) { say('الجزء المحدد فارغ. اختر جزءاً فيه بيانات.', 'err'); return 0; }
  const nz = v => String(v == null ? '' : v).trim();
  let hi = 0, hc = -1; tp.grid.slice(0, 3).forEach((r, i) => { const c = r.filter(nz).length; if (c > hc) { hc = c; hi = i; } });
  const tparts = []; tp.grid.slice(0, hi).forEach(r => r.forEach(v => { const t = nz(v); if (t && tparts.indexOf(t) < 0) tparts.push(t); }));
  const title = tparts.slice(0, 2).join(' — ') || 'جدول من Excel';
  const hdr = tp.grid[hi].map((c, k) => c || ('عمود ' + (k + 1)));
  let grid = tp.grid.slice(hi + 1); if (!grid.length) grid = [hdr.map(() => '')];
  const merges = (tp.merges || []).filter(m => m[0] > hi).map(m => [m[0] - hi - 1, m[1], m[2], m[3]]);
  S.blocks = S.blocks || [];
  let b = link && link.blockId ? S.blocks.find(x => x.id === link.blockId) : null;
  if (b) { Object.assign(b, { hdr, grid, merges, colw: tp.colw, rich: 1, head: 1 }); b.title = title; mirrorLegacy(b); }
  else {
    const id = 'b' + Date.now().toString(36);
    S.blocks.push({ id, type: 'table', rich: 1, head: 1, hdr, grid, st: {}, merges, colw: tp.colw, num: 1, fs: 100, rowh: 100, title: uniqueName(title), text: '', photos: [], scale: 100, cols: hdr.slice(), rows: grid.map(r => r.slice()) });
    if (link) link.blockId = id; openSet.add('b_' + id);
  }
  save(); hCapture(); renderAll();
  offerLandscape((tp.colw || []).reduce((a, b) => a + b, 0), (grid.length + 1) * 22);
  return grid.length;
}
async function rangePick(f, defTarget) {
  say('جاري تحميل مكتبة Excel ...'); if (!(await ensureLib('XLSX'))) return say('تعذر تحميل مكتبة Excel. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.', 'err');
  let wb, abuf; try { abuf = await f.arrayBuffer(); wb = XLSX.read(abuf, { type: 'array' }); } catch (e) { return say('تعذر قراءة الملف (تأكد أنه Excel/CSV سليم)', 'err'); }
  const b64 = b64enc(new Uint8Array(abuf));
  const old = document.getElementById('rpBox'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'rpBox';
  box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:10px';
  box.innerHTML = '<div style="background:#fffdf8;border-radius:12px;width:min(96vw,880px);max-height:94vh;overflow:auto;padding:16px;direction:rtl">'
    + '<div class="row" style="justify-content:space-between"><b style="font-size:16px">استيراد جزء من ملف Excel إلى صفحة</b><button class="sm red" id="rpX">×</button></div>'
    + '<div class="hint">الملف: <b>' + esc(f.name) + '</b> — اختر الورقة، ثم الجزء (كتلة مكتشفة أو نطاق يدوي)، ثم الصفحة التي يظهر فيها. الجدول المرتبط يحافظ على دمج الخلايا ويحذف الأعمدة والصفوف الفارغة ويأخذ عرض الأعمدة من الملف، وبعد الاستيراد تتحكم في حجمه (الخط وارتفاع الصفوف وعرض الأعمدة) من قسمه كأنك في Excel. يمكنك تكرار العملية لعدة أجزاء من نفس الملف.</div>'
    + '<div class="row"><label>الورقة (Sheet): <select id="rpSheet">' + wb.SheetNames.map((n, i) => '<option value="' + i + '">' + esc(n) + '</option>').join('') + '</select></label></div>'
    + '<div id="rpPrev" style="border:1px solid #d8c9ac;border-radius:8px;max-height:260px;overflow:auto;margin:8px 0;background:#fff"></div>'
    + '<b style="font-size:14px">الأجزاء المكتشفة في الورقة (اضغط جزءاً لاختياره):</b><div id="rpBlocks" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0"></div>'
    + '<div class="row"><label>أو نطاق يدوي: <input id="rpRange" placeholder="مثال B44:AM66" style="width:150px"></label></div>'
    + '<div class="row"><label>يظهر في صفحة: <select id="rpTarget">'
    + '<option value="newtable">صفحة جدول جديدة (جدول مرتبط: يحافظ على الدمج ويحذف الأعمدة الفارغة)</option><option value="mp">بيان العمالة والمعدات</option><option value="qty">الكميات المنفذة</option><option value="sup">التوريدات</option><option value="works">الأعمال المنفذة (بنود نصية)</option><option value="pages">صفحة نص حرة</option></select></label></div>'
    + '<div class="row"><label><input type="checkbox" id="rpLink"> حفظ كرابط: يُخزن الملف على جهازك ويُحدَّث هذا الجزء بضغطة "مزامنة" لاحقاً</label></div>'
    + '<div class="row"><button id="rpGo">استيراد الجزء المحدد</button><button class="dark" id="rpWhole">شيت العمالة كاملاً (تنسيقه الأصلي)</button><button class="dark" id="rpMap">جدول باختيار الأعمدة</button></div>'
    + '</div>';
  document.body.appendChild(box);
  const TGT = { mp: 'mp', qty: 'qty', sup: 'sup', works: 'works', pages: 'pages' };
  box.querySelector('#rpTarget').value = TGT[defTarget] || 'newtable';
  let grid = [], sel = null;
  const renderSheet = () => {
    const ws = wb.Sheets[wb.SheetNames[+box.querySelector('#rpSheet').value]];
    grid = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
    const blocks = detectBlocks(grid);
    const bl = box.querySelector('#rpBlocks');
    bl.innerHTML = blocks.map((b, i) => '<button class="sm" data-i="' + i + '" style="border:1px solid #b8a58c">' + esc(b.label || 'جزء') + ' <span style="color:#888;font-size:11px">(' + a1col(b.c1) + (b.r1 + 1) + ':' + a1col(b.c2) + (b.r2 + 1) + ')</span></button>').join('') || '<span class="hint">لا توجد أجزاء واضحة — استخدم النطاق اليدوي</span>';
    bl.querySelectorAll('button').forEach(bt => bt.onclick = () => { const b = blocks[+bt.dataset.i]; sel = { r1: b.r1, r2: b.r2, c1: b.c1, c2: b.c2 }; box.querySelector('#rpRange').value = a1col(b.c1) + (b.r1 + 1) + ':' + a1col(b.c2) + (b.r2 + 1); bl.querySelectorAll('button').forEach(x => x.style.background = ''); bt.style.background = '#cfe3cf'; prev(); });
    prev();
  };
  const prev = () => {
    const s = sel || { r1: 0, r2: Math.min(grid.length - 1, 60), c1: 0, c2: Math.min(20, (grid[0] || []).length - 1) };
    const r1 = Math.max(0, s.r1 - 2), r2 = Math.min(grid.length - 1, s.r2 + 2), c1 = Math.max(0, s.c1), c2 = Math.min(30, s.c2);
    let h = '<table style="border-collapse:collapse;font-size:11px">';
    for (let i = r1; i <= r2; i++) { h += '<tr>'; for (let j = c1; j <= c2; j++) { const v = String((grid[i] || [])[j] == null ? '' : (grid[i][j])); const inSel = sel && i >= sel.r1 && i <= sel.r2 && j >= sel.c1 && j <= sel.c2; h += '<td style="border:1px solid #e3dccb;padding:1px 4px;max-width:120px;overflow:hidden;white-space:nowrap;' + (inSel ? 'background:#dff0df' : '') + '">' + esc(v.slice(0, 24)) + '</td>'; } h += '</tr>'; }
    box.querySelector('#rpPrev').innerHTML = h + '</table>';
  };
  box.querySelector('#rpSheet').onchange = () => { sel = null; renderSheet(); };
  box.querySelector('#rpRange').oninput = () => { const s = parseA1(box.querySelector('#rpRange').value); if (s) { sel = s; prev(); } };
  box.querySelector('#rpX').onclick = () => box.remove();
  box.querySelector('#rpWhole').onclick = async () => { box.remove(); await importFile('sheet', new File([b64dec(b64)], f.name)); };
  box.querySelector('#rpMap').onclick = async () => { box.remove(); await openMapper(new File([b64dec(b64)], f.name), defTarget === 'qty' ? 'qty' : 'labor'); };
  box.querySelector('#rpGo').onclick = async () => {
    const s = parseA1(box.querySelector('#rpRange').value) || sel;
    if (!s) return toast('اختر جزءاً من القائمة أو اكتب نطاقاً يدوياً');
    try { _xlOrient = await sheetOrient(abuf, wb.SheetNames[+box.querySelector('#rpSheet').value]); } catch (e) { _xlOrient = null; }
    const target = box.querySelector('#rpTarget').value, linked = box.querySelector('#rpLink').checked;
    const link = linked ? { file: f.name, b64, sheet: wb.SheetNames[+box.querySelector('#rpSheet').value], sel: s, target } : null;
    const n = target === 'newtable' ? applyRichRange(rangeRich(wb, wb.SheetNames[+box.querySelector('#rpSheet').value], s), link) : applyRange(subGrid(grid, s), target, link);
    if (n) { if (link) { S.links = S.links || []; S.links.push(link); save(); } say('✔ تم استيراد الجزء (' + n + ' صف) إلى صفحته' + (linked ? ' وحُفظ كرابط للمزامنة' : '') + '. يمكنك استيراد جزء آخر من نفس الملف.', 'ok'); box.remove(); }
  };
  renderSheet();
}

/* ---------- paste from anywhere (Excel / Word / web) ---------- */
function pasteDlg(defTarget) {
  const old = document.getElementById('pdBox'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'pdBox';
  box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:10px';
  box.innerHTML = '<div style="background:#fffdf8;border-radius:12px;width:min(96vw,760px);max-height:94vh;overflow:auto;padding:16px;direction:rtl">'
    + '<div class="row" style="justify-content:space-between"><b style="font-size:16px">لصق من أي مكان (Excel / Word / صفحة ويب)</b><button class="sm red" id="pdX">×</button></div>'
    + '<div class="hint">انسخ من المصدر (جدول، نص منسق، قائمة، صور) والصق في المربع. يحافظ التطبيق على <b>البنية</b>: الجداول والخلايا المدموجة والعريض والقوائم والصور، ويحذف الأعمدة والصفوف الفارغة تلقائياً، ويعيد تنسيقها <b>بألوان وخطوط الموقع</b> (تتغير من الإعدادات ⚙️). عدّل النتيجة من قسمها في اللوحة، وحرّكها من ⇅ ترتيب الصفحات.</div>'
    + '<style>#pdTxt table{border-collapse:collapse;margin:4px 0}#pdTxt td,#pdTxt th{border:1px solid #cbbf9f;padding:3px 10px;font-size:14px;font-family:Tahoma,Arial;min-width:40px}#pdTxt{caret-color:#222}</style><div id="pdTxt" contenteditable="true" spellcheck="false" style="width:100%;min-height:180px;max-height:46vh;overflow:auto;border:1.5px solid #d8c9ac;border-radius:10px;background:#fff;padding:10px;direction:auto;box-sizing:border-box;font-size:14px"></div>'
    + '<div class="row"><label>اسم الصفحة: <input id="pdName" placeholder="مثال: بيان العمالة" style="width:240px"></label></div>'
    + '<div class="row"><label>يظهر بعد قسم: <select id="pdAfter"><option value="">قسم مستقل في آخر التقرير</option><option value="mp">بيان العمالة والمعدات</option><option value="qty">الكميات المنفذة</option><option value="sup">التوريدات</option><option value="works">الأعمال المنفذة</option><option value="pages">الصفحات الإضافية</option></select></label>'
    + '<label><input type="checkbox" id="pdHead" checked> الصف الأول عناوين أعمدة (للجداول)</label></div>'
    + '<div class="row"><button id="pdGo">إدراج ذكي بتنسيق الموقع</button></div>'
    + '</div>';
  document.body.appendChild(box);
  if (defTarget && box.querySelector('#pdAfter option[value="' + defTarget + '"]')) box.querySelector('#pdAfter').value = defTarget;
  { const ck = (typeof SLIDE_KEYS !== 'undefined' && typeof SEL !== 'undefined') ? SLIDE_KEYS[SEL] : null, cb = ck && ck.indexOf('b:') === 0 ? (S.blocks || []).find(x => 'b:' + x.id === ck) : null;
    if (cb && cb.type === 'table' && !(cb.rows || []).some(r => r.some(c => String(c).trim())) && !(cb.grid || []).some(r => r.some(c => String(c).trim()))) { const op = document.createElement('option'); op.value = '__fill:' + cb.id; op.textContent = 'في هذه الصفحة (' + (cb.title || 'الجدول الحالي') + ')'; const sl = box.querySelector('#pdAfter'); sl.insertBefore(op, sl.firstChild); if (!defTarget) sl.value = op.value; }
    if (cb && cb.type === 'canvas') { const op = document.createElement('option'); op.value = '__cur:' + cb.id; op.textContent = 'داخل هذه الصفحة (' + (cb.title || 'الصفحة الحالية') + ')'; const sl = box.querySelector('#pdAfter'); sl.insertBefore(op, sl.firstChild); if (!defTarget) sl.value = op.value; } }
  box.querySelector('#pdX').onclick = () => box.remove();
  box.querySelector('#pdGo').onclick = async () => {
    const zone = box.querySelector('#pdTxt');
    if (!zone.textContent.trim() && !zone.querySelector('img,table')) return toast('الصق المحتوى أولاً في المربع');
    const av = box.querySelector('#pdAfter').value;
    const n = av.indexOf('__cur:') === 0 ? await pasteIntoCanvas(zone, box.querySelector('#pdHead').checked, av.slice(6)) : await insertRich(zone, box.querySelector('#pdHead').checked, av, box.querySelector('#pdName').value.trim());
    if (n && av.indexOf('__cur:') === 0) { box.remove(); say('✔ تم لصق ' + n + ' عنصر داخل هذه الصفحة. اضغط عليه في المعاينة لتحريكه أو تغيير حجمه، واضغط عليه من القائمة لتعديل خلاياه.', 'ok'); }
    else if (n) { box.remove(); say('✔ تم اللصق: ' + n + ' قسم قابل للتعديل بتنسيق الموقع. عدّله من قسمه في اللوحة، وحرّكه من ⇅ ترتيب الصفحات.', 'ok'); }
  };
}
function parsePastedTable(txt) {
  const lines = txt.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
  if (!lines.length) return [];
  let rows = lines.map(l => l.split('\t'));
  if (rows.every(r => r.length === 1)) rows = lines.map(l => l.split(/\s{2,}|\|/).map(x => x.trim()));
  const n = Math.max.apply(null, rows.map(r => r.length));
  return rows.map(r => { while (r.length < n) r.push(''); return r.map(c => String(c == null ? '' : c).trim()); });
}
function insertPasted(txt, asTable, head, afterKey, name) {
  S.blocks = S.blocks || [];
  const id = 'b' + Date.now().toString(36);
  let b;
  if (asTable) {
    const rows = parsePastedTable(txt);
    if (!rows.length) { toast('لم يُقرأ أي صف من الملصوق'); return null; }
    let cols;
    if (head) { cols = rows[0].map((c, i) => String(c).trim() || ('عمود ' + (i + 1))); rows.shift(); }
    else cols = rows[0].map((c, i) => 'عمود ' + (i + 1));
    if (!rows.length) rows = [cols.map(() => '')];
    b = { id, type: 'table', title: uniqueName(name), text: '', cols, rows, photos: [], scale: 100, fs: 100 };
  } else {
    b = { id, type: 'photos', title: uniqueName(name), text: txt.trim(), cols: ['العمود 1', 'العمود 2', 'العمود 3'], rows: [['', '', '']], photos: [], scale: 100 };
  }
  S.blocks.push(b);
  const key = 'b:' + id, o = grpOrder().filter(k => k !== key);
  const ai = afterKey ? o.indexOf(afterKey) : -1;
  if (ai >= 0) o.splice(ai + 1, 0, key); else o.push(key);
  S.settings.order = o;
  save(); renderAll();
  return id;
}

/* ---------- rich paste: keep structure, restyle to site theme ---------- */
const isBold = el => { try { const w = parseInt(getComputedStyle(el).fontWeight, 10); return w >= 600 || isNaN(w) && /bold/.test(getComputedStyle(el).fontWeight); } catch (e) { return false; } };
function runsOf(el, st) {
  st = st || {}; const out = [];
  el.childNodes.forEach(n => {
    if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' '); if (t.trim()) out.push(Object.assign({ t }, st)); return; }
    if (n.nodeType !== 1) return;
    const tag = n.tagName, s = Object.assign({}, st);
    if (tag === 'BR') { out.push({ t: '\n' }); return; }
    if (tag === 'UL' || tag === 'OL') return;
    if (tag === 'B' || tag === 'STRONG' || isBold(n)) s.b = 1;
    if (tag === 'I' || tag === 'EM' || getComputedStyle(n).fontStyle === 'italic') s.i = 1;
    if (tag === 'U' || /underline/.test(getComputedStyle(n).textDecoration)) s.u = 1;
    if (tag === 'A' && n.href) s.link = n.href;
    if (/^H[1-6]$/.test(tag)) s.b = 1;
    out.push.apply(out, runsOf(n, s));
  });
  return out;
}
function mergeRuns(rs) { const o = []; rs.forEach(r => { const p = o[o.length - 1]; if (p && p.b === r.b && p.i === r.i && p.u === r.u && p.link === r.link) p.t += r.t; else o.push(Object.assign({}, r)); }); return o.filter(r => r.t && r.t.trim() || r.t === '\n'); }
function tablePart(tbl) {
  const rows = tbl.querySelectorAll('tr'), grid = [], st = {}, merges = [], colw = [];
  let nc = 0; const spans = [];
  rows.forEach((tr, r) => {
    grid[r] = grid[r] || []; let c = 0;
    const nextFree = () => { while (spans.some(s => r < s.r + s.rs && r >= s.r && c >= s.c && c < s.c + s.cs)) c++; };
    tr.querySelectorAll('td,th').forEach(td => {
      nextFree();
      const cs = +td.colSpan || 1, rs = +td.rowSpan || 1;
      grid[r][c] = td.textContent.replace(/\s+/g, ' ').trim();
      const o = {};
      if (td.tagName === 'TH' || td.querySelector('b,strong') || isBold(td)) o.b = 1;
      const al = getComputedStyle(td).textAlign; if (al === 'right' || al === 'left') o.al = al;
      if (Object.keys(o).length) st[r + ',' + c] = o;
      if (cs > 1 || rs > 1) { merges.push([r, c, rs, cs]); spans.push({ r, c, rs, cs }); }
      if (r === 0) for (let k = 0; k < cs; k++) colw.push(Math.max(20, Math.round(td.offsetWidth / cs)));
      c += cs; nc = Math.max(nc, c);
    });
  });
  const g2 = grid.map(r => { const o = []; for (let c = 0; c < nc; c++) o.push(r[c] == null ? '' : r[c]); return o; });
  while (colw.length < nc) colw.push(120);
  return tidyGrid(g2, st, merges, colw.slice(0, nc));
}
/* Collapse a pasted grid to its real content: drop columns/rows with no text
   (Excel spacer columns), shrink merges that span dropped cells, remap styles. */
function tidyGrid(grid, st, merges, colw) {
  const nr = grid.length, nc = grid.reduce((a, r) => Math.max(a, r.length), 0);
  if (!nr || !nc) return null;
  const keepC = []; for (let c = 0; c < nc; c++) { let has = false; for (let r = 0; r < nr; r++) if (String(grid[r][c] || '').trim() !== '') { has = true; break; } if (has) keepC.push(c); }
  const keepR = []; for (let r = 0; r < nr; r++) { if (grid[r].some(x => String(x || '').trim() !== '')) keepR.push(r); }
  if (!keepC.length || !keepR.length) return null;
  const cNew = {}, rNew = {}; keepC.forEach((c, i) => cNew[c] = i); keepR.forEach((r, i) => rNew[r] = i);
  const g2 = keepR.map(r => keepC.map(c => grid[r][c]));
  const st2 = {};
  Object.keys(st || {}).forEach(k => { const p = k.split(','), r = +p[0], c = +p[1]; if (rNew[r] != null && cNew[c] != null) st2[rNew[r] + ',' + cNew[c]] = st[k]; });
  const m2 = [];
  (merges || []).forEach(m => {
    const r0 = rNew[m[0]], c0 = cNew[m[1]];
    if (r0 == null || c0 == null) return;
    let rs = 0, cs = 0;
    for (let r = m[0]; r < m[0] + m[2]; r++) if (rNew[r] != null) rs++;
    for (let c = m[1]; c < m[1] + m[3]; c++) if (cNew[c] != null) cs++;
    if (rs > 0 && cs > 0 && (rs > 1 || cs > 1)) m2.push([r0, c0, rs, cs]);
  });
  let w2 = keepC.map(c => (colw || [])[c] || 120);
  if (keepC.length < nc * 0.7) { // widths were distorted by dropped spacers: re-derive from text length
    w2 = keepC.map((c, ci) => { let ml = 4; g2.forEach(r => { ml = Math.max(ml, String(r[ci] || '').length); }); return Math.max(40, Math.min(300, ml * 9)); });
  }
  return { t: 'table', grid: g2, st: st2, merges: m2, colw: w2 };
}
function walkBlocks(el, parts, listSt) {
  el.childNodes.forEach(n => {
    if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' '); if (t.trim()) curParas().push({ kind: 'p', runs: [{ t }] }); return; }
    if (n.nodeType !== 1) return;
    const tag = n.tagName;
    if (tag === 'TABLE') { const p = tablePart(n); if (p) parts.push(p); return; }
    if (tag === 'IMG') { const src = n.getAttribute('src') || ''; if (/^(data:|https?:|blob:)/.test(src)) curParas().push({ kind: 'img', src }); return; }
    if (tag === 'UL' || tag === 'OL') { n.querySelectorAll(':scope > li').forEach(li => walkLi(li, tag === 'UL' ? 'bullet' : 'num', 0)); return; }
    if (tag === 'BR') return;
    if (/^(P|H[1-6]|BLOCKQUOTE|PRE|DIV|SECTION|ARTICLE|FIGURE|HEADER|FOOTER|CENTER)$/.test(tag)) {
      if (n.querySelector('table,ul,ol,div,p,section')) { walkBlocks(n, parts); return; }
      const runs = mergeRuns(runsOf(n));
      if (runs.length || n.querySelector('img')) {
        if (n.querySelector('img')) { if (runs.length) curParas().push({ kind: /^H/.test(tag) ? 'h' : 'p', runs }); walkBlocks(n, parts); }
        else curParas().push({ kind: /^H[1-6]$/.test(tag) ? 'h' : 'p', runs });
      }
      return;
    }
    const runs = mergeRuns(runsOf(n));
    if (runs.length) curParas().push({ kind: 'p', runs });
  });
  function walkLi(li, kind, level) {
    const runs = mergeRuns(runsOf(li));
    if (runs.length) curParas().push({ kind, level, runs });
    li.querySelectorAll(':scope > ul, :scope > ol').forEach(sub => sub.querySelectorAll(':scope > li').forEach(l2 => walkLi(l2, sub.tagName === 'UL' ? 'bullet' : 'num', level + 1)));
  }
  function curParas() { let p = parts[parts.length - 1]; if (!p || p.t !== 'paras') { p = { t: 'paras', paras: [] }; parts.push(p); } return p.paras; }
}
async function blobImgsToData(zone) {
  const imgs = Array.from(zone.querySelectorAll('img')).filter(im => (im.getAttribute('src') || '').startsWith('blob:'));
  for (const im of imgs) {
    try { const b = await (await fetch(im.src)).blob(); const d = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); im.src = d; } catch (e) { im.remove(); }
  }
}
async function pasteIntoCanvas(zone, head, bid) {
  const b = cvBlk(bid); if (!b) { toast('لم أجد الصفحة'); return 0; }
  await blobImgsToData(zone); const parts = []; walkBlocks(zone, parts); b.objs = b.objs || []; let made = 0, last = null;
  if (!parts.length) { const txt = (zone.innerText || '').trim(); if (!txt) return 0; const rows = parsePastedTable(txt); if (rows.length && rows[0].length > 1) parts.push({ t: 'table', grid: rows }); else parts.push({ t: 'text', paras: [{ runs: [{ t: txt }] }] }); }
  let y = 0; b.objs.forEach(o => { y = Math.max(y, o.y + o.h); }); y = Math.min(0.62, y + 0.012);
  for (const p of parts) {
    if (p.t === 'table') {
      const rows = p.grid.map(r => r.map(c => c == null ? '' : String(c))); if (!rows.length) continue; const nc = Math.max.apply(null, rows.map(r => r.length)); rows.forEach(r => { while (r.length < nc) r.push(''); });
      const o = cvNew('table', 0), avail = Math.max(0.15, 0.975 - y), h = Math.min(avail, Math.max(0.08, rows.length * 0.05 + 0.01)), A = CVA(), sz = Math.max(10, Math.min(26, Math.floor(h * A.h / rows.length / 1.6)));
      Object.assign(o, { x: 0.03, y, w: 0.94, h, rows, size: sz }); b.objs.push(o); y += h + 0.012; made++; last = o;
    } else {
      const txt = (p.paras || []).map(q => q.kind === 'img' ? '' : (q.kind === 'bullet' ? '• ' : '') + (q.runs || []).map(r => r.t).join('')).filter(Boolean).join('\n'); if (!txt.trim()) continue;
      const o = cvNew('text', 0), h = Math.min(0.3, Math.max(0.06, 0.035 * (txt.split('\n').length + 1))); Object.assign(o, { x: 0.04, y, w: 0.92, h, size: 26, text: txt, fill: COL.grey }); b.objs.push(o); y += h + 0.012; made++; last = o;
    }
  }
  if (made) { cvAutoPhotos(b); CVSEL = { b: bid, id: last.id }; save(); renderAll(); }
  return made;
}
async function insertRich(zone, head, afterKey, name) {
  let fillId = null; if (afterKey && afterKey.indexOf('__fill:') === 0) { fillId = afterKey.slice(7); afterKey = ''; }
  await blobImgsToData(zone);
  const parts = []; walkBlocks(zone, parts);
  S.blocks = S.blocks || [];
  let made = 0;
  if (!parts.length) { // plain-text fallback
    const txt = zone.innerText || zone.textContent || '';
    if (!txt.trim()) { toast('لم يُقرأ أي محتوى'); return 0; }
    return insertPasted(txt, true, head, afterKey, name) ? 1 : 0;
  }
  const ids = []; let filled = 0;
  parts.forEach(p => {
    const id = 'b' + Date.now().toString(36) + (made++);
    let b;
    if (p.t === 'table') {
      let hdr, grid = p.grid, st = p.st, merges = p.merges;
      if (head) {
        hdr = grid[0].map((c, i) => c || ('عمود ' + (i + 1))); grid = grid.slice(1); if (!grid.length) grid = [hdr.map(() => '')];
        const ns = {}; Object.keys(st).forEach(k => { const pr = k.split(','), r = +pr[0] - 1; if (r >= 0) ns[r + ',' + pr[1]] = st[k]; }); st = ns;
        merges = merges.filter(m => m[0] > 0).map(m => [m[0] - 1, m[1], m[2], m[3]]);
      }
      else hdr = p.grid[0].map((c, i) => 'عمود ' + (i + 1));
      b = { id, type: 'table', rich: 1, head: head ? 1 : 0, hdr, grid, st, merges, colw: p.colw, num: 1, fs: 100, title: '', text: '', photos: [], scale: 100, cols: hdr.slice(), rows: grid.map(r => r.slice()) };
    } else {
      const plain = p.paras.map(q => q.kind === 'img' ? '' : (q.kind === 'bullet' ? '• ' : '') + (q.runs || []).map(r => r.t).join('')).filter(Boolean).join('\n');
      b = { id, type: 'photos', title: '', text: plain, paras: p.paras, cols: ['العمود 1'], rows: [['']], photos: [], scale: 100 };
    }
    const tb = fillId && p.t === 'table' ? (S.blocks || []).find(x => x.id === fillId) : null;
    if (tb) { fillId = null; Object.assign(tb, b, { id: tb.id, title: tb.title || uniqueName(name || 'جدول ملصوق') }); filled++; return; }
    b.title = uniqueName(name || (p.t === 'table' ? 'جدول ملصوق' : 'نص ملصوق'));
    S.blocks.push(b); ids.push(id);
  });
  if (filled && !ids.length) { save(); renderAll(); return filled; }
  const keys = ids.map(id => 'b:' + id); let o = grpOrder().filter(k => keys.indexOf(k) < 0);
  const ai = afterKey ? o.indexOf(afterKey) : -1;
  if (ai >= 0) o.splice.apply(o, [ai + 1, 0].concat(keys)); else o = o.concat(keys);
  S.settings.order = o;
  save(); renderAll();
  return ids.length;
}

/* ---------- rich table + paragraphs renderers (site theme) ---------- */
const tsS = () => { const t = S.settings.table = S.settings.table || {}; if (t.h == null) t.h = '#2b2b2b'; if (t.z === undefined) t.z = true; if (t.l == null) t.l = '#8a7f70'; return t; };
function tableStyleCard() {
  const t = tsS();
  return `<div class="card" style="border:2px solid #b8a58c"><b>🎨 نمط الجداول (كل جداول التقرير والملصوقات)</b><div class="row"><label>لون صف العناوين</label><input type="color" value="${t.h}" oninput="tsS().h=this.value;save();renderAll()"><label><input type="checkbox" ${t.z ? 'checked' : ''} onchange="tsS().z=this.checked;save();renderAll()"> تظليل صفوف بالتبادل</label></div><div class="row"><label>لون الخطوط</label><input type="color" value="${t.l}" oninput="tsS().l=this.value;save();renderAll()"></div><p class="hint">أي جدول تلصقه أو تضيفه يأخذ هذا النمط تلقائياً (خط Tahoma وألوان الموقع)، ويمكنك تخصيص كل جدول على حدة من قسمه.</p></div>`;
}
function mirrorLegacy(b) { b.cols = (b.hdr || []).slice(); b.rows = (b.grid || []).map(r => r.slice()); }
function rtSlides(b) {
  const sl = rtSlides0(b), k = Math.max(0.3, Math.min(1, (b.tww || 100) / 100)); if (k >= 0.995) return sl;
  const free = 1020 * (1 - k), shift = b.tal === 'l' ? free : b.tal === 'r' ? 0 : free / 2;
  sl.forEach(s => (s.els || []).forEach(e => { if (e.tc) { e.x = 1050 - (1050 - e.x) * k - shift; e.w *= k; } }));
  return sl;
}
function rtSlides0(b) {
  const W2 = pgW(), H2 = pgH(), num = b.num !== false, fz = Math.max(0.5, (b.fs || 100) / 100), th = tsS();
  const hdrFill = b.hdrFill || th.h, line = th.l;
  const grid = b.grid || [], merges = b.merges || [], st = b.st || {};
  const zOn = b.zeb != null ? b.zeb : th.z;
  const nc = Math.max(1, (b.hdr && b.hdr.length) || (grid[0] || []).length);
  const colw = []; for (let c = 0; c < nc; c++) colw.push((b.colw && b.colw[c]) || 1);
  const numW = num ? 60 : 0, tw = 1020 - numW, sum = colw.reduce((a, x) => a + x, 0) || 1;
  const px = colw.map(w => Math.max(30, Math.round(tw * w / sum)));
  const covered = {}; merges.forEach(m => { for (let r = m[0]; r < m[0] + m[2]; r++) for (let c = m[1]; c < m[1] + m[3]; c++) if (r !== m[0] || c !== m[1]) covered[r + ',' + c] = m; });
  const mg0 = {}; merges.forEach(m => mg0[m[0] + ',' + m[1]] = m);
  const rhG = Math.round(56 * fz * ((b.rowh || 100) / 100));
  const rhBase = r => Math.round(56 * fz * (((b.rowhs && b.rowhs[r]) || b.rowh || 100) / 100));
  const rhMemo = {}, rhFor = r => { if (rhMemo[r] != null) return rhMemo[r]; const base = rhBase(r); let need = 0; const gr0 = grid[r] || []; for (let c = 0; c < nc; c++) { const tx = String(gr0[c] == null ? '' : gr0[c]); if (!tx) continue; const aw = Math.max(10, px[c] - 14), z = Math.round(15 * fz); let ln = 0; tx.split('\n').forEach(seg => { ln += Math.max(1, Math.ceil(seg.length * z * 0.58 / aw)); }); need = Math.max(need, ln * z * 1.3 + 6); } return (rhMemo[r] = Math.min(Math.max(base, Math.round(need)), base * 4)); };
  const rhSum = (r, rs) => { let s = 0; for (let k = 0; k < rs; k++) s += rhFor(r + k); return s; };
  const rowsOf = []; if (b.head) rowsOf.push({ hdr: 1, cells: b.hdr || [] }); grid.forEach((r, i) => rowsOf.push({ r: i, cells: r }));
  // group rows into pages, never splitting a rowspan group
  const pages = []; let cur = [], h = 0; const maxH = (isLand() ? Hc() : H2) - 270 - 70;
  const rhOf = o => o.hdr ? rhG : rhFor(o.r);
  for (let i = 0; i < rowsOf.length; i++) {
    const o = rowsOf[i];
    if (o.r != null && mg0[o.r + ',0'] == null) { }
    let need = rhOf(o);
    // if a merge starts at this row, it needs rs rows
    let spanRows = 0; merges.forEach(m => { if (o.r != null && m[0] === o.r) spanRows = Math.max(spanRows, m[2]); });
    if (spanRows > 1) need = rhSum(o.r, spanRows);
    if (cur.length && h + need > maxH) { pages.push(cur); cur = []; h = 0; }
    cur.push(o); h += rhOf(o);
    if (spanRows > 1) { for (let k = 1; k < spanRows && i + 1 < rowsOf.length; k++) { i++; cur.push(rowsOf[i]); h += rhOf(rowsOf[i]); } }
  }
  if (cur.length) pages.push(cur);
  return pages.map((prows, pi) => {
    const s = { els: [] }; let y = 270;
    const ttl0 = String(b.title || ''); const ttl = ttl0.length > 120 ? ttl0.slice(0, 117) + '…' : ttl0;
    s.els.push(T(20, 150, W2 - 40, 90, ttl + (pages.length > 1 ? ' (' + (pi + 1) + ')' : ''), { size: ttl.length > 85 ? 26 : ttl.length > 45 ? 32 : 42, bold: true, bind: pi === 0 ? 'blocks.' + b.id + '.title' : null }));
    const drawCell = (r, c, txt, o) => {
      const m = mg0[r + ',' + c], rs = m ? m[2] : 1, cs = m ? m[3] : 1;
      let w = 0; for (let k = c; k < Math.min(nc, c + cs); k++) w += px[k];
      const x = 30 + 1020 - (numW + px.slice(0, c).reduce((a, v) => a + v, 0)) - w;
      const hh = rhSum(r, rs);
      const len = String(txt || '').length;
      let size = Math.round((len > 70 ? 14 : len > 36 ? 17 : 22) * fz);
      { const tx = String(txt || ''), aw = Math.max(10, w - 12); const fits = z => { let ln = 0; tx.split('\n').forEach(seg => { ln += Math.max(1, Math.ceil(seg.length * z * 0.58 / aw)); }); return ln * z * 1.3 <= hh - 4; }; while (size > 9 && !fits(size)) size--; }
      const e1 = R(x, y, w, hh, { fill: o.fill || '#fff', line }); e1.tc = 1; s.els.push(e1);
      const e2 = T(x + 4, y, w - 8, hh, txt, { size, bold: !!o.bold, color: o.color || '#222', align: o.al || 'center' }); if (o.i || o.u) e2.runs = [{ t: String(txt || ''), b: !!o.bold, i: !!o.i, u: !!o.u }]; e2.tc = 1; e2.cell = JSON.stringify([b.id, r, c]); s.els.push(e2);
    };
    prows.forEach((o, ri) => {
      if (o.hdr) {
        let x = 30 + 1020;
        if (num) { x -= numW; const e1 = R(x, y, numW, rhG, { fill: hdrFill, line }); e1.tc = 1; s.els.push(e1); const e2 = T(x, y, numW, rhG, 'م', { size: Math.round(22 * fz), bold: true, color: isDark(hdrFill) ? '#fff' : '#222' }); e2.tc = 1; s.els.push(e2); }
        for (let c = 0; c < nc; c++) { const w = px[c]; x -= w; const e1 = R(x, y, w, rhG, { fill: hdrFill, line }); e1.tc = 1; s.els.push(e1); const e2 = T(x + 4, y, w - 8, rhG, (b.hdr || [])[c] || '', { size: Math.round(22 * fz), bold: true, color: isDark(hdrFill) ? '#fff' : '#222' }); e2.tc = 1; e2.cell = JSON.stringify([b.id, -1, c]); s.els.push(e2); }
        y += rhG; return;
      }
      const r = o.r, bodyIdx = r;
      if (num) {
        const x = 30 + 1020 - numW;
        const e1 = R(x, y, numW, rhFor(r), { fill: bodyIdx % 2 && zOn ? '#f3f1ed' : '#fff', line }); e1.tc = 1; s.els.push(e1);
        const e2 = T(x, y, numW, rhFor(r), String(r + 1), { size: Math.round(20 * fz), color: '#222' }); e2.tc = 1; s.els.push(e2);
      }
      for (let c = 0; c < nc; c++) {
        if (covered[r + ',' + c]) continue;
        const cs = st[r + ',' + c] || {};
        drawCell(r, c, grid[r][c], { fill: cs.fill || (bodyIdx % 2 && zOn ? '#f3f1ed' : '#fff'), bold: cs.b, i: cs.i, u: cs.u, al: cs.al, color: cs.fill && isDark(cs.fill) ? '#fff' : '#222' });
      }
      y += rhFor(r);
    });
    headerEls(s); return s;
  });
}

function paraRunsEl(x, y, w, h, p, o) {
  const plain = (p.runs || []).map(r => r.t).join('');
  const e = T(x, y, w, h, plain.replace(/\n/g, ' '), o);
  const rs = (p.runs || []).filter(r => r.t !== '\n');
  if (rs.some(r => r.b || r.i || r.u || r.link) && !(rs.every(r => r.b) && o.bold)) e.runs = rs.map(r => ({ t: r.t, b: r.b, i: r.i, u: r.u, link: r.link }));
  return e;
}
function rtParasSlides(b) {
  const W2 = pgW(), H2 = pgH(), out = [];
  let s = null, y = 270, pg = 0;
  const start = () => { s = { els: [] }; const t0 = String(b.title || ''); const t1 = t0.length > 120 ? t0.slice(0, 117) + '…' : t0; s.els.push(T(20, 150, W2 - 40, 90, t1 + (pg ? ' (تابع)' : ''), { size: t1.length > 85 ? 26 : t1.length > 45 ? 32 : 42, bold: true, bind: pg ? null : 'blocks.' + b.id + '.title' })); y = 270; };
  const close = () => { headerEls(s); out.push(s); pg++; };
  start();
  const ensure = h => { if (y + h > H2 - 90) { close(); start(); } };
  let numC = [];
  (b.paras || []).forEach(p => {
    if (p.kind === 'img') {
      const d = dimsOf(p.src), w = Math.min(860, W2 - 220), h = Math.min(Math.round(w * d.h / d.w), 520);
      ensure(h + 20); s.els.push(I((W2 - w) / 2, y + 10, w, h, p.src, { fit: 'contain', r: 12 })); y += h + 24; return;
    }
    if (p.kind === 'h') { ensure(80); s.els.push(paraRunsEl(60, y, W2 - 120, 64, p, { size: 34, bold: true, align: 'right' })); y += 76; return; }
    const lvl = p.level || 0;
    let prefix = '';
    if (p.kind === 'bullet') prefix = '•  ';
    else if (p.kind === 'num') { numC[lvl] = (numC[lvl] || 0) + 1; for (let k = lvl + 1; k < numC.length; k++) numC[k] = 0; prefix = numC[lvl] + '.  '; }
    else numC = [];
    const q = p.kind === 'p' ? p : Object.assign({}, p, { runs: [{ t: prefix }].concat(p.runs || []) });
    const size = 26, lh = Math.round(size * 1.9);
    ensure(lh + 8);
    s.els.push(paraRunsEl(60 + lvl * 46, y, W2 - 120 - lvl * 46, lh, q, { size, align: p.al || 'right', valign: 'top' }));
    y += lh + 6;
  });
  close();
  return out;
}

function rtWord(b, X) {
  const D = X.D, th = tsS(), out = [X.para(b.title || '', { bold: true, size: 36, brk: true })];
  const grid = b.grid || [], merges = b.merges || [], st = b.st || {}, num = b.num !== false;
  const nc = Math.max(1, (b.hdr && b.hdr.length) || (grid[0] || []).length);
  const colw = []; for (let c = 0; c < nc; c++) colw.push((b.colw && b.colw[c]) || 1);
  const numW = num ? 8 : 0, sum = colw.reduce((a, x) => a + x, 0) || 1;
  const wp = colw.map(w => Math.max(3, Math.round((100 - numW) * w / sum)));
  const hx = c => (c || '').replace('#', '');
  const hdrFill = hx(b.hdrFill || th.h), hdrTxt = isDark(b.hdrFill || th.h) ? 'FFFFFF' : '222222';
  const covered = {}, mg0 = {};
  merges.forEach(m => { mg0[m[0] + ',' + m[1]] = m; for (let r = m[0]; r < m[0] + m[2]; r++) for (let c = m[1]; c < m[1] + m[3]; c++) if (r !== m[0] || c !== m[1]) covered[r + ',' + c] = 1; });
  const fsz = Math.max(14, Math.min(22, Math.round(220 / (nc + (num ? 1 : 0))))), fpc = Math.max(12, Math.round(fsz * (b.fs || 100) / 100));
  const mk = (txt, o) => new D.TableCell({ borders: X.borders, width: { size: o.w, type: D.WidthType.PERCENTAGE }, columnSpan: o.cs > 1 ? o.cs : undefined, rowSpan: o.rs > 1 ? o.rs : undefined, shading: o.fill ? { type: D.ShadingType.CLEAR, fill: hx(o.fill), color: 'auto' } : undefined, verticalAlign: D.VerticalAlign.CENTER, children: [X.para(txt, { bold: !!o.bold, size: fpc, before: 20, after: 20, color: o.color })] });
  const rows = [];
  if (b.head) {
    const cells = [];
    if (num) cells.push(mk('م', { w: numW, fill: hdrFill, bold: true, color: hdrTxt }));
    for (let c = 0; c < nc; c++) cells.push(mk((b.hdr || [])[c] || '', { w: wp[c], fill: hdrFill, bold: true, color: hdrTxt }));
    rows.push(new D.TableRow({ tableHeader: true, children: cells }));
  }
  grid.forEach((gr, r) => {
    const cells = [];
    const zebra = (b.zeb != null ? b.zeb : th.z) && r % 2 ? 'F3F1ED' : undefined;
    if (num) cells.push(mk(String(r + 1), { w: numW, fill: zebra }));
    for (let c = 0; c < nc; c++) {
      if (covered[r + ',' + c]) continue;
      const m = mg0[r + ',' + c], cs = m ? m[3] : 1, rs = m ? m[2] : 1;
      const cc = st[r + ',' + c] || {};
      let w = 0; for (let k = c; k < Math.min(nc, c + cs); k++) w += wp[k];
      cells.push(mk(gr[c] == null ? '' : String(gr[c]), { w, cs, rs, fill: cc.fill ? hx(cc.fill) : zebra, bold: cc.b, color: cc.fill && isDark(cc.fill) ? 'FFFFFF' : undefined }));
    }
    rows.push(new D.TableRow({ cantSplit: true, children: cells }));
  });
  out.push(new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, rows }));
  return out;
}
async function rtParasWord(b, X) {
  const D = X.D, out = [X.para(b.title || '', { bold: true, size: 36, brk: true })];
  const mkRuns = runs => (runs || []).filter(r => r.t !== '\n').map(r => {
    const o = { text: String(r.t || ''), font: 'Tahoma', rightToLeft: true, size: 26, bold: !!r.b, italics: !!r.i, underline: r.u ? {} : undefined };
    if (r.link && D.ExternalHyperlink) return new D.ExternalHyperlink({ link: r.link, children: [new D.TextRun(o)] });
    return new D.TextRun(o);
  });
  let numC = [];
  for (const p of (b.paras || [])) {
    if (p.kind === 'img') { const r = await X.pic(p.src, 520, 380); if (r) out.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [r] })); continue; }
    if (p.kind === 'h') { out.push(X.para((p.runs || []).map(r => r.t).join(''), { bold: true, size: 32, align: D.AlignmentType.RIGHT })); numC = []; continue; }
    const lvl = p.level || 0;
    let prefix = '';
    if (p.kind === 'bullet') prefix = '•  ';
    else if (p.kind === 'num') { numC[lvl] = (numC[lvl] || 0) + 1; for (let k = lvl + 1; k < numC.length; k++) numC[k] = 0; prefix = numC[lvl] + '.  '; }
    else numC = [];
    out.push(new D.Paragraph({ bidirectional: true, alignment: D.AlignmentType.RIGHT, spacing: { before: 40, after: 40 }, indent: { right: lvl * 360 }, children: mkRuns([{ t: prefix }].concat(p.runs || [])) }));
  }
  return out;
}

/* ---------- table controls (block editor UI) ---------- */
let TCSEL = { id: '', a: null, b: null };
function tcRange() { if (window.__tcg) return window.__tcg; const a = TCSEL.a, b2 = TCSEL.b || TCSEL.a; if (!a) return null; return { r1: Math.min(a.r, b2.r), c1: Math.min(a.c, b2.c), r2: Math.max(a.r, b2.r), c2: Math.max(a.c, b2.c) }; }
function tcInSel(r, c) { const g = tcRange(); return g && r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2; }
function tcDown(i, r, c, ev) { const b = S.blocks[i]; if (!TCSEL.id || TCSEL.id !== b.id || !ev.shiftKey) { TCSEL = { id: b.id, a: { r, c }, b: { r, c } }; } else TCSEL.b = { r, c }; paintSel(i); }
function tcOver(i, r, c, ev) { if (TCSEL.a && TCSEL.id === (S.blocks[i] || {}).id && (ev.buttons & 1)) { TCSEL.b = { r, c }; paintSel(i); } }
function paintSel(i) { document.querySelectorAll('#tcg' + i + ' td').forEach(td => { const r = +td.dataset.r, c = +td.dataset.c; td.classList.toggle('tcsel', tcInSel(r, c)); }); }
function tcEdit(i, r, c, v) { const b = S.blocks[i]; if (r < 0) b.hdr[c] = v; else b.grid[r][c] = v; mirrorLegacy(b); save(); renderPreview(); }
function tcPaste(ev, i, r, c) {
  const t = (ev.clipboardData || window.clipboardData).getData('text/plain');
  if (!/\t|\n/.test(t || '')) return;
  ev.preventDefault();
  const b = S.blocks[i], rows = parsePastedTable(t);
  if (!rows.length) return;
  const needR = r + rows.length, needC = c + Math.max.apply(null, rows.map(x => x.length));
  while (b.grid.length < needR) b.grid.push(Array(b.hdr.length).fill(''));
  while (b.hdr.length < needC) { b.hdr.push('عمود ' + (b.hdr.length + 1)); b.grid.forEach(gr => gr.push('')); b.colw.push(1); }
  b.merges = (b.merges || []).filter(m => !(m[0] < needR && m[0] + m[2] > r && m[1] < needC && m[1] + m[3] > c));
  rows.forEach((rr, k) => rr.forEach((v, j) => { b.grid[r + k][c + j] = v; }));
  mirrorLegacy(b); save(); renderAll(); toast('تم لصق ' + rows.length + ' صف في الجدول');
}
function tableCtl(b, i) {
  if (!b.rich) {
    return `<div class="hint">جدول أساسي. حوّله لجدول متقدم لتحصل على: دمج خلايا، تنسيق خلايا، ترقيم، والتحكم الكامل.</div><button onclick="tcConvert(${i})">⬆ تحويل لجدول متقدم</button>` + legacyTableCtl(b, i);
  }
  ensureRich(b);
  const th = tsS();
  const nc = b.hdr.length;
  const covered = {}, mg0 = {};
  (b.merges || []).forEach(m => { mg0[m[0] + ',' + m[1]] = m; for (let r = m[0]; r < m[0] + m[2]; r++) for (let c = m[1]; c < m[1] + m[3]; c++) if (r !== m[0] || c !== m[1]) covered[r + ',' + c] = 1; });
  const cellIn = (r, c, v) => `<input style="width:100%;min-width:54px;border:0;background:transparent;text-align:center;font:inherit" value="${esc(v)}" oninput="tcEdit(${i},${r},${c},this.value)" onpaste="tcPaste(event,${i},${r},${c})">`;
  let rowsH = '';
  if (b.head) {
    rowsH += '<tr style="background:#e6e1d9;font-weight:700">' + b.hdr.map((h, c) => `<td data-r="-1" data-c="${c}" style="border:1px solid #c9bda8;padding:2px">${cellIn(-1, c, h)}</td>`).join('') + '</tr>';
    rowsH += '<tr>' + b.hdr.map((h, c) => `<td style="border:1px solid #e0d8c8;padding:0"><input type="number" min="1" max="12" title="عرض العمود (وزن نسبي)" style="width:100%;border:0;background:#faf7ef;text-align:center;font-size:11px" value="${(b.colw || [])[c] || 1}" onchange="S.blocks[${i}].colw[${c}]=Math.max(1,+this.value||1);save();renderPreview()"></td>`).join('') + '</tr>';
  }
  b.grid.forEach((gr, r) => {
    rowsH += '<tr>';
    for (let c = 0; c < nc; c++) {
      if (covered[r + ',' + c]) continue;
      const m = mg0[r + ',' + c], cs = m ? m[3] : 1, rs = m ? m[2] : 1, cc = (b.st || {})[r + ',' + c] || {};
      rowsH += `<td data-r="${r}" data-c="${c}" ${cs > 1 ? `colspan="${cs}"` : ''} ${rs > 1 ? `rowspan="${rs}"` : ''} style="border:1px solid #c9bda8;padding:2px;${cc.fill ? `background:${cc.fill};` : ''}${cc.b ? 'font-weight:700;' : ''}${cc.al ? `text-align:${cc.al};` : ''}" onmousedown="tcDown(${i},${r},${c},event)" onmouseenter="tcOver(${i},${r},${c},event)">${cellIn(r, c, gr[c])}</td>`;
    }
    rowsH += '</tr>';
  });
  const bar1 = `<div class="row" style="flex-wrap:wrap;gap:4px"><button class="sm" onclick="tcInsRow(${i},0)" title="إدراج صف فوق المحدد">+صف ↑</button><button class="sm" onclick="tcInsRow(${i},1)">+صف ↓</button><button class="sm red" onclick="tcDelRow(${i})">−صف</button><button class="sm" onclick="tcInsCol(${i},0)">+عمود ←</button><button class="sm" onclick="tcInsCol(${i},1)">+عمود →</button><button class="sm red" onclick="tcDelCol(${i})">−عمود</button><button class="sm dark" onclick="tcMerge(${i})">⛶ دمج</button><button class="sm dark" onclick="tcUnmerge(${i})">فك دمج</button></div>`;
  const bar2 = `<div class="row" style="flex-wrap:wrap;gap:4px;align-items:center"><button class="sm" onclick="tcBold(${i})"><b>عريض</b></button><button class="sm" onclick="tcAlign(${i},'right')">يمين</button><button class="sm" onclick="tcAlign(${i},'center')">وسط</button><button class="sm" onclick="tcAlign(${i},'left')">يسار</button><label class="sm" style="display:flex;align-items:center;gap:4px">لون خلية <input type="color" onchange="tcFill(${i},this.value)"></label><button class="sm" onclick="tcFill(${i},'')">بدون لون</button></div>`;
  const opts = `<div class="row" style="flex-wrap:wrap;gap:10px"><label><input type="checkbox" ${b.head ? 'checked' : ''} onchange="S.blocks[${i}].head=this.checked?1:0;save();renderAll()"> صف عناوين</label><label><input type="checkbox" ${b.num !== false ? 'checked' : ''} onchange="S.blocks[${i}].num=this.checked?1:false;save();renderAll()"> ترقيم الصفوف (م)</label><label><input type="checkbox" ${(b.zeb != null ? b.zeb : th.z) ? 'checked' : ''} onchange="S.blocks[${i}].zeb=this.checked;save();renderAll()"> تظليل بالتبادل</label><label>لون العناوين <input type="color" value="${b.hdrFill || th.h}" onchange="S.blocks[${i}].hdrFill=this.value;save();renderAll()"></label></div>`;
  return `<style>.tcsel{outline:2.5px solid #2a7de1 !important;outline-offset:-2px}</style>` + rngU('blocks.' + i + '.fs', b.fs || 100, 60, 160, 'حجم خط الجدول', '%') + rngU('blocks.' + i + '.tww', b.tww || 100, 30, 100, 'عرض الجدول (تصغير/تكبير)', '%') + `<div class="row"><label>مكان الجدول: <select onchange="S.blocks[${i}].tal=this.value;save();renderAll()"><option value="c" ${(b.tal||'c')==='c'?'selected':''}>وسط</option><option value="r" ${b.tal==='r'?'selected':''}>يمين</option><option value="l" ${b.tal==='l'?'selected':''}>يسار</option></select></label></div>` + rngU('blocks.' + i + '.rowh', b.rowh || 100, 50, 250, 'ارتفاع الصفوف', '%') + opts + bar1 + bar2 + `<div style="overflow:auto;max-height:50vh;border:1px solid #e0d8c8;border-radius:8px"><table id="tcg${i}" style="border-collapse:collapse;width:100%;direction:rtl;font-size:13px;user-select:none">${rowsH}</table></div><p class="hint">حدّد خلية أو اسحب لتحديد مدى (أو Shift+ضغطة)، ثم استخدم الأزرار. الصق خلايا Excel داخل أي خلية فتتوزع تلقائياً. الألوان الافتراضية من ⚙️ نمط الجداول.</p>`;
}
function ensureRich(b) { b.hdr = b.hdr && b.hdr.length ? b.hdr : ['عمود 1']; b.grid = b.grid && b.grid.length ? b.grid : [b.hdr.map(() => '')]; b.grid.forEach(r => { while (r.length < b.hdr.length) r.push(''); }); b.st = b.st || {}; b.merges = b.merges || []; b.colw = b.colw && b.colw.length >= b.hdr.length ? b.colw : b.hdr.map((c, k) => (b.colw || [])[k] || 1); }
function tcConvert(i) { const b = S.blocks[i]; b.rich = 1; b.head = 1; b.hdr = (b.cols || []).slice(); b.grid = (b.rows || []).map(r => r.slice()); b.num = 1; b.st = {}; b.merges = []; b.colw = b.hdr.map(() => 1); ensureRich(b); save(); renderAll(); toast('تم التحويل لجدول متقدم'); }
function legacyTableCtl(b, i) {
  return `<label>الأعمدة</label>` + b.cols.map((c, k) => `<div class="row">${inp(`blocks.${i}.cols.${k}`, c, 'اسم العمود')}<button class="sm red" onclick="blkCol(${i},${k},-1)">×</button></div>`).join('') + `<button class="sm" onclick="blkCol(${i},0,1)">+ عمود</button><label>الصفوف</label>` + b.rows.map((r, ri) => `<div class="card"><div class="row">${b.cols.map((c, k) => inp(`blocks.${i}.rows.${ri}.${k}`, r[k], c)).join('')}<button class="sm red" onclick="del('blocks.${i}.rows',${ri})">×</button></div></div>`).join('') + `<button onclick="S.blocks[${i}].rows.push(S.blocks[${i}].cols.map(()=>''));save();renderAll()">+ إضافة صف</button>`;
}
function parasCtl(b, i) {
  return `<div class="hint">هذا القسم نص منسق (عناوين وقوائم وصور) بتنسيق الموقع. لتعديله كنص عادي اضغط الزر (سيفقد التنسيق الجزئي لكن يبقى النص والصور).</div><button class="sm" onclick="delete S.blocks[${i}].paras;save();renderAll()">تحرير كنص عادي</button>`;
}

function tcStShift(b, rAt, cAt) { const ns = {}; Object.keys(b.st).forEach(k => { const p = k.split(','); let r = +p[0], c = +p[1]; if (rAt != null && r >= rAt) r++; if (cAt != null && c >= cAt) c++; ns[r + ',' + c] = b.st[k]; }); b.st = ns; }
function tcStDel(b, r1, r2, c1, c2) { const ns = {}; Object.keys(b.st).forEach(k => { const p = k.split(','); let r = +p[0], c = +p[1]; if (r1 != null && r >= r1 && r <= r2) return; if (c1 != null && c >= c1 && c <= c2) return; if (r1 != null && r > r2) r -= (r2 - r1 + 1); if (c1 != null && c > c2) c -= (c2 - c1 + 1); ns[r + ',' + c] = b.st[k]; }); b.st = ns; }
function tcInsRow(i, after) { const b = S.blocks[i], g = tcRange() || { r1: 0, r2: 0 }, at = after ? g.r2 + 1 : g.r1; b.grid.splice(at, 0, Array(b.hdr.length).fill('')); (b.merges || []).forEach(m => { if (m[0] >= at) m[0]++; else if (at > m[0] && at < m[0] + m[2]) m[2]++; }); tcStShift(b, at, null); mirrorLegacy(b); save(); renderAll(); }
function tcDelRow(i) { const b = S.blocks[i], g = tcRange(); if (!g) return toast('حدد صفاً أولاً'); if (b.grid.length - (g.r2 - g.r1 + 1) < 1) return toast('يجب أن يبقى صف واحد'); b.grid.splice(g.r1, g.r2 - g.r1 + 1); b.merges = (b.merges || []).filter(m => !(m[0] >= g.r1 && m[0] <= g.r2)); b.merges.forEach(m => { if (m[0] > g.r2) m[0] -= (g.r2 - g.r1 + 1); else if (m[0] + m[2] - 1 > g.r2) m[2] = g.r1 - m[0] + 0 + Math.max(1, m[0] + m[2] - 1 - g.r2); }); b.merges = b.merges.filter(m => m[2] >= 1); tcStDel(b, g.r1, g.r2, null, null); mirrorLegacy(b); save(); renderAll(); }
function tcInsCol(i, after) { const b = S.blocks[i], g = tcRange() || { c1: 0, c2: 0 }, at = after ? g.c2 + 1 : g.c1; b.hdr.splice(at, 0, 'عمود ' + (b.hdr.length + 1)); b.grid.forEach(r => r.splice(at, 0, '')); b.colw.splice(at, 0, 1); (b.merges || []).forEach(m => { if (m[1] >= at) m[1]++; else if (at > m[1] && at < m[1] + m[3]) m[3]++; }); tcStShift(b, null, at); mirrorLegacy(b); save(); renderAll(); }
function tcDelCol(i) { const b = S.blocks[i], g = tcRange(); if (!g) return toast('حدد عموداً أولاً'); if (b.hdr.length - (g.c2 - g.c1 + 1) < 1) return toast('يجب أن يبقى عمود واحد'); b.hdr.splice(g.c1, g.c2 - g.c1 + 1); b.grid.forEach(r => r.splice(g.c1, g.c2 - g.c1 + 1)); b.colw.splice(g.c1, g.c2 - g.c1 + 1); b.merges = (b.merges || []).filter(m => !(m[1] >= g.c1 && m[1] <= g.c2)); b.merges.forEach(m => { if (m[1] > g.c2) m[1] -= (g.c2 - g.c1 + 1); else if (m[1] + m[3] - 1 > g.c2) m[3] = Math.max(1, m[3] - (g.c2 - g.c1 + 1)); }); b.merges = b.merges.filter(m => m[3] >= 1); tcStDel(b, null, null, g.c1, g.c2); mirrorLegacy(b); save(); renderAll(); }
function tcMerge(i) { const b = S.blocks[i], g = tcRange(); if (!g || (g.r1 === g.r2 && g.c1 === g.c2)) return toast('حدد مدى خلايا (اسحب أو Shift+ضغطة)'); b.merges = (b.merges || []).filter(m => !(m[0] < g.r2 + 1 && m[0] + m[2] > g.r1 && m[1] < g.c2 + 1 && m[1] + m[3] > g.c1)); for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { if (r !== g.r1 || c !== g.c1) b.grid[r][c] = ''; delete b.st[r + ',' + c]; } b.merges.push([g.r1, g.c1, g.r2 - g.r1 + 1, g.c2 - g.c1 + 1]); mirrorLegacy(b); save(); renderAll(); }
function tcUnmerge(i) { const b = S.blocks[i], g = tcRange(); if (!g) return toast('حدد الخلية المدموجة'); b.merges = (b.merges || []).filter(m => !(m[0] < g.r2 + 1 && m[0] + m[2] > g.r1 && m[1] < g.c2 + 1 && m[1] + m[3] > g.c1)); save(); renderAll(); }
function tcEachAnchor(b, fn) { const g = tcRange(); if (!g) return toast('حدد خلايا أولاً'); const cov = {}; (b.merges || []).forEach(m => { for (let r = m[0]; r < m[0] + m[2]; r++) for (let c = m[1]; c < m[1] + m[3]; c++) if (r !== m[0] || c !== m[1]) cov[r + ',' + c] = 1; }); for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { if (cov[r + ',' + c]) continue; const k = r + ',' + c; b.st[k] = b.st[k] || {}; fn(b.st[k], k); if (!Object.keys(b.st[k]).length) delete b.st[k]; } save(); renderAll(); }
function tcBold(i) { const b = S.blocks[i]; tcEachAnchor(b, s => { if (s.b) delete s.b; else s.b = 1; }); }
function tcItal(i) { const b = S.blocks[i]; tcEachAnchor(b, s => { if (s.i) delete s.i; else s.i = 1; }); }
function tcUnd(i) { const b = S.blocks[i]; tcEachAnchor(b, s => { if (s.u) delete s.u; else s.u = 1; }); }
function tcRowH(i) { const b = S.blocks[i]; const g = tcRange(); if (!g) return toast('حدد صفاً أولاً'); const cur = (b.rowhs && b.rowhs[g.r1]) || b.rowh || 100; const v = prompt('ارتفاع الصف % (50 – 250):', cur); if (v == null) return; b.rowhs = b.rowhs || {}; for (let r = g.r1; r <= g.r2; r++) b.rowhs[r] = Math.max(50, Math.min(250, parseInt(v, 10) || 100)); save(); renderAll(); }
function tcAlign(i, al) { const b = S.blocks[i]; tcEachAnchor(b, s => { if (al === 'center') delete s.al; else s.al = al; }); }
function tcFill(i, fill) { const b = S.blocks[i]; tcEachAnchor(b, s => { if (fill) s.fill = fill; else delete s.fill; }); }

/* ---------- slim right-side icon rail: page controls ---------- */
function mountRail() {
  if (window.RIBBON) return;
  if (document.getElementById('pgRail')) return;
  const rail = document.createElement('div'); rail.id = 'pgRail';
  rail.style.cssText = 'position:fixed;top:50%;transform:translateY(-50%);z-index:9000;display:flex;flex-direction:column;gap:8px;background:rgba(255,253,248,.96);border:1px solid #d8c9ac;border-radius:14px;padding:8px 6px;box-shadow:0 4px 14px rgba(0,0,0,.15)';
  const place = () => { const ed = document.getElementById('editor'); const w = ed ? ed.offsetWidth : 0; rail.style.right = (w + 8) + 'px'; if (railImport.box) railImport.box.style.right = (w + 62) + 'px'; };
  place(); window.addEventListener('resize', place); setTimeout(place, 800);
  const mk = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = icon; b.title = label; b.setAttribute('aria-label', label); b.style.cssText = 'width:44px;height:44px;border:1px solid #d8c9ac;border-radius:10px;background:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center'; b.onmouseenter = () => b.style.background = '#f6f1e7'; b.onmouseleave = () => b.style.background = '#fff'; b.onclick = fn; rail.appendChild(b); };
  const openSec = id => { openSet.add(id); renderEditor(); setTimeout(() => { const d = document.querySelector('details[data-id="' + id + '"]'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 60); };
  mk('➕', 'صفحة جديدة', () => { const nm = prompt('اسم الصفحة الجديدة (يظهر في الفهرس وقائمة الصفحات):', ''); if (nm === null) return; S.pages = S.pages || []; S.pages.push({ title: uniqueName(nm), text: '', photos: [], scale: 100 }); save(); renderAll(); openSec('s5'); toast('أُضيفت صفحة جديدة في قسم الصفحات الإضافية'); });
  mk('🎨', 'تنسيق الصفحة (ورقة/هوامش/شعارات)', () => openSec('sp'));
  mk('⚙️', 'إعدادات الموقع (الخطوط والألوان والهوامش ونمط الجداول)', () => { openSet.add('sp'); openSet.add('s1'); renderEditor(); setTimeout(() => { const d = document.querySelector('details[data-id="sp"]'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 60); });
  mk('⇅', 'ترتيب الصفحات', () => openSec('so'));
  mk('⬇️', 'استيراد لهذه الصفحة', () => railImport());
  mk('📋', 'لصق من الحافظة (Excel / Word / ويب)', () => pasteDlg(''));
  mk('ℹ️', 'دليل مدخلات الصفحات', () => say('كل صفحة في التقرير تُنتج من مدخل واضح:\n\n• بيان العمالة والمعدات: استيراد Excel/CSV أو PPTX/Word (تختار الورقة والجزء)، أو تعديل مباشر من المعاينة.\n• الكميات: استيراد ملف أو بنود يدوية.\n• التوريدات: استيراد من PPTX/Word أو مادة + مورد + صور.\n• الأعمال المنفذة: استيراد من PPTX/Word أو يدوي + صور.\n• صفحات حرة: عنوان + نص + صور.\n• منحنى / رسم بياني وجداول مخصصة: من قسم "ترتيب الصفحات" ← إضافة قسم.\n\nمن زر ⬇️ هنا تستورد مباشرة للصفحة التي تريدها.', 'ok'));
  document.body.appendChild(rail);
}
function railImport() {
  const old = document.getElementById('riBox'); if (old) { old.remove(); return; }
  const box = document.createElement('div'); box.id = 'riBox';
  box.style.cssText = 'position:fixed;top:50%;right:' + ((document.getElementById('editor')||{offsetWidth:0}).offsetWidth + 62) + 'px;transform:translateY(-50%);z-index:9001;background:#fffdf8;border:1px solid #d8c9ac;border-radius:12px;padding:12px;box-shadow:0 6px 20px rgba(0,0,0,.25);width:230px;direction:rtl';
  box.innerHTML = '<b style="font-size:14px">استيراد إلى أي صفحة؟</b>' + [['mp', 'بيان العمالة والمعدات'], ['qty', 'الكميات المنفذة'], ['sup', 'التوريدات'], ['works', 'الأعمال المنفذة'], ['pages', 'صفحة نص حرة']].map(t => '<button class="sm" style="display:block;width:100%;margin-top:6px;text-align:right" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '<input id="riF" type="file" accept=".xlsx,.xls,.csv,.pptx,.docx" hidden>';
  document.body.appendChild(box);
  const inp = box.querySelector('#riF');
  inp.onchange = () => { const f = inp.files[0]; box.remove(); if (f) pageImport(box.dataset.t, f); };
  box.querySelectorAll('button').forEach(b => b.onclick = () => { box.dataset.t = b.dataset.t; inp.click(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountRail, 400)); else setTimeout(mountRail, 400);
