'use strict';
/* PowerPoint-style chrome: ribbon tabs on top, page thumbnails on the right,
   one big page in the stage, inline text editing, right-click menus.
   The engine (app.js / pageimp.js) is reused unchanged; this file only
   re-structures the editor chrome. */
window.RIBBON = true;
let SEL = 0, SLIDE_KEYS = [], SEC = {};
const $ = id => document.getElementById(id);

/* ---------------- tabs ---------------- */
const TABS = [
  ['file', 'ملف'], ['home', 'الرئيسية'], ['insert', 'إدراج'],
  ['design', 'تصميم'], ['page', 'الصفحة'], ['export', 'تصدير']
];
let TAB = 'home';
function activateTab(name, quiet) {
  TAB = name;
  document.querySelectorAll('#rtabs button').forEach(b => b.classList.toggle('on', b.dataset.t === name));
  document.querySelectorAll('.band').forEach(b => b.classList.toggle('on', b.id === 'band-' + name));
}
function buildTabs() {
  const bar = $('rtabs');
  TABS.forEach(([k, label]) => {
    const b = document.createElement('button');
    b.textContent = label; b.dataset.t = k;
    if (k === 'page') b.classList.add('ctx');
    b.onclick = () => activateTab(k);
    bar.appendChild(b);
  });
}
function customGroup(parent, title, html) {
  const g = document.createElement('div');
  g.className = 'rbg'; g.innerHTML = '<b>' + title + '</b>' + html;
  parent.appendChild(g); return g;
}
/* ---------------- PDF import (pdf.js, client side, free) ---------------- */
async function loadPdfJs() {
  if (window.pdfjsLib) return true;
  const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  try { await new Promise((res, rej) => { const el = document.createElement('script'); el.src = base + 'pdf.min.js'; el.onload = res; el.onerror = rej; document.head.appendChild(el); }); } catch (e) { return false; }
  if (!window.pdfjsLib) return false; pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; return true;
}
async function importPdf(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name)) return toast('الملف ليس PDF');
  say('جاري تحميل قارئ PDF ...');
  if (!(await loadPdfJs())) return say('تعذر تحميل قارئ PDF. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.', 'err');
  try {
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, n = doc.numPages, max = 40;
    if (n > max && !await askConfirm('الملف فيه ' + n + ' صفحة. استيراد أول ' + max + ' صفحة فقط؟', 'استيراد')) return;
    const nm = (file.name || 'PDF').replace(/\.pdf$/i, '');
    for (let p = 1; p <= Math.min(n, max); p++) {
      say('جاري استيراد الصفحة ' + p + ' من ' + Math.min(n, max) + ' ...');
      const pg = await doc.getPage(p), vp0 = pg.getViewport({ scale: 1 }), sc = Math.min(2, 1500 / vp0.width), vp = pg.getViewport({ scale: sc });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: cx, viewport: vp }).promise;
      const img = cv.toDataURL('image/jpeg', 0.85);
      addBlock('canvas'); const b = S.blocks[S.blocks.length - 1];
      b.title = uniqueName(nm + (n > 1 ? ' - ص' + p : ''));
      const o = cvNew('photo', 0); Object.assign(o, { x: 0.02, y: 0.02, w: 0.96, h: 0.96, img, fit: 'contain', r: 0 }); b.objs = [o];
      save(); renderAll();
    }
    say('✔ تم استيراد ' + Math.min(n, max) + ' صفحة من PDF. كل صفحة صورة (لا يمكن تعديل نصها).', 'ok');
  } catch (e) { console.error(e); say('تعذر قراءة ملف PDF', 'err'); }
}
function importGroup(parent) {
  const g = customGroup(parent, 'استيراد',
    '<div class="row"><button class="dark" onclick="$(\'xlLink\').click()">📊 Excel (جزء / ربط)</button><button class="dark" onclick="$(\'impF\').click()">📄 PowerPoint / Word</button><button class="dark" onclick="$(\'impPdf\').click()">📕 PDF</button>' +
    '<button onclick="pasteDlg(\'\')">📋 لصق جدول</button><button onclick="uploadImgTo(SLIDE_KEYS[SEL])">🖼️ رفع صورة للصفحة</button></div>');
  return g;
}
function buildCustomBands() {
  const ins = $('band-insert');
  const g1 = customGroup(ins, 'لصق وربط',
    '<div class="row"><button onclick="pasteDlg(\'\')">📋 لصق من الحافظة</button>' +
    '<button class="dark" onclick="document.getElementById(\'xlLink\').click()">🔗 ربط جزء من Excel</button>' +
    '<input id="xlLink" type="file" accept=".xlsx,.xls,.csv" hidden></div>' +
    '<div class="hint">الربط يحفظ الملف على جهازك ويُحدَّث بضغطة مزامنة. اللصق للجداول الصغيرة.</div>');
  g1.querySelector('#xlLink').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) rangePick(f, 'newtable'); });
  const tpl = Object.keys(TEMPLATES).map(k => '<option value="' + k + '">' + TEMPLATES[k].n + '</option>').join('');
  customGroup(ins, 'قسم جديد',
    '<div class="row"><button class="sm" onclick="addBlock(\'table\')">+ جدول</button>' +
    '<button class="sm" onclick="addBlock(\'canvas\')">+ صفحة حرة</button>' +
    '<button class="sm" onclick="addBlock(\'chart\')">+ رسم بياني</button>' +
    '<button class="sm" onclick="addBlock(\'photos\')">+ عنوان وصور</button>' +
    '<button class="sm" onclick="addBlock(\'divider\')">+ صفحة عنوان</button></div>' +
    '<div class="row"><select style="flex:1" onchange="addTemplate(this.value);this.value=\'\'"><option value="">قالب جاهز...</option>' + tpl + '</select></div>' +
    '<div class="row"><button class="sm dark" onclick="document.getElementById(\'impF\').click()">⬇️ استيراد PPTX / Word</button></div>');
  { const pi = document.createElement('input'); pi.type = 'file'; pi.accept = '.pdf'; pi.hidden = true; pi.id = 'impPdf'; pi.onchange = () => { const f = pi.files[0]; pi.value = ''; if (f) importPdf(f); }; document.body.appendChild(pi); }
  importGroup($('band-file')); importGroup($('band-home'));
  const ex = $('band-export');
  customGroup(ex, 'تصدير التقرير',
    '<div class="row"><button onclick="exportPPTX()">تحميل PowerPoint</button>' +
    '<button onclick="exportDOCX()">تحميل Word</button>' +
    '<button onclick="exportPDF()">حفظ PDF / طباعة</button></div>' +
    '<div class="hint">التصدير يشمل كل الصفحات المضمّنة بالترتيب الظاهر في المصغرات.</div>');
  const fi = $('band-file');
  customGroup(fi, 'الملف',
    '<div class="row"><button class="dark" onclick="backup()">نسخة احتياطية</button>' +
    '<button class="dark" onclick="document.getElementById(\'restoreF\').click()">استرجاع</button>' +
    '</div>');
  customGroup(fi, 'حفظ', '<div class="row"><button onclick="saveReport()">💾 حفظ التقرير</button><button onclick="organizePages()">✨ تنظيم الصفحات</button><button onclick="cvFixAll()" title="صور متساوية والنصوص والجداول تحتها في كل الصفحات">✨ تنسيق كل الصفحات</button><button class="dark" onclick="resetReport()">🗑 مسح التقرير الحالي</button><button style="background:#2a7de1;color:#fff;font-weight:bold" onclick="refreshApp()" title="تحميل أحدث نسخة من البرنامج مع الاحتفاظ بتقاريرك">🔄 تحديث البرنامج</button><span style="font-size:11px;color:#888;align-self:center">إصدار <b id="verNo"></b></span></div>');
  { const g = customGroup(fi, 'لوحات', '<div class="row" id="pnlrow"></div>'), row = g.querySelector('#pnlrow'); FILE_PANELS.forEach(([id, nm]) => { const b = document.createElement('button'); b.className = 'sm pnlbtn'; b.dataset.p = id; b.textContent = nm + ' ▾'; b.onclick = e => { e.stopPropagation(); togglePanel(id); }; row.appendChild(b); }); }
  { const pop = document.createElement('div'); pop.id = 'filepop'; pop.innerHTML = '<div class="ph"><span class="pt"></span><button class="sm" onclick="closePanel()">×</button></div><div class="pb"></div>'; document.body.appendChild(pop); pop.addEventListener('click', e => e.stopPropagation()); document.addEventListener('click', () => closePanel()); }
  customGroup($('band-design'), 'الشعارات', '<div class="row"><button style="background:#b8a58c;font-weight:bold" onclick="openLogos()">🏷️ الشعارات (إضافة / حذف / ترتيب / حجم / طريقة العرض)</button></div>');
  { const g = customGroup($('band-design'), 'القوالب (لكل الصفحات، أو للصفحة الحالية فقط)', '<div class="row" id="tplrow"></div>'); window.buildTplRow = () => { const row = $('tplrow'); if (!row) return; row.innerHTML = ''; const cur = (S.settings || {}).tplId || 'classic'; { const lb = document.createElement('label'); lb.style.cssText = 'font-size:12px;white-space:nowrap;margin-inline-end:8px'; lb.innerHTML = '<input type="checkbox" id="tplcur"> للصفحة الحالية فقط'; row.appendChild(lb); } allTpls().forEach(t => { const b = document.createElement('button'); b.className = 'sm tplchip' + (t.id === cur ? ' on' : ''); b.title = t.user ? 'قالب محفوظ (كليك يمين للحذف)' : t.name; b.innerHTML = '<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:' + t.bar + ';border:1px solid #0003;vertical-align:middle"></span><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:' + t.col.sand + ';vertical-align:middle;margin-inline:3px"></span>' + t.name; b.onclick = () => (($('tplcur') || {}).checked ? tplApplyPage(t.id) : tplApply(t.id)); if (t.user) b.oncontextmenu = e => { e.preventDefault(); askConfirm('حذف القالب «' + t.name + '»؟', 'حذف').then(v => { if (v) tplDelete(t.id); }); }; row.appendChild(b); }); const sv = document.createElement('button'); sv.className = 'sm'; sv.textContent = '＋ حفظ تنسيقي كقالب'; sv.onclick = tplSaveCurrent; row.appendChild(sv); }; buildTplRow(); }
  customGroup($('band-home'), 'إجراءات سريعة',
    '<div class="row"><button style="background:#b8a58c;font-weight:bold" onclick="openLogos()">🏷️ الشعارات</button><button style="background:#2e7d4f;color:#fff;font-weight:bold" onclick="cvFixAll()">✨ تنسيق كل الصفحات تلقائياً</button><button onclick="pasteDlg(\'\')">📋 لصق</button>' +
    '<button class="dark" onclick="document.getElementById(\'xlLink\').click()">🔗 ربط Excel</button></div>' +
    '<div class="hint">تعديل النص: ضغطة مزدوجة عليه داخل الصفحة. خيارات الصفحة: تبويب "الصفحة" أو رايت-كليك على المصغرة.</div>');
  const ph = document.createElement('div');
  ph.id = 'pagehint'; ph.className = 'hint'; ph.style.padding = '10px';
  ph.textContent = 'خصائص الصفحة المفتوحة وخياراتها تظهر في اللوحة على اليمين. النصوص داخل الصفحة تُعدّل بالضغط المزدوج عليها مباشرة.';
  $('band-page').appendChild(ph);
  { const ib = document.createElement('div'); ib.id = 'wpimp'; ib.style.cssText = 'padding:6px 0 8px;border-bottom:1px solid #eee3d0;margin-bottom:6px'; ib.innerHTML = '<div class="hint" style="font-weight:700">استيراد</div><div class="row" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm" onclick="$(\'xlLink\').click()">📊 Excel</button><button class="sm" onclick="pasteDlg(\'\')">📋 لصق جدول</button><button class="sm" onclick="$(\'impF\').click()">⬇️ PPTX / Word</button><button class="sm" onclick="uploadImgTo(SLIDE_KEYS[SEL])">🖼️ صورة</button></div>'; $('wpbody').appendChild(ib); }
  { const h2 = document.createElement('div'); h2.id = 'wphint'; h2.className = 'hint'; h2.style.padding = '10px'; h2.textContent = 'لا توجد خصائص لهذه الصفحة. استخدم القائمة اليمنى (رايت-كليك) على المصغرة.'; h2.style.display = 'none'; $('wpbody').appendChild(h2); }
}

/* ---------------- editor distribution ---------------- */
const TAB_FOR = {};
const FILE_PANELS = [['s6', 'التقارير المحفوظة']];
let OPENPANEL = null;
function closePanel() { const pop = $('filepop'); if (OPENPANEL && SEC[OPENPANEL]) $('pagepool').appendChild(SEC[OPENPANEL]); OPENPANEL = null; if (pop) pop.style.display = 'none'; document.querySelectorAll('#band-file .pnlbtn').forEach(b => b.classList.remove('on')); }
function refreshPanel() { const pop = $('filepop'); if (!pop || !OPENPANEL) return; const d = SEC[OPENPANEL]; if (!d) return closePanel(); const t = pop.querySelector('.pt'); t.textContent = (FILE_PANELS.find(p => p[0] === OPENPANEL) || [0, ''])[1]; pop.querySelector('.pb').appendChild(d); d.open = true; pop.style.top = (($('ribbon') || document.body).getBoundingClientRect().bottom + 6) + 'px'; pop.style.display = 'block'; }
function togglePanel(id) { if (OPENPANEL === id) return closePanel(); if (OPENPANEL) closePanel(); OPENPANEL = id; document.querySelectorAll('#band-file .pnlbtn').forEach(b => b.classList.toggle('on', b.dataset.p === id)); refreshPanel(); }
const SEC_FOR = { mp: 'sx', qty: 'sq', sup: 's3', works: 's4', pages: 's5' };
const origRenderEditor = renderEditor;
renderEditor = function () { origRenderEditor(); distribute(); };
function distribute() {
  const ed = $('editor');
  SEC = {};
  [...ed.children].forEach(d => {
    if (!d.dataset || !d.dataset.id) return;
    SEC[d.dataset.id] = d;
    d.classList.add('rbgroup'); d.open = true;
    const tab = TAB_FOR[d.dataset.id];
    if (tab) $('band-' + tab).appendChild(d); else $('pagepool').appendChild(d);
  });
  showPageSection(); refreshPanel();
}
function pageSecId(k) {
  if (k === 'cover') return 's1';
  if (k === 'toc' || k === 'end') return 'sp';
  if (SEC_FOR[k]) return SEC_FOR[k];
  if (k && k.indexOf('b:') === 0) return 'b_' + k.slice(2);
  return null;
}
function showPageSection() {
  Object.keys(TAB_FOR).forEach(id => { if (SEC[id]) $('band-' + TAB_FOR[id]).appendChild(SEC[id]); });
  const bp = $('band-page'), wp = $('wpbody');
  [...bp.children, ...wp.children].forEach(c => { if (c.dataset && c.dataset.id) $('pagepool').appendChild(c); });
  const want = pageSecId(SLIDE_KEYS[SEL]) || (SLIDE_KEYS.length ? null : 's1');
  const d = want && SEC[want];
  if (d) { wp.appendChild(d); d.open = true; $('pagehint').style.display = 'none'; }
  else $('pagehint').style.display = '';
  { const hh = $('wphint'); if (hh) hh.style.display = d ? 'none' : ''; }
  const tb = document.querySelector('#rtabs button[data-t="page"]');
  if (tb) tb.textContent = 'الصفحة' + (d ? ': ' + shortPageName() : '');
}
function shortPageName() {
  const k = SLIDE_KEYS[SEL];
  if (!k) return '';
  if (k === 'cover') return 'الغلاف';
  if (k === 'toc') return 'الفهرس';
  if (k === 'end') return 'الخاتمة';
  try { return gName(k).slice(0, 22); } catch (e) { return ''; }
}

/* ---------------- preview: stage + thumbnails ---------------- */
renderPreview = function () {
  clearTimeout(prevT);
  prevT = setTimeout(() => {
    let slides; try { slides = buildSlides(); } catch (e) { console.error(e); say('تعذر رسم الصفحات: ' + (e && e.message || e) + ' (جرّب "للخلف" أو أعد تحميل الصفحة)', 'err'); return; }
    buildKeyMap(slides.length, slides);
    if (SEL >= slides.length) SEL = slides.length - 1;
    if (SEL < 0) SEL = 0;
    renderStage(slides);
    renderThumbs(slides);
    showPageSection();
    updPageNums();
  }, 200);
};
function buildKeyMap(n, sls) {
  const P = window.GPAGES || {}; SLIDE_KEYS = new Array(n).fill(null);
  Object.keys(P).forEach(k => { const s = P[k][0] - 1, c = P[k][1]; for (let i = s; i < s + c && i < n; i++) SLIDE_KEYS[i] = k; });
  (sls || []).forEach((sl, i) => { if (sl.cover) SLIDE_KEYS[i] = 'cover'; else if (sl.tocPg) SLIDE_KEYS[i] = 'toc'; else if (sl.endPg) SLIDE_KEYS[i] = 'end'; });
}
function slideLabel(sl, i, n) {
  if (sl.cover) return 'الغلاف';
  if (sl.endPg) return 'الخاتمة';
  if (sl.tocPg) return 'فهرس التقرير';
  return slideName(sl) || 'صفحة إضافية';
}
function renderStage(slides) {
  const st = $('stage'); st.innerHTML = '';
  if (!slides.length) { const e = document.createElement('div'); e.className = 'emptyPg'; e.innerHTML = '<div style="background:#fff;width:min(560px,80%);aspect-ratio:3/4;margin:24px auto;box-shadow:0 2px 12px #0003;display:flex;align-items:center;justify-content:center;text-align:center;color:#888;font-size:15px;padding:30px;direction:rtl;line-height:1.9">تقرير فارغ<br>أضف صفحة من تبويب «إدراج»<br>أو استورد ملف (Excel / PowerPoint / Word / PDF) من «ملف» أو «الرئيسية»</div>'; st.appendChild(e); return; }
  slides.forEach((sl, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'slidewrap'; wrap.id = 'reportpage_' + i;
    const sle = renderSlide(sl); wrap.appendChild(sle);
    if (sl.cv) cvAttach(sle, sl);
    st.appendChild(wrap);
  });
  fitSlides();
}
function renderThumbs(slides) {
  const th = $('thumbs'); th.innerHTML = '';
  const TW = window.innerWidth <= 820 ? 56 : 122, k = TW / pgW();
  slides.forEach((sl, i) => {
    const b = document.createElement('div');
    b.className = 'thb' + (i === SEL ? ' on' : ''); b.draggable = true;
    const num = document.createElement('span'); num.className = 'thn'; num.textContent = i + 1;
    const mini = document.createElement('div'); mini.className = 'thm';
    mini.style.height = Math.round(pgH() * k) + 'px'; mini.style.width = TW + 'px'; b.style.width = (TW + 10) + 'px';
    const sle = renderSlide(sl); sle.style.transform = 'scale(' + k + ')';
    mini.appendChild(sle);
    const nm = document.createElement('div'); nm.className = 'tht'; nm.textContent = slideLabel(sl, i, slides.length);
    b.appendChild(num); b.appendChild(mini); b.appendChild(nm);
    b.onclick = ev => {
      const k = SLIDE_KEYS[i];
      if (ev && (ev.ctrlKey || ev.metaKey || window.MMODE)) { if (MSEL.has(k)) MSEL.delete(k); else { if (!MSEL.size && SEL !== i && SLIDE_KEYS[SEL]) MSEL.add(SLIDE_KEYS[SEL]); MSEL.add(k); } SEL = i; paintSel(); paintMs(); return; }
      if (ev && ev.shiftKey) { const a0 = Math.min(SEL, i), b0 = Math.max(SEL, i); MSEL.clear(); for (let j = a0; j <= b0; j++) MSEL.add(SLIDE_KEYS[j]); paintMs(); return; }
      MSEL.clear(); select(i, true); paintMs();
    };
    b.oncontextmenu = ev => { ev.preventDefault(); SEL = i; paintSel(); ctxPageMenu(ev, i); };
    b.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/plain', String(i)); ev.dataTransfer.effectAllowed = 'move'; });
    b.addEventListener('dragover', ev => ev.preventDefault());
    b.addEventListener('drop', ev => { ev.preventDefault(); const a = +ev.dataTransfer.getData('text/plain'); reorderSlide(a, i); });
    th.appendChild(b);
  });
}
fitSlides = function () {
  const st = $('stage'); if (!st) return;
  const k = Math.max(0.05, Math.min((st.clientWidth - 30) / pgW(), (st.clientHeight - 30) / pgH()) * zoom / 100);
  let ps = $('pgstyle'); if (!ps) { ps = document.createElement('style'); ps.id = 'pgstyle'; document.head.appendChild(ps); }
  const pin = PG[pgKey()], psz = isLand() ? pin[1] + 'in ' + pin[0] + 'in' : pin[0] + 'in ' + pin[1] + 'in';
  ps.textContent = '.slide{width:' + pgW() + 'px!important;height:' + pgH() + 'px!important}@media print{@page{size:' + psz + ';margin:0}html{zoom:' + (pin[0] * 96 / W).toFixed(5) + '!important}.slidewrap{width:' + pgW() + 'px!important;height:' + Math.min(pgH(), ((isLand() ? pin[0] : pin[1]) * 96 - 8) / (pin[0] * 96 / W)).toFixed(1) + 'px!important}}';
  st.querySelectorAll('.slidewrap').forEach((w, i) => {
    w.classList.toggle('cur', i === SEL);
    w.style.width = (pgW() * k) + 'px'; w.style.height = (pgH() * k) + 'px';
    w.firstChild.style.transform = 'scale(' + k + ')';
  });
  paintCap();
};
function paintCap() {
  const n = SLIDE_KEYS.length, wraps = $('stage').querySelectorAll('.slidewrap');
  const nm = wraps[SEL] ? slideLabel({ els: [] }, SEL, n) : '';
  $('stcap').textContent = n ? 'صفحة ' + (SEL + 1) + ' من ' + n : '';
  const th = $('thumbs').children[SEL];
  if (th) $('stcap').textContent += nm ? ' · ' + (th.querySelector('.tht') || {}).textContent : '';
}
function paintSel() {
  [...$('thumbs').children].forEach((b, i) => b.classList.toggle('on', i === SEL));
  const cur = $('thumbs').children[SEL];
  if (cur) cur.scrollIntoView({ block: 'nearest' });
  $('stage').querySelectorAll('.slidewrap').forEach((w, i) => w.classList.toggle('cur', i === SEL));
  paintCap();
}
function select(i, toTab) {
  SEL = i; paintSel(); showPageSection();
  if (toTab) activateTab('page');
}
function reorderSlide(a, b) {
  if (a === b || a == null || isNaN(a)) return;
  const ka = SLIDE_KEYS[a], kb = SLIDE_KEYS[b];
  if (!ka || !kb) return;
  if (['cover', 'toc', 'end'].includes(ka) || ['cover', 'toc', 'end'].includes(kb)) return toast('الغلاف والفهرس والخاتمة ثابتة في مكانها');
  const o = grpOrder(), va = o.indexOf(ka);
  if (va < 0) return;
  o.splice(va, 1);
  const vb = o.indexOf(kb);
  o.splice(a < b ? vb + 1 : vb, 0, ka);
  S.settings.order = o; save(); renderAll(); toast('تم نقل القسم');
}
window.addEventListener('resize', fitSlides);

/* ---------------- inline editing on the page ---------------- */
function bindPath(p) { const m = /^blocks\.(b\w+)\.(.+)$/.exec(p); if (m) { const bi = (S.blocks || []).findIndex(x => x.id === m[1]); if (bi >= 0) return 'blocks.' + bi + '.' + m[2]; } return p; }
function pathVal(p) { return bindPath(p).split('.').reduce((a, k) => (a == null ? a : a[k]), S); }
function startBindEdit(el) {
  const path = el.dataset.bind; if (!path) return;
  el.contentEditable = 'true'; el.classList.add('inedit');
  el.focus(); try { document.execCommand('selectAll', false, null); } catch (e) { }
  const done = () => {
    el.removeEventListener('blur', done);
    el.contentEditable = 'false'; el.classList.remove('inedit');
    const v = el.innerText.replace(/\n+/g, ' ').trim();
    const cur = pathVal(path);
    if (v !== String(cur == null ? '' : cur)) { upd(bindPath(path), v); toast('تم التعديل'); } else renderPreview();
  };
  el.addEventListener('blur', done);
  el.addEventListener('keydown', ev => { if (ev.key === 'Escape') { el.innerText = String(pathVal(path) || ''); el.blur(); } });
}
function startCellEdit(el) {
  let ref; try { ref = JSON.parse(el.dataset.cell); } catch (e) { return; }
  const bid = ref[0], r = ref[1], c = ref[2];
  const b = (S.blocks || []).find(x => x.id === bid); if (!b) return;
  el.contentEditable = 'true'; el.classList.add('inedit');
  el.focus(); try { document.execCommand('selectAll', false, null); } catch (e) { }
  const done = () => {
    el.removeEventListener('blur', done);
    el.contentEditable = 'false'; el.classList.remove('inedit');
    const v = el.innerText.replace(/\n+/g, ' ').trim();
    const cur = r < 0 ? (b.hdr[c] || '') : ((b.grid[r] || [])[c] || '');
    if (v !== cur) {
      if (r < 0) b.hdr[c] = v; else b.grid[r][c] = v;
      if (window.mirrorLegacy) mirrorLegacy(b);
      save(); renderPreview(); toast('تم التعديل');
    } else renderPreview();
  };
  el.addEventListener('blur', done);
  el.addEventListener('keydown', ev => { if (ev.key === 'Escape') { el.innerText = cur0; el.blur(); } });
  const cur0 = r < 0 ? (b.hdr[c] || '') : ((b.grid[r] || [])[c] || '');
}
document.addEventListener('dblclick', ev => {
  const st = ev.target.closest('#stage'); if (!st) return;
  if (ev.target.closest('[data-oid]')) return; // canvas objects have their own editor
  const t = ev.target.closest('[data-cell],[data-bind]'); if (!t) return;
  ev.preventDefault(); ev.stopPropagation();
  if (t.dataset.cell) startCellEdit(t); else startBindEdit(t);
}, true);

/* ---------------- right-click context menus ---------------- */
let CTXCLIP = null;
function closeCtx() { const m = $('ctxm'); if (m) m.remove(); }
document.addEventListener('click', closeCtx);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeCtx(); });
function ctxMenu(ev, items) {
  closeCtx();
  const m = document.createElement('div'); m.id = 'ctxm';
  items.filter(Boolean).forEach(it => {
    if (it === '-') { const s = document.createElement('div'); s.className = 'sep'; m.appendChild(s); return; }
    const b = document.createElement('button'); b.textContent = it[0];
    b.onclick = () => { closeCtx(); it[1](); };
    m.appendChild(b);
  });
  document.body.appendChild(m);
  const mw = 240, mh = Math.min(items.length * 36, 400);
  let x = ev.clientX, y = ev.clientY;
  if (x + mw > innerWidth) x = innerWidth - mw - 6;
  if (y + mh > innerHeight) y = Math.max(6, innerHeight - mh - 6);
  m.style.left = x + 'px'; m.style.top = y + 'px';
}
function addAfter(k, tk) {
  const nbk = (S.blocks || []).length; if (tk === 'blank') addBlock('canvas'); else addTemplate(tk);
  const nb = S.blocks[S.blocks.length - 1]; if (!nb || S.blocks.length === nbk) return; const nk = 'b:' + nb.id;
  const o = grpOrder().filter(x => x !== nk), at = o.indexOf(k); o.splice(at + 1, 0, nk); S.settings.order = o; save(); renderAll(); toast('تمت إضافة الصفحة بعد "' + (k === 'cover' ? 'الغلاف' : k === 'toc' ? 'الفهرس' : 'هذه الصفحة') + '"');
}
function stepMove(k, d) {
  const o = grpOrder(), vis = o.filter(x => !isOff(x)), vi = vis.indexOf(k), tj = vi + d; if (vi < 0 || tj < 0 || tj >= vis.length) return;
  const t = vis[tj]; o.splice(o.indexOf(k), 1); const ti = o.indexOf(t); o.splice(d > 0 ? ti + 1 : ti, 0, k); S.settings.order = o; save(); renderAll();
}
function ctxTemplateMenu(ev, k) {
  const items = [['⬜ صفحة فارغة', () => addAfter(k, 'blank')]]; Object.keys(TEMPLATES).forEach(tk => items.push(['📄 ' + TEMPLATES[tk].n, () => addAfter(k, tk)]));
  ctxMenu(ev, items);
}
function uploadImgTo(k) {
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.multiple = true;
  f.onchange = async () => {
    const files = [...f.files]; if (!files.length) return;
    if (k === 'cover') return setImg('settings.hero', files[0]);
    const bi = k && k.indexOf('b:') === 0 ? (S.blocks || []).findIndex(x => 'b:' + x.id === k) : -1, b = bi >= 0 ? S.blocks[bi] : null;
    if (b && b.type === 'canvas') return cvPhotos(b.id, files);
    if (b && b.type === 'photos') return addPhotos('blocks.' + bi + '.photos', files);
    toast('هذه الصفحة لا تقبل صوراً مباشرة. أضف "صفحة حرة" أو "عنوان وصور" ثم ارفع الصورة فيها.');
  };
  f.click();
}
function ctxPageMenu(ev, i) {
  const k = SLIDE_KEYS[i];
  const items = [];
  items.push(['✏️ تعديل الصفحة في الشريط', () => { SEL = i; showPageSection(); activateTab('page'); }]);
  if (k === 'cover') {
    items.push(['🖼️ تغيير صورة الغلاف', () => { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = () => setImg('settings.hero', f.files[0]); f.click(); }]);
  }
  if (k === 'cover') items.push(['🗑️ حذف الغلاف', () => { S.settings.noCover = true; save(); renderAll(); toast('تم حذف الغلاف (يمكن إعادته من الصفحات الثابتة)'); }]);
  if (k === 'toc') items.push(['🗑️ حذف الفهرس', () => { S.settings.toc = Object.assign(tocS(), { on: false }); save(); renderAll(); toast('تم حذف الفهرس'); }]);
  if (k === 'end') items.push(['🗑️ حذف صفحة الختام', () => { S.settings.noEnd = true; save(); renderAll(); toast('تم حذف صفحة الختام'); }]);
  if (k && k !== 'cover' && k !== 'toc' && k !== 'end') {
    items.push(['✏️ تغيير اسم القسم', () => renameGrp(k)]);
    items.push([isOff(k) ? '👁️ إظهار في التقرير' : '🚫 إخفاء من التقرير', () => setInc(k, isOff(k))]);
    const vis = dispOrder().filter(x => !isOff(x)), vi = vis.indexOf(k);
    if (vi > 0) items.push(['⬆️ تحريك لأعلى', () => stepMove(k, -1)]);
    if (vi >= 0 && vi < vis.length - 1) items.push(['⬇️ تحريك لأسفل', () => stepMove(k, 1)]);
    if (vi > 0) items.push(['⤒ إلى أول التقرير', () => moveEdge(vi, 'start')]);
    if (vi >= 0 && vi < vis.length - 1) items.push(['⤓ إلى آخر التقرير', () => moveEdge(vi, 'end')]);
    if (k.indexOf('b:') === 0) {
      items.push('-');
      items.push(['📑 تكرار القسم', () => {
        const bi = (S.blocks || []).findIndex(x => 'b:' + x.id === k); if (bi < 0) return;
        const c = JSON.parse(JSON.stringify(S.blocks[bi])); c.id = 'b' + Date.now().toString(36); c.title = uniqueName(c.title || 'قسم');
        S.blocks.splice(bi + 1, 0, c);
        const o = grpOrder(); o.splice(o.indexOf(k) + 1, 0, 'b:' + c.id); S.settings.order = o;
        save(); renderAll(); toast('تم التكرار');
      }]);
      items.push(['🗑️ حذف القسم', () => delGrp(k)]);
    }
    items.push('-');
  }
  items.push(['➕ صفحة جديدة بعد هذه (اختر القالب)...', () => setTimeout(() => ctxTemplateMenu(ev, k), 0)]);
  items.push('-');
  items.push(['🖼️ رفع صورة إلى هذه الصفحة...', () => uploadImgTo(k)]);
  items.push(['📊 استيراد من Excel (جزء / ربط)...', () => $('xlLink').click()]);
  items.push(['📋 لصق جدول من الحافظة', () => pasteDlg('')]);
  items.push(['⬇️ استيراد PPTX / Word...', () => $('impF').click()]);
  items.push('-');
  items.push(['➕ إضافة قسم جديد', () => activateTab('insert')]);
  ctxMenu(ev, items);
}
function ctxObjMenu(ev, oidEl, i) {
  const k = SLIDE_KEYS[i]; if (!k || k.indexOf('b:') !== 0) return;
  const bid = k.slice(2), oid = oidEl.dataset.oid;
  ctxMenu(ev, [
    ['📄 نسخ', () => { const o = cvObj(bid, oid); if (o) CTXCLIP = JSON.parse(JSON.stringify(o)); }],
    ['✂️ قص', () => { const o = cvObj(bid, oid); if (o) { CTXCLIP = JSON.parse(JSON.stringify(o)); cvDel(bid, oid); } }],
    ['📥 لصق', () => { if (!CTXCLIP) return toast('لا يوجد عنصر منسوخ'); const b = cvBlk(bid); const c = JSON.parse(JSON.stringify(CTXCLIP)); c.id = cvId(); c.x += 0.03; c.y += 0.03; b.objs.push(c); CVSEL = { b: bid, id: c.id }; save(); renderAll(); }],
    ['📑 تكرار', () => cvDup(bid, oid)],
    ['🗑️ حذف', () => cvDel(bid, oid)],
    '-',
    ['⬆️ للأمام', () => cvZ(bid, oid, 1)],
    ['⬇️ للخلف', () => cvZ(bid, oid, -1)],
    ['🎨 تنسيق العنصر', () => { cvSel(bid, oid); activateTab('page'); }]
  ]);
}
function withRange(bid, r, c, fn) {
  const bi = (S.blocks || []).findIndex(x => x.id === bid); if (bi < 0) return;
  window.__tcg = { r1: r, r2: r, c1: c, c2: c };
  try { fn(bi); } finally { delete window.__tcg; }
}
function ctxCellMenu(ev, cellEl, i) {
  let ref; try { ref = JSON.parse(cellEl.dataset.cell); } catch (e) { return; }
  const bid = ref[0], r = ref[1], c = ref[2];
  const items = [['✏️ تحرير الخلية', () => startCellEdit(cellEl)], '-'];
  if (r >= 0) {
    items.push(['➕ صف فوق', () => withRange(bid, r, c, bi => tcInsRow(bi, 0))]);
    items.push(['➕ صف تحت', () => withRange(bid, r, c, bi => tcInsRow(bi, 1))]);
    items.push(['➖ حذف الصف', () => withRange(bid, r, c, bi => tcDelRow(bi))]);
  }
  items.push(['➕ عمود قبل', () => withRange(bid, Math.max(0, r), c, bi => tcInsCol(bi, 0))]);
  items.push(['➕ عمود بعد', () => withRange(bid, Math.max(0, r), c, bi => tcInsCol(bi, 1))]);
  items.push(['➖ حذف العمود', () => withRange(bid, Math.max(0, r), c, bi => tcDelCol(bi))]);
  if (r >= 0) {
    items.push('-');
    items.push(['⛶ دمج مع التي تحتها', () => { const bi = (S.blocks || []).findIndex(x => x.id === bid); if (bi < 0) return; const b = S.blocks[bi]; if (r + 1 >= b.grid.length) return toast('لا يوجد صف تحتها'); window.__tcg = { r1: r, r2: r + 1, c1: c, c2: c }; try { tcMerge(bi); } finally { delete window.__tcg; } }]);
    items.push(['⛶ دمج مع التي على اليسار', () => { const bi = (S.blocks || []).findIndex(x => x.id === bid); if (bi < 0) return; const b = S.blocks[bi]; if (c + 1 >= b.hdr.length) return toast('لا يوجد عمود بعدها'); window.__tcg = { r1: r, r2: r, c1: c, c2: c + 1 }; try { tcMerge(bi); } finally { delete window.__tcg; } }]);
    items.push(['⛓️ فك الدمج', () => withRange(bid, r, c, bi => tcUnmerge(bi))]);
  }
  items.push('-');
  items.push(['عريض', () => withRange(bid, r, c, bi => tcBold(bi))]);
  items.push(['مائل', () => withRange(bid, r, c, bi => tcItal(bi))]);
  items.push(['تحته خط', () => withRange(bid, r, c, bi => tcUnd(bi))]);
  if (r >= 0) items.push(['↕ ارتفاع الصف...', () => withRange(bid, r, c, bi => tcRowH(bi))]);
  items.push(['🎨 لون الخلية...', () => {
    const inp = document.createElement('input'); inp.type = 'color';
    inp.onchange = () => withRange(bid, r, c, bi => tcFill(bi, inp.value));
    inp.click();
  }]);
  items.push(['🚫 بدون لون', () => withRange(bid, r, c, bi => tcFill(bi, ''))]);
  ctxMenu(ev, items);
}
document.addEventListener('contextmenu', ev => {
  const stArea = ev.target.closest('#stage'); if (!stArea) return;
  const wrap = ev.target.closest('.slidewrap'); if (!wrap) return;
  const i = +String(wrap.id).split('_')[1];
  ev.preventDefault(); ev.stopPropagation();
  if (!isNaN(i)) { SEL = i; paintSel(); showPageSection(); }
  const cellEl = ev.target.closest('[data-cell]');
  const oidEl = ev.target.closest('[data-oid]');
  if (cellEl) return ctxCellMenu(ev, cellEl, i);
  if (oidEl) return ctxObjMenu(ev, oidEl, i);
  ctxPageMenu(ev, i);
}, true);

/* ---------------- keyboard ---------------- */
document.addEventListener('keydown', ev => {
  const t = ev.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const n = SLIDE_KEYS.length; if (!n) return;
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' || ev.key === 'PageDown') { ev.preventDefault(); select(Math.min(n - 1, SEL + 1)); }
  else if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight' || ev.key === 'PageUp') { ev.preventDefault(); select(Math.max(0, SEL - 1)); }
  else if (ev.key === 'Home') { ev.preventDefault(); select(0); }
  else if (ev.key === 'End') { ev.preventDefault(); select(n - 1); }
});

/* ---------------- init ---------------- */
buildTabs();
buildCustomBands();
activateTab('page');

;(function(){ try { const wp = document.getElementById('workpane'), h = wp && wp.querySelector('.wph'); if (!h) return; h.style.cursor = 'pointer'; const lab = h.textContent; const sync = () => { h.textContent = (wp.classList.contains('min') ? '▲ ' : '▼ ') + lab; }; h.addEventListener('click', () => { if (window.innerWidth <= 820) { wp.classList.toggle('min'); sync(); setTimeout(() => { try { fitSlides(); } catch (e) { } }, 50); } }); if (window.innerWidth <= 820) wp.classList.add('min'); sync(); } catch (e) { } })();

setTimeout(function(){ try { if (typeof cvMigrateOld === 'function') cvMigrateOld(); } catch (e) { } }, 2500);

/* ---- multi-select of pages (Ctrl/Shift click, select-all, multi mode) ---- */
window.MSEL = new Set(); window.MMODE = false;
(function () {
  const _rt = renderThumbs; renderThumbs = function (s) { _rt(s); paintMs(); };
  const bar = document.createElement('div'); bar.id = 'msbar';
  bar.style.cssText = 'position:fixed;left:6px;bottom:44px;z-index:8000;background:#fff;border:2px solid #b8a58c;border-radius:10px;padding:6px;display:flex;flex-direction:column;gap:4px;box-shadow:0 2px 10px #0004;direction:rtl;font-size:13px;max-width:150px';
  document.body.appendChild(bar);
  window.paintMs = function () {
    const th = document.getElementById('thumbs'); if (!th) return;
    [...MSEL].forEach(k => { if (SLIDE_KEYS.indexOf(k) < 0) MSEL.delete(k); });
    [...th.children].forEach((b, i) => { const on = MSEL.has(SLIDE_KEYS[i]); b.style.outline = on ? '3px solid #2a7de1' : ''; b.style.background = on ? '#2a7de122' : ''; });
    const n = MSEL.size, bt = 'style="padding:6px 8px;border:1px solid #bbb;border-radius:6px;background:#f6f1e8;cursor:pointer;font-size:13px"';
    bar.innerHTML = '<button ' + bt + ' onclick="msAll()">☑ تحديد الكل</button><button ' + bt.replace('#f6f1e8', window.MMODE ? '#cfe3ff' : '#f6f1e8') + ' onclick="MMODE=!MMODE;paintMs()">' + (window.MMODE ? '✔ وضع التحديد المتعدد' : '☐ تحديد متعدد') + '</button>' +
      (n ? '<div style="text-align:center;font-weight:700;color:#2a7de1">محدد: ' + n + ' صفحة</div><button ' + bt + ' onclick="msFormat()">✨ تنسيق المحدد</button><button ' + bt + ' onclick="msHide()">🚫 إخفاء المحدد</button><button ' + bt.replace('#f6f1e8', '#f6d5d0') + ' onclick="msDel()">🗑 حذف المحدد</button><button ' + bt + ' onclick="MSEL.clear();paintMs()">إلغاء التحديد</button>' : '');
  };
  window.msAll = function () { MSEL.clear(); SLIDE_KEYS.forEach(k => { if (k) MSEL.add(k); }); paintMs(); };
  const blks = () => [...MSEL].filter(k => k.indexOf('b:') === 0).map(k => (S.blocks || []).find(x => 'b:' + x.id === k)).filter(Boolean);
  window.msFormat = function () { let c = 0; blks().forEach(b => { try { if (b.type === 'canvas' && fixImportedCanvas(b)) c++; } catch (e) { } }); if (c) { save(); renderAll(); toast('تم تنسيق ' + c + ' صفحة'); } else toast('لا توجد صفحات حرة (صور وجداول) ضمن المحدد'); };
  window.msHide = function () { S.settings.off = S.settings.off || {}; let c = 0; [...MSEL].forEach(k => { if (k !== 'cover') { S.settings.off[k] = true; c++; } }); save(); renderAll(); toast('تم إخفاء ' + c + ' صفحة'); };
  window.msDel = async function () {
    const bs = blks(), skipped = MSEL.size - bs.length; if (!bs.length) return toast('الحذف المتعدد يعمل على الصفحات الحرة والأقسام. اختر صفحات منها.');
    if (!await askConfirm('حذف ' + bs.length + ' صفحة؟' + (skipped ? ' (' + skipped + ' صفحة ثابتة مثل الغلاف أو الختام لن تُحذف)' : '') + ' يمكنك التراجع بزر للخلف.', 'حذف')) return;
    bs.forEach(b => { const j = S.blocks.indexOf(b); if (j >= 0) S.blocks.splice(j, 1); });
    MSEL.clear(); save(); renderAll(); toast('تم حذف ' + bs.length + ' صفحة');
  };
  document.addEventListener('keydown', ev => {
    const t = ev.target; if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { ev.preventDefault(); msAll(); }
    else if (ev.key === 'Escape' && MSEL.size) { MSEL.clear(); paintMs(); }
  });
  paintMs();
})();

/* ---- object shortcuts on free pages: arrows nudge, Delete, Ctrl+C/X/V/D ---- */
document.addEventListener('keydown', ev => {
  const t = ev.target; if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (typeof CVMULTI !== 'undefined' && CVMULTI && CVMULTI.ids.length > 1) { const k = ev.key, mod = ev.ctrlKey || ev.metaKey, st = ev.shiftKey ? 0.05 : 0.01, dn = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (!mod && /^Arrow/.test(k)) { dn(); cvMNudge(k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0, k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0); return; }
    if (!mod && (k === 'Delete' || k === 'Backspace')) { dn(); cvMDel(); return; }
    if (mod && k.toLowerCase() === 'd') { dn(); cvMDup(); return; }
    if (k === 'Escape') { dn(); CVMULTI = null; CVSEL = null; renderAll(); return; } }
  if (typeof CVSEL !== 'undefined' && CVSEL && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { if (cvMAll()) { ev.preventDefault(); ev.stopImmediatePropagation(); return; } }
  if (typeof CVSEL === 'undefined' || !CVSEL) return; const o = cvObj(CVSEL.b, CVSEL.id); if (!o) return; const bid = CVSEL.b, id = CVSEL.id, mod = ev.ctrlKey || ev.metaKey, k = ev.key;
  const done = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
  if (!mod && /^Arrow/.test(k)) { done(); const st = ev.shiftKey ? 0.05 : 0.01; if (k === 'ArrowLeft') o.x -= st; else if (k === 'ArrowRight') o.x += st; else if (k === 'ArrowUp') o.y -= st; else o.y += st; const b = cvBlk(bid); if (b && o.k === 'photo') b.autoPh = false; save(); renderPreview(); }
  else if (!mod && (k === 'Delete' || k === 'Backspace')) { done(); cvDel(bid, id); toast('تم حذف العنصر (Ctrl+Z للتراجع)'); }
  else if (mod && k.toLowerCase() === 'c') { done(); CTXCLIP = JSON.parse(JSON.stringify(o)); toast('تم النسخ'); }
  else if (mod && k.toLowerCase() === 'x') { done(); CTXCLIP = JSON.parse(JSON.stringify(o)); cvDel(bid, id); toast('تم القص'); }
  else if (mod && k.toLowerCase() === 'v') { if (!CTXCLIP) return; done(); const b = cvBlk(bid), c = JSON.parse(JSON.stringify(CTXCLIP)); c.id = cvId(); c.x += 0.03; c.y += 0.03; b.objs.push(c); CVSEL = { b: bid, id: c.id }; save(); renderAll(); }
  else if (mod && k.toLowerCase() === 'd') { done(); cvDup(bid, id); }
  else if (mod && k.toLowerCase() === 'a') { done(); msAll(); }
}, true);

/* ---- logos: one visible entry point (jumps to the logo card and highlights it) ---- */
window.openLogos = function () {
  let i = SLIDE_KEYS.indexOf('end'); if (i < 0) i = SLIDE_KEYS.indexOf('toc');
  if (i < 0) { S.settings.noEnd = false; save(); renderAll(); i = SLIDE_KEYS.indexOf('end'); }
  if (i < 0) return toast('تعذر فتح لوحة الشعارات');
  select(i, true);
  setTimeout(function () {
    const sm = [...document.querySelectorAll('#wpbody summary')].find(s => s.textContent.includes('الشعارات وتنسيقها')); if (!sm) return toast('لوحة الشعارات غير موجودة في هذه الصفحة');
    const d = sm.closest('details'); if (d) d.open = true; (d || sm).scrollIntoView({ block: 'start' });
    const o = (d || sm).style.outline; (d || sm).style.outline = '4px solid #2a7de1'; setTimeout(function () { (d || sm).style.outline = o; }, 3500);
  }, 150);
};
document.addEventListener('dblclick', ev => {
  const w = ev.target.closest && ev.target.closest('.slidewrap'); if (!w || ev.target.closest('[data-oid],[data-cell],.cvh') || ev.target.isContentEditable) return;
  const r = w.getBoundingClientRect(); if ((ev.clientY - r.top) / r.height < 0.12) openLogos();
});

window.refreshApp = async function () {
  try { if (typeof save === 'function') save(); } catch (e) { }
  toast('جاري تحميل أحدث نسخة... تقاريرك محفوظة');
  try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) { }
  try { if (navigator.serviceWorker) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(x => x.unregister())); } } catch (e) { }
  setTimeout(function () { location.replace(location.pathname + '?r=' + Date.now()); }, 400);
};
(function () {
  const bar = document.createElement('div'); bar.id = 'quickbar';
  bar.style.cssText = 'position:fixed;top:4px;left:200px;z-index:8001;display:flex;gap:6px';
  [['🔄 تحديث', '#2a7de1', 'refreshApp()', 'تحميل أحدث نسخة (التقارير تبقى محفوظة)'],
   ['📄 تقرير جديد', '#2e8b57', 'newDay()', 'بدء تقرير يوم جديد مع حفظ الحالي'],
   ['🧹 مسح التقرير', '#c0392b', 'resetReport()', 'مسح التقرير الحالي (يُحفظ نسخة أولاً)'],
   ['✨ تنسيق تلقائي', '#8e5bd0', 'cvFixAll()', 'تنسيق كل الصفحات تلقائياً']].forEach(function (x) {
    const b = document.createElement('button'); b.textContent = x[0]; b.title = x[3]; b.setAttribute('onclick', x[2]);
    b.style.cssText = 'background:' + x[1] + ';color:#fff;border:0;border-radius:6px;padding:3px 9px;font-size:12px;cursor:pointer;white-space:nowrap'; bar.appendChild(b);
  });
  document.body.appendChild(bar);
})();

(function () { const s = document.createElement('style'); s.textContent = '@media print{#quickbar,#msbar,#objbar,.cvz,#toast,.toast{display:none!important}}'; document.head.appendChild(s); })();

/* ---- floating bar for several selected objects ---- */
(function () {
  const bar = document.createElement('div'); bar.id = 'objbar';
  bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:40px;z-index:8000;background:#fff;border:2px solid #e67e22;border-radius:10px;padding:6px;display:none;gap:4px;flex-wrap:wrap;max-width:92vw;justify-content:center;box-shadow:0 2px 10px #0004;direction:rtl;font-size:13px';
  document.body.appendChild(bar);
  const B = [['⇤ يسار', "cvMAlign('l')"], ['↔ وسط', "cvMAlign('c')"], ['⇥ يمين', "cvMAlign('r')"], ['⤒ أعلى', "cvMAlign('t')"], ['↕ منتصف', "cvMAlign('m')"], ['⤓ أسفل', "cvMAlign('b')"], ['توزيع أفقي', "cvMDist('h')"], ['توزيع رأسي', "cvMDist('v')"], ['نفس العرض', "cvMSame('w')"], ['نفس الحجم', "cvMSame('s')"], ['⎘ تكرار', 'cvMDup()'], ['🗑 حذف', 'cvMDel()'], ['إلغاء', 'CVMULTI=null;CVSEL=null;renderAll()']];
  window.cvMBar = function () { const ok = typeof CVMULTI !== 'undefined' && CVMULTI && CVMULTI.ids.length > 1 && cvBlk(CVMULTI.b) && SLIDE_KEYS[SEL] === 'b:' + CVMULTI.b; if (!ok) { if (bar.style.display !== 'none') bar.style.display = 'none'; return; } if (bar.style.display === 'none') { bar.innerHTML = '<b style="width:100%;text-align:center;color:#e67e22">محدد: <span id="objbarN"></span> عناصر (Shift+نقر للإضافة)</b>' + B.map(x => '<button style="padding:4px 8px" onclick="' + x[1] + '">' + x[0] + '</button>').join(''); bar.style.display = 'flex'; } const n = document.getElementById('objbarN'); if (n) n.textContent = CVMULTI.ids.length; };
  setInterval(cvMBar, 300);
})();
