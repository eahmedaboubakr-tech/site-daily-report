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
      const n = applyRange(subGrid(g, l.sel), l.target, l);
      if (n) done++;
    } catch (e) { console.warn(e); }
  }
  say(done ? '✔ تم تحديث ' + done + ' جزء مرتبط من ملفاته المخزنة على جهازك.' : 'تعذر تحديث الروابط المحفوظة.', done ? 'ok' : 'err');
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
    + '<div class="hint">الملف: <b>' + esc(f.name) + '</b> — اختر الورقة، ثم الجزء (كتلة مكتشفة أو نطاق يدوي)، ثم الصفحة التي يظهر فيها. يمكنك تكرار العملية لعدة أجزاء من نفس الملف، كل جزء في صفحته.</div>'
    + '<div class="row"><label>الورقة (Sheet): <select id="rpSheet">' + wb.SheetNames.map((n, i) => '<option value="' + i + '">' + esc(n) + '</option>').join('') + '</select></label></div>'
    + '<div id="rpPrev" style="border:1px solid #d8c9ac;border-radius:8px;max-height:260px;overflow:auto;margin:8px 0;background:#fff"></div>'
    + '<b style="font-size:14px">الأجزاء المكتشفة في الورقة (اضغط جزءاً لاختياره):</b><div id="rpBlocks" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0"></div>'
    + '<div class="row"><label>أو نطاق يدوي: <input id="rpRange" placeholder="مثال B44:AM66" style="width:150px"></label></div>'
    + '<div class="row"><label>يظهر في صفحة: <select id="rpTarget">'
    + '<option value="newtable">صفحة جدول جديدة (بشكل الجزء كما هو)</option><option value="mp">بيان العمالة والمعدات</option><option value="qty">الكميات المنفذة</option><option value="sup">التوريدات</option><option value="works">الأعمال المنفذة (بنود نصية)</option><option value="pages">صفحة نص حرة</option></select></label></div>'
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
  box.querySelector('#rpGo').onclick = () => {
    const s = parseA1(box.querySelector('#rpRange').value) || sel;
    if (!s) return toast('اختر جزءاً من القائمة أو اكتب نطاقاً يدوياً');
    const target = box.querySelector('#rpTarget').value, linked = box.querySelector('#rpLink').checked;
    const link = linked ? { file: f.name, b64, sheet: wb.SheetNames[+box.querySelector('#rpSheet').value], sel: s, target } : null;
    const n = applyRange(subGrid(grid, s), target, link);
    if (n) { if (link) { S.links = S.links || []; S.links.push(link); save(); } say('✔ تم استيراد الجزء (' + n + ' صف) إلى صفحته' + (linked ? ' وحُفظ كرابط للمزامنة' : '') + '. يمكنك استيراد جزء آخر من نفس الملف.', 'ok'); box.remove(); }
  };
  renderSheet();
}

/* ---------- paste from anywhere (Excel / Word / web) ---------- */
function pasteDlg(defTarget) {
  const old = document.getElementById('pdBox'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'pdBox';
  box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:10px';
  box.innerHTML = '<div style="background:#fffdf8;border-radius:12px;width:min(96vw,720px);max-height:94vh;overflow:auto;padding:16px;direction:rtl">'
    + '<div class="row" style="justify-content:space-between"><b style="font-size:16px">لصق من أي مكان (Excel / Word / صفحة ويب)</b><button class="sm red" id="pdX">×</button></div>'
    + '<div class="hint">انسخ الجدول أو النص من المصدر ثم الصقه هنا. النتيجة تظهر قسماً بتنسيق التطبيق: تعدّل الأعمدة والصفوف والخط من قسمه في اللوحة، وتحرّكه من ⇅ ترتيب الصفحات.</div>'
    + '<textarea id="pdTxt" rows="10" style="width:100%;direction:auto;font-family:monospace" placeholder="الصق هنا..."></textarea>'
    + '<div class="row"><label>اسم الصفحة: <input id="pdName" placeholder="مثال: بيان العمالة" style="width:240px"></label></div>'
    + '<div class="row"><label>يظهر بعد قسم: <select id="pdAfter"><option value="">قسم مستقل في آخر التقرير</option><option value="mp">بيان العمالة والمعدات</option><option value="qty">الكميات المنفذة</option><option value="sup">التوريدات</option><option value="works">الأعمال المنفذة</option><option value="pages">الصفحات الإضافية</option></select></label>'
    + '<label><input type="checkbox" id="pdHead" checked> الصف الأول عناوين أعمدة</label></div>'
    + '<div class="row"><button id="pdTable">إدراج كجدول</button><button class="dark" id="pdText">إدراج كنص</button></div>'
    + '</div>';
  document.body.appendChild(box);
  if (defTarget && box.querySelector('#pdAfter option[value="' + defTarget + '"]')) box.querySelector('#pdAfter').value = defTarget;
  box.querySelector('#pdX').onclick = () => box.remove();
  const go = asTable => {
    const txt = box.querySelector('#pdTxt').value;
    if (!txt.trim()) return toast('الصق المحتوى أولاً في المربع');
    const id = insertPasted(txt, asTable, box.querySelector('#pdHead').checked, box.querySelector('#pdAfter').value, box.querySelector('#pdName').value.trim());
    if (id) { box.remove(); say('✔ تم اللصق كقسم ' + (asTable ? 'جدول' : 'نص') + ' قابل للتعديل بتنسيق التطبيق. عدّله من قسمه في اللوحة، وحرّكه من ⇅ ترتيب الصفحات.', 'ok'); }
  };
  box.querySelector('#pdTable').onclick = () => go(true);
  box.querySelector('#pdText').onclick = () => go(false);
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

/* ---------- slim right-side icon rail: page controls ---------- */
function mountRail() {
  if (document.getElementById('pgRail')) return;
  const rail = document.createElement('div'); rail.id = 'pgRail';
  rail.style.cssText = 'position:fixed;top:50%;transform:translateY(-50%);z-index:9000;display:flex;flex-direction:column;gap:8px;background:rgba(255,253,248,.96);border:1px solid #d8c9ac;border-radius:14px;padding:8px 6px;box-shadow:0 4px 14px rgba(0,0,0,.15)';
  const place = () => { const ed = document.getElementById('editor'); const w = ed ? ed.offsetWidth : 0; rail.style.right = (w + 8) + 'px'; if (railImport.box) railImport.box.style.right = (w + 62) + 'px'; };
  place(); window.addEventListener('resize', place); setTimeout(place, 800);
  const mk = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = icon; b.title = label; b.setAttribute('aria-label', label); b.style.cssText = 'width:44px;height:44px;border:1px solid #d8c9ac;border-radius:10px;background:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center'; b.onmouseenter = () => b.style.background = '#f6f1e7'; b.onmouseleave = () => b.style.background = '#fff'; b.onclick = fn; rail.appendChild(b); };
  const openSec = id => { openSet.add(id); renderEditor(); setTimeout(() => { const d = document.querySelector('details[data-id="' + id + '"]'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 60); };
  mk('➕', 'صفحة جديدة', () => { const nm = prompt('اسم الصفحة الجديدة (يظهر في الفهرس وقائمة الصفحات):', ''); if (nm === null) return; S.pages = S.pages || []; S.pages.push({ title: uniqueName(nm), text: '', photos: [], scale: 100 }); save(); renderAll(); openSec('s5'); toast('أُضيفت صفحة جديدة في قسم الصفحات الإضافية'); });
  mk('🎨', 'تنسيق الصفحة (ورقة/هوامش/شعارات)', () => openSec('sp'));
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
