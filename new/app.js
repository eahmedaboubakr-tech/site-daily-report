'use strict';
/* Daily site report builder. Everything runs in the browser. Nothing is uploaded anywhere. */
const W = 1080, H = 1440;
const CATS = ['الأعمال المعمارية', 'الأعمال الإنشائية', 'الأعمال الميكانيكية', 'الأعمال الكهربائية', 'أعمال اللاندسكيب', 'أعمال القبو', 'أعمال الواجهات'];
const ROLES = ['مدير المشروع', 'مهندس موقع', 'مشرف', 'مراقب جودة', 'نجار', 'حداد', 'بنّاء', 'عامل لياسة', 'دهان', 'عامل بلاط', 'كهربائي', 'سباك', 'عامل'];
const COL = { dark: '#2b2b2b', sand: '#b8a58c', light: '#e6e1d9', grey: '#f3f1ed', line: '#8a7f70' };
const BASE_COL = Object.assign({}, COL);
const RPT_TPLS = [
  { id: 'classic', name: 'كلاسيك بيج', col: { dark: '#2b2b2b', sand: '#b8a58c', light: '#e6e1d9', grey: '#f3f1ed', line: '#8a7f70' }, bar: '#2b2b2b', barOn: true, lay: { band: false, tf: 'grey', cols: 0, fit: 'contain', tmax: 30 } },
  { id: 'blue', name: 'أزرق رسمي', col: { dark: '#12355b', sand: '#2a6fb0', light: '#d6e4f3', grey: '#eef4fa', line: '#4b7aa8' }, bar: '#12355b', barOn: true, lay: { band: true, tf: 'light', cols: 0, fit: 'contain', tmax: 32 } },
  { id: 'green', name: 'أخضر هندسي', col: { dark: '#1f4d3a', sand: '#4f9a77', light: '#d8eadf', grey: '#eff7f2', line: '#5c8f77' }, bar: '#1f4d3a', barOn: true, lay: { band: false, tf: 'grey', cols: 2, fit: 'cover', tmax: 30 } },
  { id: 'orange', name: 'برتقالي إنشائي', col: { dark: '#3b2a1a', sand: '#d9822b', light: '#f3dfc8', grey: '#fbf3ea', line: '#b0782f' }, bar: '#3b2a1a', barOn: true, lay: { band: true, tf: 'none', cols: 3, fit: 'cover', tmax: 34 } },
  { id: 'mono', name: 'رمادي أنيق', col: { dark: '#202124', sand: '#6b7280', light: '#e5e7eb', grey: '#f4f5f7', line: '#9aa0a6' }, bar: '#202124', barOn: true, lay: { band: false, tf: 'none', cols: 0, fit: 'contain', tmax: 28 } },
  { id: 'light', name: 'أبيض بسيط', col: { dark: '#333333', sand: '#8a8f98', light: '#ececec', grey: '#f7f7f7', line: '#bdbdbd' }, bar: '#ffffff', barOn: false, lay: { band: true, tf: 'none', cols: 0, fit: 'cover', tmax: 32 } }
];
const userTpls = () => { try { return JSON.parse(localStorage.getItem('n_rb_utpl') || '[]'); } catch (e) { return []; } };
const allTpls = () => RPT_TPLS.concat(userTpls());
let PGT = '';
function pgHdr() { const h = hdrS(); if (!PGT) return h; const t = allTpls().find(x => x.id === PGT); return t ? Object.assign({}, h, { bar: Object.assign({}, h.bar, { c: t.bar, on: t.barOn !== false }) }) : h; }
function tplApplyPage(id) { const k = SLIDE_KEYS[SEL] || ''; const b = (S.blocks || []).find(x => 'b:' + x.id === k); if (!b) return toast('اختر صفحة من المصغرات أولاً (الغلاف والخاتمة يتبعان قالب التقرير)'); if (id) b.tplId = id; else delete b.tplId; relayoutBlock(b); save(); renderAll(); toast('تم تطبيق القالب على هذه الصفحة فقط'); }
function applyTplCol(pid) { const t = allTpls().find(x => x.id === (pid || (S.settings || {}).tplId)); Object.assign(COL, BASE_COL, t ? t.col : {}); }
function tplApply(id) { const t = allTpls().find(x => x.id === id); if (!t) return; S.settings.tplId = id; const h = hdrS(); h.bar.c = t.bar; h.bar.on = t.barOn !== false; relayoutAll(); save(); renderAll(); toast('تم تطبيق قالب «' + t.name + '» على كل الصفحات'); }
function tplSaveCurrent() { const nm = (prompt('اسم القالب الجديد (يحفظ ألوان الصفحات والشريط الحالية):') || '').trim(); if (!nm) return; const h = hdrS(); const l = userTpls(); l.push({ id: 'u' + Date.now().toString(36), name: nm.slice(0, 24), col: Object.assign({}, COL), bar: h.bar.c, barOn: h.bar.on !== false, user: true }); try { localStorage.setItem('n_rb_utpl', JSON.stringify(l)); } catch (e) { return toast('تعذر حفظ القالب'); } if (window.buildTplRow) buildTplRow(); toast('تم حفظ القالب «' + nm + '»'); }
function tplDelete(id) { const l = userTpls().filter(x => x.id !== id); localStorage.setItem('n_rb_utpl', JSON.stringify(l)); if (window.buildTplRow) buildTplRow(); }
const fitSize = (text, w, h, max, min) => { const t = String(text || ''); const paras = t.split('\n'); for (let s = max; s >= min; s--) { const cpl = Math.max(4, Math.floor(w / (s * 0.56))); const lines = paras.reduce((n, p) => n + Math.max(1, Math.ceil(p.length / cpl)), 0); if (lines * s * 1.35 <= h) return s; } return min; };

const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const GKEYS = ['mp', 'qty', 'sup', 'works', 'pages'];
const GNAMES = { mp: 'العمالة والمعدات والكادر', qty: 'الكميات المنفذة', sup: 'التوريدات', works: 'الأعمال المنفذة', pages: 'صفحات إضافية (حرة)' };
const BTYPES = { canvas: 'صفحة حرة (مثل PowerPoint)', chart: 'رسم بياني', table: 'جدول', photos: 'عنوان ونص وصور', divider: 'صفحة عنوان فاصلة' };
const allKeys = () => GKEYS.concat((S.blocks || []).map(b => 'b:' + b.id));
const gName = k => { if (GNAMES[k]) return SN(k, GNAMES[k]); const b = (S.blocks || []).find(x => 'b:' + x.id === k); return b ? (b.title ? b.title + ' (' + BTYPES[b.type] + ')' : BTYPES[b.type]) : k; };
const SN = (k, d) => { const t = ((S.settings.secNames || {})[k]); return t && String(t).trim() ? String(t).trim() : d; };
function renameGrp(k) { const bi = (S.blocks || []).findIndex(x => 'b:' + x.id === k); const cur = bi >= 0 ? (S.blocks[bi].title || '') : SN(k, GNAMES[k] || ''); const v = prompt('اسم القسم الجديد (اتركه فارغاً للاسم الافتراضي):', cur); if (v === null) return; if (bi >= 0) S.blocks[bi].title = v.trim(); else { S.settings.secNames = S.settings.secNames || {}; S.settings.secNames[k] = v.trim(); S.settings.titles = S.settings.titles || {}; S.settings.titles[k] = v.trim(); } save(); renderAll(); }
const isOff = k => !!((S.settings && S.settings.off) || {})[k];
function setInc(k, on) { S.settings.off = S.settings.off || {}; if (on) delete S.settings.off[k]; else S.settings.off[k] = true; save(); renderAll(); }
const incBox = k => `<label style="display:block;background:#f3ede3;padding:8px;border-radius:8px;margin-bottom:8px"><input type="checkbox" ${isOff(k) ? '' : 'checked'} onchange="setInc('${k}',this.checked)"> ضمّن هذا القسم في التقرير</label><button class="sm" style="margin:0 0 8px" onclick="renameGrp('${k}')">✏️ تغيير اسم القسم</button>`;
const grpOrder = () => { const ak = allKeys(), o = ((S.settings && S.settings.order) || []).filter((k, i, a) => ak.includes(k) && a.indexOf(k) === i); ak.forEach(k => { if (!o.includes(k)) o.push(k); }); return o; };
function reorderGroups(arr, GM) { const nat = allKeys(), part = {}; nat.forEach((k, i) => { part[k] = arr.slice(GM[k], i + 1 < nat.length ? GM[nat[i + 1]] : GM.end); }); const mid = []; const pn = {}; grpOrder().forEach(k => { if (isOff(k)) return; const p = part[k] || []; pn[k] = [GM.mp + mid.length + 1, p.length]; p.forEach(x => mid.push(x)); }); if (arr[0] && arr[0].els) window.GPAGES = pn; return arr.slice(0, GM.mp).concat(mid, arr.slice(GM.end)); }
function updPageNums() { const P = window.GPAGES || {}; document.querySelectorAll('[data-pn]').forEach(e => { const p = P[e.dataset.pn]; e.textContent = p && p[1] ? (p[1] > 1 ? 'ص ' + p[0] + '–' + (p[0] + p[1] - 1) : 'ص ' + p[0]) : ''; }); }
function chartPng(b) {
  const cols = b.cols && b.cols.length ? b.cols : ['', ''], ch = b.chart || {}, ns = Math.max(1, cols.length - 1), rows = (b.rows || []).filter(r => r.some(x => String(x == null ? '' : x).trim() !== ''));
  const W2 = 1600, H2 = 900, c = document.createElement('canvas'); c.width = W2; c.height = H2; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W2, H2); g.direction = 'rtl';
  const colr = ['#2b2b2b', '#b8a58c', '#c0392b', '#2e7d32', '#1565c0', '#6a1b9a'], F = 'Tahoma, Arial, sans-serif';
  const data = Array.from({ length: ns }, (_, k) => { let acc = 0; return rows.map(r => { const v = parseFloat(cleanNum(r[k + 1])); if (isNaN(v)) return null; if (ch.cum) { acc += v; return acc; } return v; }); });
  const L = 150, R = 60, T0 = 70, B = 170, pw = W2 - L - R, ph = H2 - T0 - B;
  let mx = 0; data.forEach(d => d.forEach(v => { if (v != null && v > mx) mx = v; })); if (mx <= 0) mx = 1; const p10 = Math.pow(10, Math.floor(Math.log10(mx))), st = [1, 2, 2.5, 5, 10].map(m => m * p10).find(x => mx / x <= 8) || p10 * 10, top = Math.ceil(mx / st) * st;
  g.font = '26px ' + F; g.textBaseline = 'middle'; g.strokeStyle = '#ddd'; g.fillStyle = '#444'; g.lineWidth = 1.5;
  for (let v = 0; v <= top + 1e-9; v += st) { const y = T0 + ph - ph * v / top; g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke(); g.textAlign = 'right'; g.fillText(String(+v.toFixed(2)), L - 12, y); }
  const n = Math.max(1, rows.length), gx = i => L + pw * (n === 1 ? 0.5 : i / (n - 1)), bx = i => L + pw * (i + 0.5) / n;
  g.textAlign = 'center'; g.textBaseline = 'top'; rows.forEach((r, i) => { const x = ch.kind === 'bar' ? bx(i) : gx(i); g.fillStyle = '#444'; g.fillText(String(r[0] == null ? '' : r[0]).slice(0, 14), x, T0 + ph + 14); });
  g.strokeStyle = '#444'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(L, T0); g.lineTo(L, T0 + ph); g.lineTo(L + pw, T0 + ph); g.stroke();
  data.forEach((d, k) => {
    g.fillStyle = g.strokeStyle = colr[k % colr.length];
    if (ch.kind === 'bar') { const bw = pw / n / (ns + 1); d.forEach((v, i) => { if (v == null) return; const h = ph * v / top, x = bx(i) - bw * ns / 2 + k * bw; g.fillRect(x, T0 + ph - h, bw * 0.92, h); }); }
    else { g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); let st0 = false; d.forEach((v, i) => { if (v == null) { st0 = false; return; } const x = gx(i), y = T0 + ph - ph * v / top; if (!st0) { g.moveTo(x, y); st0 = true; } else g.lineTo(x, y); }); g.stroke(); d.forEach((v, i) => { if (v == null) return; g.beginPath(); g.arc(gx(i), T0 + ph - ph * v / top, 8, 0, 7); g.fill(); }); }
  });
  g.font = 'bold 30px ' + F; g.textBaseline = 'middle'; let lx = W2 - R; for (let k = 0; k < ns; k++) { const nm = String(cols[k + 1] || ''); g.textAlign = 'right'; g.fillStyle = colr[k % colr.length]; g.fillRect(lx - 34, H2 - 52, 34, 22); g.fillStyle = '#222'; g.fillText(nm, lx - 44, H2 - 41); lx -= 44 + g.measureText(nm).width + 50; }
  return c.toDataURL('image/png');
}
function addBlock(t) { S.blocks = S.blocks || []; const id = 'b' + Date.now().toString(36); S.blocks.push({ id, type: t, title: '', text: '', cols: t === 'chart' ? ['الفترة', 'المخطط', 'الفعلي'] : ['العمود 1', 'العمود 2', 'العمود 3'], rows: t === 'chart' ? [['1', '10', '8'], ['2', '25', '20'], ['3', '50', '38'], ['4', '75', '']] : [['', '', '']], photos: [], scale: 100, chart: { kind: 'line', cum: false } }); if (t === 'canvas') cvInit(S.blocks[S.blocks.length - 1]); openSet.add('b_' + id); save(); renderAll(); }
const TEMPLATES = {
  progress: { n: 'ملخص التقدم', t: 'table', title: 'ملخص التقدم', cols: ['البند', 'المخطط %', 'الفعلي %', 'الانحراف'], rows: 5 },
  scurve: { n: 'منحنى S (مخطط / فعلي)', t: 'chart', title: 'منحنى التقدم (S-Curve)', cols: ['الأسبوع', 'المخطط', 'الفعلي'], chart: { kind: 'line', cum: true }, data: [['1', '2', '1'], ['2', '5', '4'], ['3', '9', '7'], ['4', '14', '']] },
  lookahead: { n: 'الخطة القادمة (Look-ahead)', t: 'table', title: 'الأعمال المخطط تنفيذها', cols: ['النشاط', 'المسؤول', 'البدء', 'النهاية', 'ملاحظات'], rows: 6 },
  risks: { n: 'المخاطر والمشاكل', t: 'table', title: 'المخاطر والمشاكل', cols: ['الخطر / المشكلة', 'الأثر', 'الاحتمال', 'الإجراء المطلوب', 'المسؤول', 'الحالة'], rows: 5 },
  hse: { n: 'الصحة والسلامة (HSE)', t: 'table', title: 'الصحة والسلامة', cols: ['البند', 'اليوم', 'الإجمالي', 'ملاحظات'], data: [['حوادث', '', '', ''], ['شبه حوادث', '', '', ''], ['اجتماعات سلامة (Toolbox)', '', '', ''], ['مخالفات', '', '', ''], ['ساعات عمل آمنة', '', '', '']] },
  quality: { n: 'الجودة والفحوصات', t: 'table', title: 'الجودة والفحوصات', cols: ['الفحص', 'الموقع', 'النتيجة', 'ملاحظات'], rows: 5 },
  photolog: { n: 'سجل الصور', t: 'photos', title: 'سجل الصور', text: '' },
  rfi: { n: 'طلبات الاعتماد / الاستفسارات', t: 'table', title: 'طلبات الاعتماد والاستفسارات', cols: ['الرقم', 'الموضوع', 'تاريخ الإرسال', 'الحالة'], rows: 5 },
  kpi: { n: 'مؤشرات الأداء (KPI)', t: 'table', title: 'مؤشرات الأداء', cols: ['المؤشر', 'المستهدف', 'الفعلي', 'الحالة'], rows: 5 },
  notes: { n: 'ملاحظات', t: 'photos', title: 'ملاحظات', text: '' },
  sign: { n: 'التوقيعات والاعتماد', t: 'table', title: 'الاعتماد', cols: ['الاسم', 'الوظيفة', 'التوقيع', 'التاريخ'], rows: 3 }
};
function addTemplate(k) { const T = TEMPLATES[k]; if (!T) return; addBlock(T.t); const b = S.blocks[S.blocks.length - 1]; b.title = T.title; if (T.cols) b.cols = T.cols.slice(); if (T.chart) b.chart = Object.assign({}, T.chart); if (T.t === 'table' || T.t === 'chart') b.rows = T.data ? T.data.map(r => r.slice()) : Array.from({ length: T.rows || 4 }, () => T.cols.map(() => '')); if (T.text != null) b.text = T.text; save(); renderAll(); say('✔ تمت إضافة قسم "' + T.n + '". تجده في ترتيب الصفحات ويمكنك نقله وتعديله.', 'ok'); }
function chgType(i, t) { const b = S.blocks[i]; b.type = t; b.cols = b.cols && b.cols.length ? b.cols : ['العمود 1', 'العمود 2']; b.rows = b.rows || [b.cols.map(() => '')]; b.photos = b.photos || []; b.chart = b.chart || { kind: 'line', cum: false }; if (t === 'canvas') cvInit(b); save(); renderAll(); }
function delBlock(i) { if (!confirm('حذف هذا القسم؟ (يمكنك التراجع بزر للخلف)')) return; S.blocks.splice(i, 1); save(); renderAll(); }
function blkCol(i, k, d) { const b = S.blocks[i]; if (d > 0) { b.cols.push('عمود ' + (b.cols.length + 1)); b.rows.forEach(r => r.push('')); } else if (b.cols.length > 1) { b.cols.splice(k, 1); b.rows.forEach(r => r.splice(k, 1)); } save(); renderAll(); }
function blockUI(b, i) {
  const top = `<div class="row">${inp(`blocks.${i}.title`, b.title, 'العنوان')}<button class="sm red" onclick="delBlock(${i})">× حذف</button></div><label>شكل الصفحة (يمكن تغييره بدون فقد البيانات)</label><select onchange="chgType(${i},this.value)">${Object.keys(BTYPES).map(k => `<option value="${k}" ${b.type === k ? 'selected' : ''}>${BTYPES[k]}</option>`).join('')}</select><label>قالب هذه الصفحة</label><select onchange="tplApplyPage(this.value)"><option value="">قالب التقرير (الافتراضي)</option>${allTpls().map(t => `<option value="${t.id}" ${b.tplId === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</select>`;
  if (b.type === 'chart') { b.chart = b.chart || { kind: 'line', cum: false }; var chx = `<div class="row"><select onchange="S.blocks[${i}].chart.kind=this.value;save();renderAll()"><option value="line" ${b.chart.kind === 'line' ? 'selected' : ''}>خطي</option><option value="bar" ${b.chart.kind === 'bar' ? 'selected' : ''}>أعمدة</option></select><label style="white-space:nowrap"><input type="checkbox" ${b.chart.cum ? 'checked' : ''} onchange="S.blocks[${i}].chart.cum=this.checked;save();renderAll()"> تراكمي (منحنى S)</label></div><p class="hint">العمود الأول = التسمية (الشهر/الأسبوع)، وباقي الأعمدة = الخطوط (مثال: المخطط، الفعلي).</p>`; }
  if (b.type === 'table' && window.tableCtl) return top + tableCtl(b, i);
  if (b.type === 'table' || b.type === 'chart') return top + (b.type === 'chart' ? chx : rngU('blocks.' + i + '.fs', b.fs || 100, 60, 160, 'حجم خط الجدول', '%')) + `<label>الأعمدة</label>` + b.cols.map((c, k) => `<div class="row">${inp(`blocks.${i}.cols.${k}`, c, 'اسم العمود')}<button class="sm red" onclick="blkCol(${i},${k},-1)">×</button></div>`).join('') + `<button class="sm" onclick="blkCol(${i},0,1)">+ عمود</button><label>الصفوف</label>` + b.rows.map((r, ri) => `<div class="card"><div class="row">${b.cols.map((c, k) => inp(`blocks.${i}.rows.${ri}.${k}`, r[k], c)).join('')}<button class="sm red" onclick="del('blocks.${i}.rows',${ri})">×</button></div></div>`).join('') + `<button onclick="S.blocks[${i}].rows.push(S.blocks[${i}].cols.map(()=>''));save();renderAll()">+ إضافة صف</button>`;
  if (b.type === 'canvas') return top + cvUI(b);
  if (b.type === 'divider') return top + `<label>نص تحت العنوان (اختياري)</label><textarea rows="3" oninput="upd('blocks.${i}.text',this.value)">${esc(b.text)}</textarea>`;
  return top + (b.paras && window.parasCtl ? parasCtl(b, i) : '') + `<label>النص (اختياري)</label><textarea rows="4" oninput="upd('blocks.${i}.text',this.value)">${esc(b.text)}</textarea><label>الصور</label>${thumbs(`blocks.${i}.photos`, b.photos)}${rng(`blocks.${i}.scale`, b.scale, 40, 100, 'حجم الصور')}${plUI(`blocks.${i}`, b)}<input type="file" accept="image/*" multiple onchange="addPhotos('blocks.${i}.photos',this.files)">`;
}

function moveEdge(i, where) { const o = grpOrder(), v = o.filter(k => !isOff(k)), k = v[i]; if (!k) return; const rest = o.filter(x => x !== k); S.settings.order = where === 'start' ? [k].concat(rest) : rest.concat([k]); openSet.add('so'); save(); renderAll(); }
function moveGrp(i, d) { const o = grpOrder(), v = o.filter(k => !isOff(k)), j = i + d; if (j < 0 || j >= v.length) return; const a = o.indexOf(v[i]), b = o.indexOf(v[j]); [o[a], o[b]] = [o[b], o[a]]; S.settings.order = o; openSet.add('so'); save(); renderAll(); }
const dispOrder = () => { const o = grpOrder(); return o.filter(k => !isOff(k)).concat(o.filter(k => isOff(k))); };
function delGrp(k) { const bi = (S.blocks || []).findIndex(x => 'b:' + x.id === k); if (bi >= 0) delBlock(bi); }
const qtyRows = () => (S.qty || []).filter(r => ['item', 'unit', 'qty', 'total'].some(k => String(r[k] == null ? '' : r[k]).trim() !== ''));
const blank = () => ({ settings: { noCover: false, noEnd: false, toc: { on: false }, project: '', title: 'التقرير اليومي', date: todayStr(), logos: [], hero: '', logoScale: [100, 100, 100, 100], fontScale: 100, heroScale: 100, sheet: { scale: 100, dx: 0, dy: 0, wItem: 100, wContr: 100, wPlace: 100, rowH: 100 } }, manpower: { rows: [], image: '', staff: [], labor: [], equip: [] }, qty: [], supplies: [], works: [], pages: [], blocks: [] });
let S = blank();
const normalize = () => { S = Object.assign(blank(), S); try { const sv = (S.settings && S.settings.ver) || 0; if (sv < 76 && ((S.blocks || []).length + (S.pages || []).length) >= 8 && !window.__verWarned) { window.__verWarned = 1; setTimeout(() => { try { alert('هذا التقرير محفوظ من نسخة قديمة من الموقع (صفحاته مستوردة بالتنسيق القديم).\nلتطبيق التنسيق الجديد: من تبويب ملف اضغط "مسح التقرير الحالي" ثم أعد استيراد ملف PowerPoint.'); } catch (e) { } }, 2500); } if (S.settings) S.settings.ver = 76; } catch (e) { } S.settings = Object.assign(blank().settings, S.settings); S.manpower = Object.assign(blank().manpower, S.manpower); S.qty = S.qty || []; S.pages = S.pages || []; S.blocks = S.blocks || []; S.manpower.image = ''; S.settings.sheet = Object.assign({ scale: 100, dx: 0, dy: 0, wItem: 100, wContr: 100, wPlace: 100, rowH: 100 }, S.settings.sheet); if (!S.settings.mpMerged) { S.settings.mpMerged = true; const mr = S.manpower.rows || []; if (mr.length) { const st = S.manpower.staff = S.manpower.staff || [], ex = new Set(st.map(x => String(x.role || '').trim())); mr.forEach(r => { const role = String(r.role || '').trim(), c = String(r.count == null ? '' : r.count).trim(); if (role && c !== '' && !ex.has(role)) { st.push({ role: role + (String(r.company || '').trim() ? ' (' + String(r.company).trim() + ')' : ''), count: c }); ex.add(role); } }); } } };
const openSet = new Set(['sp', 's1']);

/* ---------- storage (IndexedDB, with localStorage fallback) ---------- */
const DB = {
  open() { return new Promise((res, rej) => { const r = indexedDB.open('reportsys', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async get(k) { try { const db = await this.open(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); } catch (e) { try { return JSON.parse(localStorage.getItem('dr_' + k)); } catch (e2) { return null; } } },
  async set(k, v) { try { const db = await this.open(); await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { try { localStorage.setItem('dr_' + k, JSON.stringify(v)); } catch (e2) { toast('تعذر الحفظ التلقائي، اعمل نسخة احتياطية'); } } }
};
const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const setInd = (t, ok) => { const e = document.getElementById('savedInd'); if (e) { e.textContent = t; e.style.color = ok ? '#9fe0b4' : '#ffd37a'; } };
const HIST = { undo: [], redo: [], cur: null, pool: [], map: new Map(), t: null };
const hId = v => { let i = HIST.map.get(v); if (i == null) { i = HIST.pool.length; HIST.pool.push(v); HIST.map.set(v, i); } return i; };
const hPack = o => JSON.stringify(o, (k, v) => typeof v === 'string' && v.length > 200 && v.startsWith('data:') ? { __i: hId(v) } : v);
const hUnpack = t => JSON.parse(t, (k, v) => v && typeof v === 'object' && !Array.isArray(v) && v.__i != null && Object.keys(v).length === 1 ? HIST.pool[v.__i] : v);
function hBtns() { const u = document.getElementById('undoBtn'), r = document.getElementById('redoBtn'); if (u) { u.disabled = !HIST.undo.length; u.style.opacity = HIST.undo.length ? 1 : .45; } if (r) { r.disabled = !HIST.redo.length; r.style.opacity = HIST.redo.length ? 1 : .45; } }
function hCapture() { clearTimeout(HIST.t); const p = hPack(S); if (p === HIST.cur) return; if (HIST.cur != null) { HIST.undo.push(HIST.cur); if (HIST.undo.length > 40) HIST.undo.shift(); HIST.redo = []; } HIST.cur = p; hBtns(); }
async function hApply(t) { S = hUnpack(t); normalize(); await DB.set('state', S); renderAll(); HIST.cur = hPack(S); hBtns(); setInd('✓ ' + nowHM(), true); }
async function undo() { hCapture(); if (!HIST.undo.length) return toast('لا يوجد شيء للتراجع عنه'); HIST.redo.push(HIST.cur); await hApply(HIST.undo.pop()); toast('تراجع'); }
async function redo() { hCapture(); if (!HIST.redo.length) return toast('لا يوجد شيء للإعادة'); HIST.undo.push(HIST.cur); await hApply(HIST.redo.pop()); toast('إعادة'); }
document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(), t = e.target, inTxt = t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|file|button)$/.test(t.type)) || t.isContentEditable); if (inTxt) return; if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); } });
let saveT; const save = () => { clearTimeout(HIST.t); HIST.t = setTimeout(hCapture, 500); setInd('● تعديلات غير محفوظة', false); clearTimeout(saveT); saveT = setTimeout(async () => { await DB.set('state', S); setInd('✓ حفظ تلقائي ' + nowHM(), true); }, 400); };
async function saveNow() { clearTimeout(saveT); await saveReport(); toast('تم الحفظ'); setInd('✓ تم الحفظ ' + nowHM(), true); }

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function say(m, kind, act) { let b = document.getElementById('sayBox'); if (!b) { b = document.createElement('div'); b.id = 'sayBox'; b.style.cssText = 'position:fixed;top:56px;left:50%;transform:translateX(-50%);width:min(94vw,520px);z-index:9999;border-radius:10px;padding:12px 40px 12px 14px;font-size:15px;line-height:1.6;box-shadow:0 6px 24px rgba(0,0,0,.35);direction:rtl;text-align:right;white-space:pre-line;max-height:60vh;overflow:auto'; const x = document.createElement('button'); x.textContent = '×'; x.style.cssText = 'position:absolute;top:6px;left:8px;border:0;background:transparent;font-size:22px;cursor:pointer;color:inherit'; x.onclick = () => { b.style.display = 'none'; }; b.appendChild(x); const tx = document.createElement('div'); tx.id = 'sayTx'; b.appendChild(tx); document.body.appendChild(b); }
  b.style.display = 'block'; b.style.background = kind === 'err' ? '#b3261e' : kind === 'ok' ? '#1b6e3a' : '#222'; b.style.color = '#fff'; document.getElementById('sayTx').textContent = m; { const old = b.querySelectorAll('.sayAct'); old.forEach(x => x.remove()); const acts = act && Array.isArray(act[0]) ? act : (act ? [act] : []); let anchor = document.getElementById('sayTx'); acts.forEach(ac => { const a = document.createElement('button'); a.className = 'sayAct'; a.textContent = ac[0]; a.style.cssText = 'margin-top:8px;margin-left:6px;padding:6px 12px;border:0;border-radius:6px;background:#fff;color:#222;font-size:14px;cursor:pointer'; a.onclick = () => { b.style.display = 'none'; ac[1](); }; anchor.after(a); anchor = a; }); } clearTimeout(say.t); if (kind === 'ok') say.t = setTimeout(() => { b.style.display = 'none'; }, 15000); }
window.addEventListener('error', e => { if (e && e.message && !/ResizeObserver/.test(e.message)) say('حدث خطأ غير متوقع: ' + e.message, 'err'); });
window.addEventListener('unhandledrejection', e => say('تعذر إتمام العملية: ' + ((e.reason && e.reason.message) || e.reason || ''), 'err'));
async function pick(inp, fn) { const f = inp.files && inp.files[0]; if (!f) { return say('لم يتم اختيار ملف', 'err'); } say('تم اختيار الملف: ' + f.name + ' (' + Math.round(f.size / 1024) + ' KB) ... جاري القراءة'); let g; try { g = new File([await f.arrayBuffer()], f.name, { type: f.type }); } catch (e) { inp.value = ''; return say('تعذر قراءة الملف من الجهاز. جرّب نسخه إلى ذاكرة الهاتف ثم اختياره مرة أخرى.', 'err'); } inp.value = ''; try { await fn(g); } catch (e) { console.error(e); say('فشلت العملية: ' + (e && e.message || e), 'err'); } }
function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3200); }
function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  const names = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  return d + ' – ' + names[m - 1] + ' ' + y;
}
function readImg(file, max, png) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      try {
        const k = Math.min(1, max / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round((im.naturalWidth || im.width) * k)); c.height = Math.max(1, Math.round((im.naturalHeight || im.height) * k));
        const x = c.getContext('2d'); if (!png) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
        x.drawImage(im, 0, 0, c.width, c.height);
        const out = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.8);
        c.width = c.height = 0; im.src = ''; URL.revokeObjectURL(u); res(out);
      } catch (e) { URL.revokeObjectURL(u); rej(e); }
    };
    im.onerror = e => { URL.revokeObjectURL(u); rej(e); }; im.src = u;
  });
}
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
async function cropCover(src, w, h) { // returns jpeg dataURL cropped to w:h
  const im = await loadImg(src); if (!im) return src;
  const sc = 1.5, cw = Math.round(w * sc), ch = Math.round(h * sc);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
  const k = Math.max(cw / im.width, ch / im.height), dw = im.width * k, dh = im.height * k;
  x.drawImage(im, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', 0.85);
}
async function fitContain(src, bx, by, bw, bh) { const im = await loadImg(src); if (!im) return { x: bx, y: by, w: bw, h: bh }; const k = Math.min(bw / im.width, bh / im.height); const w = im.width * k, h = im.height * k; return { x: bx + (bw - w) / 2, y: by + (bh - h) / 2, w, h }; }

/* ---------- slide model ---------- */
const R = (x, y, w, h, o = {}) => Object.assign({ t: 'rect', x, y, w, h }, o);
const T = (x, y, w, h, text, o = {}) => { const e = Object.assign({ t: 'text', x, y, w, h, text, size: 32, color: '#222', align: 'center', valign: 'middle' }, o); e.size = Math.max(6, e.size * ((S.settings.fontScale || 100) / 100)); return e; };
function scaleEl(e, k) { k = +k; if (!k || k === 100) return e; const f = k / 100; e.x += e.w * (1 - f) / 2; e.y += e.h * (1 - f) / 2; e.w *= f; e.h *= f; return e; }
function scaleFrom(s, n0, k) { for (let i = n0; i < s.els.length; i++) if (s.els[i].t === 'img') scaleEl(s.els[i], k); }
const I = (x, y, w, h, src, o = {}) => Object.assign({ t: 'img', x, y, w, h, src, fit: 'cover' }, o);

const LB = d => { const t = ((S.settings.labels || {})[d]); return t && String(t).trim() ? String(t).trim() : d; };
const LB_KEYS = ['الكادر الإداري والهندسي', 'المعدات بالموقع', 'م', 'البند', 'المقاول', 'العدد', 'مكان العمل', 'التخصص', 'المعدة / الماكينة', 'المعدة', 'الملخص', 'المجموع', 'إجمالي المعدات', 'إجمالي العمالة', 'إجمالي الكادر الإداري والهندسي', 'الإجمالي العام'];
function setLB(k, v) { S.settings.labels = S.settings.labels || {}; S.settings.labels[k] = v; save(); renderPreview(); }
const TT = (k, d) => { const t = (S.settings.titles || {})[k]; return t && String(t).trim() ? String(t).trim() : d; };
const TITLE_KEYS = [['mp', 'الكادر الفني'], ['sheet', 'بيان أعداد اليد العاملة والمعدات بالموقع'], ['qty', 'الكميات المنفذة'], ['sup', 'التوريدات الخاصة بالمشروع'], ['works', 'الأعمال المنفذة بالمشروع'], ['end', 'نهاية التقرير اليومي'], ['toc', 'فهرس التقرير']];
function setTitle(k, v) { S.settings.titles = S.settings.titles || {}; S.settings.titles[k] = v; save(); renderPreview(); }
const logoMode = st => st.logoMode || (st.coverOnly ? 'cover' : st.hideCoverLogos ? 'rest' : 'all');
function headerEls(slide) {
  const st = S.settings, logos = st.logos.filter(Boolean);
  const els = [];
  const lm = logoMode(st), showHead = !(lm === 'cover' && !slide.cover);
  const hideL = lm === 'none' || !!(slide.cover && lm === 'rest');
  { const wm = wmS(); if (wm.img && wm.on) { const ww = W * wm.size / 100, wh = Math.min(Hc() * 0.8, ww * 1.2); els.push(I((W - ww) / 2, (Hc() - wh) / 2, ww, wh, wm.img, { fit: 'contain', opacity: wm.op / 100 })); } }
  const hs = pgHdr(); if (showHead) els.push(R(0, 0, W, 134, { fill: hs.bar.on ? hs.bar.c : '' }));
  if (!showHead || hideL) { } else if (logos.length) {
    const fill = st.logoFill !== false, n = logos.length, gap = fill ? 16 : 14, sw = fill ? (W - 40 - gap * (n - 1)) / n : Math.min(250, (W - 40 - gap * (n - 1)) / n), tot = n * sw + (n - 1) * gap;
    let x0 = (W - tot) / 2;
    st.logos.forEach((l, i) => { if (!l) return; const x = x0 + (n - 1 - i) * (sw + gap); const k = fill ? 100 : ((st.logoScale || [])[i] || 100); els.push(scaleEl(R(x, 18, sw, 98, { fill: hs.tile.on ? hs.tile.c : '', r: 14 }), k)); els.push(scaleEl(I(x + 10, 24, sw - 20, 86, l, { fit: 'contain' }), k)); });
  } else els.push(T(20, 10, W - 40, 114, st.project || 'التقرير اليومي', { color: (hs.bar.on ? isDark(hs.bar.c) : false) ? '#fff' : '#222', size: 34, bold: true }));
  slide.els.unshift(...els.slice(0, els.length));
}
function tableCell(els, x, y, w, h, text, o = {}) {
  els.push(Object.assign(R(x, y, w, h, { fill: o.fill || '#fff', line: COL.line }), { tc: 1 }));
  { const pm = /^\s*(\d{1,3}(?:[.,]\d+)?)\s*%\s*$/.exec(String(text == null ? '' : text)); if (pm && !(o.text && o.text.color === '#fff')) { const pp = Math.min(100, parseFloat(pm[1].replace(',', '.'))) / 100; if (pp > 0) els.push(Object.assign(R(x + w - 4 - (w - 8) * pp, y + h - 14, (w - 8) * pp, 8, { fill: COL.sand }), { tc: 1 })); } }
  els.push(Object.assign(T(x + 4, y, w - 8, h, text, Object.assign({ size: 26 }, o.text || {})), { tc: 1 }));
}
const DIMC = {};
function dimsOf(src) { // width/height from the image header, no decoding
  if (DIMC[src]) return DIMC[src]; let r = { w: 4, h: 3 };
  try {
    const b = atob(src.slice(src.indexOf(',') + 1, src.indexOf(',') + 1 + 262144).replace(/=+$/, '').slice(0, 262140 - (262140 % 4))), u = i => b.charCodeAt(i);
    if (u(0) === 0x89 && u(1) === 0x50) r = { w: (u(16) << 24 | u(17) << 16 | u(18) << 8 | u(19)) >>> 0, h: (u(20) << 24 | u(21) << 16 | u(22) << 8 | u(23)) >>> 0 };
    else { let p = 2; while (p < b.length - 9) { if (u(p) !== 0xFF) { p++; continue; } const m = u(p + 1); if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { r = { h: u(p + 5) << 8 | u(p + 6), w: u(p + 7) << 8 | u(p + 8) }; break; } p += 2 + (u(p + 2) << 8 | u(p + 3)); } }
  } catch (e) { }
  if (!(r.w > 0 && r.h > 0)) r = { w: 4, h: 3 }; return (DIMC[src] = r);
}
async function rotPhoto(path, i) {
  const a = path.split('.').reduce((o, k) => o[k], S), src = a[i], im = await loadImg(src); if (!im) return;
  const c = document.createElement('canvas'); c.width = im.height; c.height = im.width; const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(im, 0, 0);
  a[i] = src.startsWith('data:image/png') ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9); save(); renderAll();
}
const plOf = it => { const p = it.pl = it.pl || {}; if (p.per == null) p.per = 0; if (!p.frame) p.frame = 'auto'; if (!p.fit) p.fit = 'cover'; return p; };
const mmU = () => pgW() / (docSize()[0] / 1440 * 25.4);
const GAPMM = cfg => cfg && cfg.gap != null ? +cfg.gap : 1.5, PADMM = cfg => cfg && cfg.pad != null ? +cfg.pad : 0;
const PER = (cfg, def) => (cfg && cfg.per) || def || 6;
function setPl(path, k, v) { const it = path.split('.').reduce((a, x) => a[x], S); plOf(it)[k] = (k === 'per' || k === 'gap' || k === 'pad') ? +v : v; save(); renderAll(); }
function setPlLive(path, k, v, el) { const it = path.split('.').reduce((a, x) => a[x], S); plOf(it)[k] = +v; if (el && el.previousElementSibling) el.previousElementSibling.querySelector('b').textContent = v + ' مم'; save(); }
const plUI = (path, it) => { const c = plOf(it), o = (k, arr) => arr.map(a => `<option value="${a[0]}" ${c[k] === a[0] ? 'selected' : ''}>${a[1]}</option>`).join(''); return `<details class="plbox"><summary>تنسيق الصور (عدد، إطار، ملاءمة)</summary>
    <label>عدد الصور في الصفحة: <select onchange="setPl('${path}','per',this.value)">${o('per', [[0, 'تلقائي'], [1, '١'], [2, '٢'], [4, '٤'], [6, '٦']])}</select></label>
    <label>شكل الإطار: <select onchange="setPl('${path}','frame',this.value)">${o('frame', [['auto', 'تلقائي'], ['p', 'طولي (رأسي)'], ['l', 'عرضي (أفقي)'], ['sq', 'مربع']])}</select></label>
    <label>ملاءمة الصورة: <select onchange="setPl('${path}','fit',this.value)">${o('fit', [['cover', 'ملء الإطار (قص الأطراف)'], ['contain', 'الصورة كاملة (بدون قص)'], ['auto', 'ملاءمة تلقائية (حسب شكل كل صورة)']])}</select></label>
    <label>المسافة بين الصور: <b>${GAPMM(c)} مم</b></label><input type="range" min="0" max="30" step="0.5" value="${GAPMM(c)}" oninput="setPlLive('${path}','gap',this.value,this)" onchange="renderAll()">
    <label>الهامش حول الصور: <b>${PADMM(c)} مم</b></label><input type="range" min="0" max="40" step="0.5" value="${PADMM(c)}" oninput="setPlLive('${path}','pad',this.value,this)" onchange="renderAll()"></details>`; };
const colsFor = (n, frame) => { if (n <= 1) return 1; if (frame === 'l') return n <= 2 ? 1 : 2; return n <= 4 ? 2 : 3; };
const frameAR = f => f === 'p' ? 3 / 4 : f === 'l' ? 4 / 3 : f === 'sq' ? 1 : 0;
function photoGrid(s, chunk, ay, ah, cfg) {
  const ph = cfg || { frame: 'auto', fit: 'cover' }, n = chunk.length, u = mmU(), g = GAPMM(ph) * u, pad = PADMM(ph) * u;
  const legacy = ph.frame === 'auto' && ph.fit === 'cover', autoFit = ph.fit === 'auto', LD = isLand(), kf = LD ? W / Hc() : 1;
  if (LD) { ay *= kf; ah *= kf; }
  const aw = (LD ? pgW() - 60 : 1020) - 2 * pad, x0 = 30 + pad; ay += pad; ah -= 2 * pad;
  const land = chunk.filter(c => { const d = dimsOf(c); return d.w >= d.h; }).length, fr = autoFit && ph.frame === 'auto' ? (land * 2 >= n ? 'l' : 'p') : ph.frame;
  const cols = legacy ? (n <= 2 ? n : n === 3 ? 3 : n === 4 ? 2 : 3) : colsFor(n, fr), rows = Math.ceil(n / cols), ar = autoFit ? 0 : frameAR(ph.frame);
  let cw = (aw - g * (cols - 1)) / cols, chh = (ah - g * (rows - 1)) / rows;
  if (legacy && n === 1) cw = Math.min(aw, ah * (LD ? 1.5 : 0.65));
  if (legacy && n === 3) chh = Math.min(chh, 760 * kf);
  const totH = rows * chh + (rows - 1) * g, y0 = (legacy && n === 3) ? ay + (ah - totH) / 2 : ay, totW = cols * cw + (cols - 1) * g, xs = x0 + (aw - totW) / 2;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols), off = (cols - inRow) * (cw + g) / 2;
    let w = cw, h = chh; if (ar) { w = Math.min(cw, chh * ar); h = w / ar; } else if (autoFit) { const d = dimsOf(chunk[i]), q = d.w / d.h; w = Math.min(cw, chh * q); h = w / q; }
    const x = xs + off + c * (cw + g) + (cw - w) / 2, y = y0 + r * (chh + g) + (chh - h) / 2;
    s.els.push(I(x, y, w, h, chunk[i], { r: 14 * kf, shadow: true, fit: ph.fit === 'cover' ? 'cover' : 'contain', fin: LD }));
  }
}
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
function mpTables() { // [{title, cols:[[h,w]], rows:[[...]], foot:[[...]]}]
  const mp = S.manpower, out = [];
  if ((mp.labor || []).length) {
    const rows = mp.labor.map((r, i) => [String(i + 1), r.item || '', r.contractor || '', r.count === '' || r.count == null ? '' : String(r.count), r.place || '']);
    const by = {}; mp.labor.forEach(r => { const k = (r.contractor || '—').trim(); by[k] = (by[k] || 0) + num(r.count); });
    const tot = mp.labor.reduce((a, r) => a + num(r.count), 0);
    const foot = Object.keys(by).map(k => ['', 'إجمالي ' + k, '', String(by[k]), '']).concat([['', 'إجمالي العمالة', '', String(tot), '']]);
    out.push({ title: TT('sheet', 'بيان أعداد اليد العاملة بالموقع'), cols: [['م', 50], ['البند', 400], ['المقاول', 200], ['العدد', 90], ['مكان العمل', 280]], rows, foot });
  }
  if ((mp.staff || []).length) {
    const tot = mp.staff.reduce((a, r) => a + num(r.count), 0), lab = (mp.labor || []).reduce((a, r) => a + num(r.count), 0), eq = (mp.equip || []).reduce((a, r) => a + num(r.count), 0);
    out.push({ title: LB('الكادر الإداري والهندسي'), cols: [[LB('م'), 70], [LB('التخصص'), 700], [LB('العدد'), 250]], rows: mp.staff.map((r, i) => [String(i + 1), r.role || '', String(r.count == null ? '' : r.count)]),
      foot: [['', LB('إجمالي الكادر الإداري والهندسي'), String(tot)], ['', LB('إجمالي العمالة'), String(lab)], ['', 'الإجمالي العام (الكادر + العمالة)', String(tot + lab)], ['', 'عدد المعدات', String(eq)]] });
  }
  const eqs = (mp.equip || []).filter(r => num(r.count) > 0);
  if (eqs.length) out.push({ title: LB('المعدات بالموقع'), cols: [[LB('م'), 70], [LB('المعدة / الماكينة'), 700], [LB('العدد'), 250]], rows: eqs.map((r, i) => [String(i + 1), r.name || '', String(r.count)]), foot: [['', LB('إجمالي المعدات'), String(eqs.reduce((a, r) => a + num(r.count), 0))]] });
  return out;
}

function sheetData() {
  const mp = S.manpower, by = {};
  (mp.labor || []).forEach(r => { const k = (r.contractor || '—').trim() || '—'; by[k] = (by[k] || 0) + num(r.count); });
  const staffT = (mp.staff || []).reduce((a, r) => a + num(r.count), 0), labT = (mp.labor || []).reduce((a, r) => a + num(r.count), 0);
  const eq = (mp.equip || []).filter(r => num(r.count) > 0), eqT = eq.reduce((a, r) => a + num(r.count), 0);
  const summary = Object.keys(by).map(k => [k, String(by[k])]).concat([[LB('إجمالي العمالة'), String(labT)], [LB('إجمالي الكادر الإداري والهندسي'), String(staffT)], [LB('الإجمالي العام'), String(staffT + labT)], [LB('إجمالي المعدات'), String(eqT)]]);
  return { labor: (mp.labor || []).map((r, i) => [String(i + 1), r.item || '', r.contractor || '', r.count == null ? '' : String(r.count), r.place || '']), staff: (mp.staff || []).map(r => [r.role || '', String(r.count == null ? '' : r.count)]), equip: eq.map(r => [r.name || '', String(r.count)]), summary, staffT, eqT, nSum: Object.keys(by).length };
}
function onePageSheet() {
  const d = sheetData(), st = S.settings; const s = { els: [] };
  s.els.push(T(20, 145, W - 40, 60, TT('sheet', 'بيان أعداد اليد العاملة والمعدات بالموقع'), { size: 34, bold: true, bind: 'settings.titles.sheet' }));
  const top = 215, bottomLimit = 1415, gap = 14;
  const half = Math.ceil(d.labor.length / 2), bottomRows = Math.max(d.staff.length + 2, d.equip.length + 2, d.summary.length + 1);
  const totalRows = (half + 1) + (bottomRows + 0);
  const sh = st.sheet || {}; let rh = Math.floor((bottomLimit - top - gap - 22) / Math.max(1, totalRows)); rh = Math.max(16, Math.min(44, rh)); rh = Math.max(12, Math.round(rh * (sh.rowH || 100) / 100));
  const fs = Math.max(9, Math.round(rh * 0.52));
  const mini = (x, y, cols, rows, fills) => {
    let yy = y; rows.forEach((cells, ri) => { let xx = x + cols.reduce((a, c) => a + c[1], 0); cols.forEach((c, ci) => { xx -= c[1]; const t = cells[ci] == null ? '' : String(cells[ci]); const f = ri === 0 && fills.head ? fills.head : (cells.foot ? COL.sand : (ri % 2 ? COL.grey : '#fff')); const lim = c[1] / (fs * 0.5); const size = t.length > lim * 1.8 ? Math.max(7, Math.round(fs * 0.62)) : (t.length > lim ? Math.max(8, Math.round(fs * 0.8)) : fs); s.els.push(R(xx, yy, c[1], rh, { fill: f, line: COL.line })); s.els.push(T(xx + 2, yy, c[1] - 4, rh, t, { size, bold: ri === 0 || !!cells.foot, color: ri === 0 && fills.head ? '#fff' : '#222' })); }); yy += rh; }); return yy;
  };
  const vw = [226 * (sh.wItem || 100) / 100, 90 * (sh.wContr || 100) / 100, 116 * (sh.wPlace || 100) / 100], vs = vw.reduce((a, b) => a + b, 0), vk = 432 / vs;
  const lc = [[LB('م'), 34], [LB('البند'), Math.round(vw[0] * vk)], [LB('المقاول'), Math.round(vw[1] * vk)], [LB('العدد'), 44], [LB('مكان العمل'), 432 - Math.round(vw[0] * vk) - Math.round(vw[1] * vk)]];
  const hd = lc.map(c => c[0]);
  const A = d.labor.slice(0, half), B = d.labor.slice(half);
  mini(30 + 510 + 0, top, lc, [hd].concat(A), { head: COL.dark }); // right-hand table is first in RTL reading
  if (B.length) mini(30, top, lc, [hd].concat(B), { head: COL.dark });
  const y2 = top + (half + 1) * rh + gap;
  const sc = [[LB('التخصص'), 330], [LB('العدد'), 70]], ec = [[LB('المعدة / الماكينة'), 260], [LB('العدد'), 70]], mc = [[LB('الملخص'), 220], [LB('العدد'), 60]];
  const srows = [sc.map(c => c[0])].concat(d.staff); const sf = [LB('المجموع'), String(d.staffT)]; sf.foot = true; srows.push(sf);
  mini(1050 - 400, y2, sc, srows, { head: COL.dark });
  const erows = [ec.map(c => c[0])].concat(d.equip); const ef = [LB('إجمالي المعدات'), String(d.eqT)]; ef.foot = true; erows.push(ef);
  if (d.equip.length) mini(1050 - 400 - gap - 330, y2, ec, erows, { head: COL.dark });
  const mrows = [mc.map(c => c[0])].concat(d.summary.map((r, i) => { const a = r.slice(); if (i >= d.nSum) a.foot = true; return a; }));
  mini(30, y2, mc, mrows, { head: COL.dark });
  // fit everything on exactly one page, then apply the user's scale and position
  let maxY = 0; s.els.forEach((e, i) => { if (i > 0) maxY = Math.max(maxY, e.y + e.h); });
  const kf = maxY > bottomLimit ? (bottomLimit - top) / (maxY - top) : 1, k = kf * (sh.scale || 100) / 100;
  s.els.forEach((e, i) => { if (i === 0) return; e.x = W / 2 + (e.x - W / 2) * k + (sh.dx || 0); e.y = top + (e.y - top) * k + (sh.dy || 0); e.w *= k; e.h *= k; if (e.t === 'text') e.size = Math.max(4, e.size * k); });
  headerEls(s); return s;
}

/* ---------- exact Excel grid (snapshot of the imported sheet) ---------- */
async function xlsxFonts(buf, sheetName) { // per-cell font size (pt) and bold, read from the raw xlsx styles
  const out = {}; try {
    if (!(await ensureLib('JSZip'))) return out;
    const zip = await JSZip.loadAsync(buf), rd = async p => { const f = zip.file(p); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; };
    const wbx = await rd('xl/workbook.xml'), rels = await rd('xl/_rels/workbook.xml.rels'), st = await rd('xl/styles.xml'); if (!wbx || !rels || !st) return out;
    const sh = [...wbx.getElementsByTagName('sheet')].find(e => e.getAttribute('name') === sheetName); if (!sh) return out;
    const rid = sh.getAttribute('r:id'), rel = [...rels.getElementsByTagName('Relationship')].find(e => e.getAttribute('Id') === rid); if (!rel) return out;
    let tg = rel.getAttribute('Target'); tg = tg.startsWith('/') ? tg.slice(1) : 'xl/' + tg;
    const sx = await rd(tg); if (!sx) return out;
    const fonts = [...st.getElementsByTagName('fonts')[0].getElementsByTagName('font')].map(f => { const z = f.getElementsByTagName('sz')[0]; return { sz: z ? +z.getAttribute('val') : 11, b: !!f.getElementsByTagName('b')[0] && f.getElementsByTagName('b')[0].getAttribute('val') !== '0' }; });
    const xfs = [...st.getElementsByTagName('cellXfs')[0].getElementsByTagName('xf')].map(x => fonts[+x.getAttribute('fontId') || 0] || { sz: 11, b: false });
    [...sx.getElementsByTagName('c')].forEach(c => { const i = +c.getAttribute('s'); if (xfs[i]) out[c.getAttribute('r')] = xfs[i]; });
  } catch (e) { console.warn('fonts', e); } return out;
}
function buildGrid(ws, wb, fonts) {
  const rg = XLSX.utils.decode_range(ws['!ref']); let r0 = 1e9, r1 = -1, c0 = 1e9, c1 = -1;
  for (let r = rg.s.r; r <= rg.e.r; r++) for (let c = rg.s.c; c <= rg.e.c; c++) { const x = ws[XLSX.utils.encode_cell({ r, c })]; if (x && x.v != null && String(x.v).trim() !== '') { r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); } }
  if (r1 < 0) return null;
  const cols = ws['!cols'] || [], rows = ws['!rows'] || [], mg = ws['!merges'] || [];
  const colw = [], rowh = []; for (let c = c0; c <= c1; c++) colw.push(Math.max(8, (cols[c] && (cols[c].wpx || (cols[c].wch && cols[c].wch * 7))) || 64));
  for (let r = r0; r <= r1; r++) rowh.push(Math.max(8, (rows[r] && (rows[r].hpx || (rows[r].hpt && rows[r].hpt * 4 / 3))) || 20));
  const span = {}, covered = {};
  mg.forEach(m => { if (m.e.r < r0 || m.s.r > r1 || m.e.c < c0 || m.s.c > c1) return; const rs = Math.min(m.e.r, r1) - Math.max(m.s.r, r0) + 1, cs = Math.min(m.e.c, c1) - Math.max(m.s.c, c0) + 1; span[m.s.r + ',' + m.s.c] = [rs, cs]; for (let r = m.s.r; r <= m.e.r; r++) for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) covered[r + ',' + c] = 1; });
  const fillOf = st => { if (!st || st.patternType !== 'solid' || !st.fgColor) return ''; const f = st.fgColor; if (f.rgb && /^[0-9a-f]{6}$/i.test(f.rgb)) return '#' + f.rgb; if (f.theme === 0 || f.theme === 1) { const t = f.tint || 0, v = Math.round(255 * (f.theme === 0 ? 1 + t : t)); return '#' + [v, v, v].map(x => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join(''); } return ''; };
  const cells = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (covered[r + ',' + c]) continue; const x = ws[XLSX.utils.encode_cell({ r, c })]; const sp = span[r + ',' + c] || [1, 1];
    let t = x && x.v != null ? (x.w != null ? String(x.w) : String(x.v)) : ''; if (x && x.f && /^TODAY\(/i.test(x.f)) t = '\u0001DATE'; t = t.replace(/\s+/g, ' ').trim();
    const fill = fillOf(x && x.s); if (!t && !fill && sp[0] === 1 && sp[1] === 1) continue;
    const fo = fonts && fonts[XLSX.utils.encode_cell({ r, c })]; const ff = x && x.f && !/^TODAY\(/i.test(x.f) ? String(x.f) : ''; cells.push({ r: r - r0, c: c - c0, rs: sp[0], cs: sp[1], t, fill, f: ff, fs: fo && t ? fo.sz * 4 / 3 : 0, b: fo ? fo.b : undefined });
  }
  const v = wb.Workbook && wb.Workbook.Views && wb.Workbook.Views[0];
  return { r0, c0, nr: r1 - r0 + 1, nc: c1 - c0 + 1, colw, rowh, rtl: v ? !!v.RTL : true, cells };
}
const useGrid = () => !!(S.settings.onePage && S.manpower.grid && S.manpower.grid.cells && !S.settings.simple);
/* formulas of the imported sheet (SUM, + - * /, cell refs and ranges), so totals follow hand edits */
function recalcGrid() {
  const g = S.manpower.grid; if (!g || !g.cells) return; const at = {}; g.cells.forEach(c => { at[c.r + ',' + c.c] = c; });
  const memo = {}, busy = {};
  const colN = L => L.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const ref = a => { const m = /^([A-Z]+)(\d+)$/.exec(a); return [+m[2] - 1 - g.r0, colN(m[1]) - g.c0]; };
  const val = (r, c) => { const k = r + ',' + c, cell = at[k]; if (!cell) return 0; if (!cell.f) return parseFloat(String(cell.t).replace(/[^\d.\-]/g, '')) || 0; if (k in memo) return memo[k]; if (busy[k]) return 0; busy[k] = 1; const v = calc(cell.f); busy[k] = 0; memo[k] = v; cell.t = Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100); return v; };
  const rng = (a, b) => { const [r1, c1] = ref(a), [r2, c2] = ref(b); let t = 0; for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) t += val(r, c); return t; };
  function calc(f) {
    const tk = f.replace(/\$/g, '').toUpperCase().match(/[A-Z]+\d+(?::[A-Z]+\d+)?|[A-Z]+|\d+\.?\d*|[()+\-*\/,]/g) || []; let p = 0;
    const ex = () => { let v = tm(); while (tk[p] === '+' || tk[p] === '-') { const o = tk[p++]; const w = tm(); v = o === '+' ? v + w : v - w; } return v; };
    const tm = () => { let v = fc(); while (tk[p] === '*' || tk[p] === '/') { const o = tk[p++]; const w = fc(); v = o === '*' ? v * w : (w ? v / w : 0); } return v; };
    const fc = () => { const t = tk[p++]; if (t === undefined) return 0; if (t === '-') return -fc(); if (t === '(') { const v = ex(); p++; return v; }
      if (/^\d/.test(t)) return parseFloat(t); if (/^[A-Z]+\d+:/.test(t)) { const [a, b] = t.split(':'); return rng(a, b); } if (/^[A-Z]+\d+$/.test(t)) { const [r, c] = ref(t); return val(r, c); }
      if (t === 'SUM' && tk[p] === '(') { p++; let v = 0; while (tk[p] !== ')' && p < tk.length) { if (tk[p] === ',') { p++; continue; } v += ex(); } p++; return v; } return 0; };
    return ex();
  }
  g.cells.forEach(c => { if (c.f) val(c.r, c.c); });
}
// v45: keep the imported Excel grid and the editable lists in sync
function gridMatrix() {
  const g = S.manpower.grid; if (!g || !g.cells) return null;
  const m = Array.from({ length: g.nr }, () => new Array(g.nc).fill(''));
  g.cells.forEach(c => { if (c.r < g.nr && c.c < g.nc) m[c.r][c.c] = c.t === '\u0001DATE' ? '' : c.t; });
  return m;
}
function gridIndex() {
  const g = S.manpower.grid, m = gridMatrix(); if (!m) return null;
  const nz = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const hr = m.findIndex(r => r.some(c => nz(c) === 'التخصص')); if (hr < 0) return null;
  const h = m[hr].map(nz);
  const stop = c => { for (let i = hr + 1; i < m.length; i++) if (/^(المجموع|ملخص|إجمالي|اجمالي)/.test(nz(m[i][c]))) return i; return m.length; };
  const idx = { staff: [], labor: [], equip: [] };
  const sc = h.indexOf('التخصص'), se = stop(sc);
  for (let i = hr + 1; i < se; i++) if (nz(m[i][sc])) idx.staff.push({ r: i, name: sc, count: sc + 1 });
  h.forEach((t, c) => { if (t === 'البند') { const e = stop(c); for (let i = hr + 1; i < e; i++) if (nz(m[i][c])) idx.labor.push({ r: i, item: c, contractor: c + 1, count: c + 2, place: c + 3 }); } });
  h.forEach((t, c) => { if (/^معدة|^معدات|ماكين/.test(t)) { const e = stop(c); for (let i = hr + 1; i < e; i++) if (nz(m[i][c])) idx.equip.push({ r: i, name: c, count: c + 1 }); } });
  return idx;
}
function mpWrite(kind, i, field, v) {
  const g = S.manpower.grid; if (!g || !useGrid()) return false;
  const idx = gridIndex(); if (!idx || !idx[kind] || !idx[kind][i]) return false;
  const key = field === 'role' ? 'name' : field, pos = idx[kind][i], col = pos[key];
  if (col == null) return false;
  const cell = g.cells.find(c => c.r === pos.r && c.c === col);
  if (cell) { if (cell.f) return false; cell.t = String(v).trim(); }
  else g.cells.push({ r: pos.r, c: col, rs: 1, cs: 1, t: String(v).trim(), fill: '', f: '', fs: 0 });
  recalcGrid(); return true;
}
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
function buildSlides0() {
  const base = buildSlidesP();
  if (!isLand()) return base;
  const HH = Hc(), kk = W / HH, sx = HH / W, ox = 0;
  return base.map(sl => {
    const els = [{ t: 'rect', x: 0, y: 0, w: HH, h: W, fill: '#efe9df' }];
    (sl.grid ? sl.els.filter(e => !e.g) : sl.els).forEach(e => {
      const n = Object.assign({}, e);
      if (e.fin) { els.push(n); return; }
      if (e.t === 'rect' && e.x === 0 && e.w === W) { n.x = 0; n.w = HH; n.y = e.y * kk; n.h = e.h * kk; }
      else { n.x = e.x * sx; n.y = e.y * kk; n.w = e.w * sx; n.h = e.h * kk; }
      if (e.t === 'text') n.size = e.size * kk;
      if (e.r) n.r = e.r * kk;
      els.push(n);
    });
    if (sl.grid) gridSheet(true).els.forEach(e => els.push(e));
    return Object.assign({}, sl, { els });
  });
}
function buildSlidesP() {
  applyTplCol();
  const st = S.settings, out = [];
  // cover
  { const s = { els: [], cover: true };
    s.cover = true;
    s.els.push(T(20, 160, W - 40, 90, st.title || 'التقرير اليومي', { size: 56, bold: true, bind: 'settings.title' }));
    if (st.project) s.els.push(T(40, 260, W - 80, 130, st.project, { size: 40, bold: true, bind: 'settings.project' }));
    s.els.push(T(40, 405, W - 80, 70, fmtDate(st.date), { size: 36, bold: true, color: '#555' }));
    (st.coverLines || []).filter(l => l.k || l.v).forEach((ln, li) => { const t = ((ln.k || '') + (ln.k && ln.v ? ': ' : '') + (ln.v || '')).trim(); if (t) s.els.push(T(40, 478 + li * 52, W - 80, 50, t, { size: 28, bold: true, color: '#555' })); });
    if (st.hero) { const hh = Math.max(200, Math.min(890, Hc() - 570)), he = scaleEl(isLand() ? I(40, 510 * W / Hc(), pgW() - 80, Math.max(200, pgH() - 510 * W / Hc() - 110), st.hero, { fit: st.heroFit === 'contain' ? 'contain' : 'cover', r: 18 * W / Hc(), shadow: true, fin: true }) : I(40, 510, W - 80, hh, st.hero, { fit: st.heroFit === 'contain' ? 'contain' : 'cover', r: 18, shadow: true }), st.heroScale); he.x += (st.heroDx || 0) / 100 * he.w; he.y += (st.heroDy || 0) / 100 * he.h; const ex = (st.coverLines || []).filter(l => l.k || l.v).length * 52; if (ex) { he.y += ex; he.h = Math.max(120, he.h - ex); } s.els.push(he); }
    headerEls(s); if (!st.noCover) out.push(s); }
  const GM = {}; GM.mp = out.length;
  // manpower
  const mp = S.manpower;
  if (st.onePage && ((mp.labor || []).length || (mp.staff || []).length)) out.push(useGrid() ? gridSheet() : onePageSheet());
  else mpTables().forEach(t => tablePages(t).forEach(sl => out.push(sl)));
  if (mp.rows.length && staffOn()) {
    const rowsPer = 17, pages = Math.max(1, Math.ceil(mp.rows.length / rowsPer));
    for (let p = 0; p < pages; p++) {
      const s = { els: [] };
      s.els.push(T(20, 160, W - 40, 90, TT('mp', 'الكادر الفني'), { size: 44, bold: true, bind: 'settings.titles.mp' }));
      if (mp.image) s.els.push(I(30, 270, W - 60, 1110, mp.image, { fit: 'contain' }));
      else {
        const cols = [['م', 70], ['المسمى الوظيفي', 450], ['الشركة / المقاول', 360], ['العدد', 160]];
        const rh = 62; let y = 280;
        const draw = (cells, fill, bold, color) => { let x = 30 + 1020; cols.forEach((c, i) => { x -= c[1]; tableCell(s.els, x, y, c[1], rh, cells[i], { fill, text: { bold, color: color || '#222' } }); }); y += rh; };
        draw(cols.map(c => c[0]), COL.dark, true, '#fff');
        const slice = mp.rows.slice(p * rowsPer, (p + 1) * rowsPer);
        slice.forEach((r, i) => draw([String(p * rowsPer + i + 1), r.role || '', r.company || '', String(r.count || '')], (i % 2 ? COL.grey : '#fff'), false));
        if (p === pages - 1) { const tot = mp.rows.reduce((a, r) => a + (parseFloat(r.count) || 0), 0); draw(['', 'إجمالي الكادر الفني', '', String(tot)], COL.sand, true); }
      }
      headerEls(s); out.push(s);
    }
  }
  GM.qty = out.length;
  // quantities
  if (qtyRows().length) {
    const rowsPer = 17, QR = qtyRows(), pages = Math.ceil(QR.length / rowsPer);
    for (let p = 0; p < pages; p++) {
      const s = { els: [] };
      s.els.push(T(20, 160, W - 40, 90, TT('qty', 'الكميات المنفذة'), { size: 44, bold: true, bind: 'settings.titles.qty' }));
      const cols = [['م', 70], ['البند', 480], ['الوحدة', 150], ['كمية اليوم', 170], ['الإجمالي', 170]];
      const rh = 62; let y = 280;
      const draw = (cells, fill, bold, color) => { let x = 30 + 1020; cols.forEach((c, i) => { x -= c[1]; tableCell(s.els, x, y, c[1], rh, cells[i], { fill, text: { bold, color: color || '#222', size: 24 } }); }); y += rh; };
      draw(cols.map(c => c[0]), COL.dark, true, '#fff');
      QR.slice(p * rowsPer, (p + 1) * rowsPer).forEach((r, i) => draw([String(p * rowsPer + i + 1), r.item || '', r.unit || '', String(r.qty == null ? '' : r.qty), String(r.total == null ? '' : r.total)], i % 2 ? COL.grey : '#fff', false));
      headerEls(s); out.push(s);
    }
  }
  GM.sup = out.length;
  // supplies
  S.supplies.forEach((sp, spi) => {
    const all = sp.photos.filter(Boolean), cfg = plOf(sp), chunks = []; const per = PER(cfg, 6);
    for (let i = 0; i < Math.max(1, all.length); i += per) chunks.push(all.slice(i, i + per));
    chunks.forEach(ph => {
      const s = { els: [] };
      s.els.push(R(20, 150, W - 40, 80, { fill: COL.sand }));
      s.els.push(T(20, 150, W - 40, 80, TT('sup', 'التوريدات الخاصة بالمشروع'), { size: 40, bold: true, bind: 'settings.titles.sup' }));
      const n0s = s.els.length;
      if (ph.length) photoGrid(s, ph, 260, 880, cfg); else s.els.push(R(30, 260, 1020, 880, { fill: COL.grey, line: '#ccc' }));
      scaleFrom(s, n0s, sp.scale);
      s.els.push(R(190, 1180, 700, 96, { fill: COL.dark, r: 48 }));
      s.els.push(T(190, 1180, 700, 96, sp.material || '', { size: 36, bold: true, color: '#fff', bind: 'supplies.' + spi + '.material' }));
      if (sp.supplier) s.els.push(T(40, 1300, W - 80, 70, 'المورد: ' + sp.supplier, { size: 32, bold: true }));
      headerEls(s); out.push(s);
    });
  });
  GM.works = out.length;
  // works divider + works
  if (S.works.length) {
    const s = { els: [] };
    s.els.push(R(0, 520, W, 160, { fill: COL.sand }));
    s.els.push(T(0, 520, W, 160, TT('works', 'الأعمال المنفذة بالمشروع'), { size: 54, bold: true, bind: 'settings.titles.works' }));
    headerEls(s); out.push(s);
  }
  S.works.forEach((w, wi) => {
    const ph = w.photos.filter(Boolean), chunks = [];
    for (let i = 0; i < Math.max(1, ph.length); i += PER(plOf(w))) chunks.push(ph.slice(i, i + PER(plOf(w))));
    chunks.forEach(chunk => {
      const s = { els: [] };
      s.els.push(T(20, 150, W - 40, 80, w.cat || '', { size: 40, bold: true, bind: 'works.' + wi + '.cat' }));
      if (chunk.length === 0) s.els.push(R(30, 245, 1020, 950, { fill: COL.grey, line: '#ccc' })); else { const n0 = s.els.length; photoGrid(s, chunk, 245, 950, plOf(w)); scaleFrom(s, n0, w.scale); }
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
  GM.pages = out.length;
  // custom pages
  const addPage = (pg, bindPath) => {
    const ph = (pg.photos || []).filter(Boolean), chunks = [];
    for (let i = 0; i < Math.max(1, ph.length); i += PER(plOf(pg))) chunks.push(ph.slice(i, i + PER(plOf(pg))));
    chunks.forEach((chunk, ci) => {
      const s = { els: [] }; const hasText = ci === 0 && (pg.text || '').trim();
      s.els.push(T(20, 150, W - 40, 80, pg.title || '', { size: fitSize(pg.title, W - 60, 80, 40, 18), bold: true, bind: bindPath }));
      let ay = 245, ah = 1150;
      if (hasText) { const shortTxt = !/\n/.test(pg.text.trim()) && pg.text.trim().length <= 70; let bh = shortTxt ? 80 : 330, ts = fitSize(pg.text, 980, bh - 20, shortTxt ? 34 : 30, 14); if (ts <= 14) { bh = chunk.length ? 640 : 1100; ts = fitSize(pg.text, 980, bh - 20, 26, 11); } s.els.push(R(30, 245, 1020, bh, { fill: COL.grey, line: COL.line })); s.els.push(T(50, 255, 980, bh - 20, pg.text, { size: ts, align: 'right', valign: 'top' })); ay = 245 + bh + 20; ah = 1395 - ay; }
      if (chunk.length) { const n0 = s.els.length; photoGrid(s, chunk, ay, ah, plOf(pg)); scaleFrom(s, n0, pg.scale); }
      headerEls(s); out.push(s);
    });
  };
  (S.pages || []).forEach((pg, pi) => addPage(pg, 'pages.' + pi + '.title'));
  (S.blocks || []).forEach((b, bi) => {
    GM['b:' + b.id] = out.length; PGT = b.tplId || ''; applyTplCol(PGT);
    if (b.type === 'table' && b.rich && window.rtSlides) rtSlides(b).forEach(sl => out.push(sl));
    else if (b.type === 'table') { const cols = b.cols && b.cols.length ? b.cols : ['']; const numW = 60, w = Math.floor((1020 - numW) / cols.length); tablePages({ title: b.title || '', cols: [['م', numW]].concat(cols.map(c => [c, w])), rows: (b.rows || []).map((r, i) => [String(i + 1)].concat(cols.map((c, k) => r[k] == null ? '' : String(r[k])))), foot: [], fs: b.fs || 100 }).forEach(sl => out.push(sl)); }
    else if (b.type === 'chart') { const s = { els: [] }; s.els.push(T(20, 150, W - 40, 80, b.title || '', { size: 40, bold: true, bind: 'blocks.' + bi + '.title' })); s.els.push(I(30, 260, 1020, 575, chartPng(b), { fit: 'contain' })); headerEls(s); out.push(s); }
    else if (b.type === 'canvas') out.push(cvSlide(b));
    else if (b.type === 'divider') { const s = { els: [] }; s.els.push(R(0, 520, W, 160, { fill: COL.sand })); s.els.push(T(0, 520, W, 160, b.title || '', { size: 54, bold: true, bind: 'blocks.' + bi + '.title' })); if ((b.text || '').trim()) s.els.push(T(40, 720, W - 80, 300, b.text, { size: 30, align: 'center', valign: 'top' })); headerEls(s); out.push(s); }
    else if (b.type === 'photos' && b.paras && window.rtParasSlides) rtParasSlides(b).forEach(sl => out.push(sl));
    else addPage(b, 'blocks.' + bi + '.title');
    PGT = ''; applyTplCol();
  });
  GM.end = out.length;
  // end
  { const s = { els: [] };
    s.els.push(R(0, 520, W, 150, { fill: COL.sand }));
    s.els.push(T(0, 520, W, 150, TT('end', 'نهاية التقرير اليومي'), { size: 56, bold: true, bind: 'settings.titles.end' }));
    if (st.project) s.els.push(T(40, 720, W - 80, 90, st.project, { size: 34, bold: true, color: '#555' }));
    (st.endLines || []).forEach((ln, li) => { const t = ((ln.k || '') + (ln.k && ln.v ? ': ' : '') + (ln.v || '')).trim(); if (t) s.els.push(T(40, 815 + li * 50, W - 80, 48, t, { size: 28, bold: true, color: '#444' })); });
    s.els.push(T(40, 860 + Math.max(0, (st.endLines || []).filter(l => (l.k || l.v)).length) * 50, W - 80, 160, (S.settings.thanks || 'شكراً لكم'), { size: 90, bold: true, color: '#8a7a64', bind: 'settings.thanks' }));
    s.endPg = true; headerEls(s); if (!st.noEnd) out.push(s); }
  return reorderGroups(out, GM);
}

/* ---------- HTML renderer ---------- */
function renderEl(e) {
  const d = document.createElement('div'); d.className = 'e'; const s = d.style;
  if (e.ci != null) { d.style.cursor = 'pointer'; d.title = 'اضغط لتعديل القيمة'; d.onclick = () => editCell(e.ci); }
  if (e.oid) d.dataset.oid = e.oid; if (e.bind) d.setAttribute('data-bind', e.bind); if (e.cell) d.setAttribute('data-cell', e.cell); s.left = e.x + 'px'; s.top = e.y + 'px'; s.width = e.w + 'px'; s.height = e.h + 'px';
  if (e.t === 'rect') { if (e.fill) s.background = e.fill; if (e.line) s.border = '1.5px solid ' + e.line; if (e.r) s.borderRadius = e.r + 'px'; s.boxSizing = 'border-box'; }
  else if (e.t === 'text') { d.classList.add('t'); s.fontSize = e.size + 'px'; s.color = e.color; s.fontWeight = e.bold ? 700 : 400; s.justifyContent = e.align === 'center' ? 'center' : (e.align === 'left' ? 'flex-start' : 'flex-end'); s.alignItems = 'center'; s.textAlign = e.align; if (e.runs) { e.runs.forEach(r => { const sp = document.createElement(r.link ? 'a' : 'span'); sp.textContent = r.t; if (r.b) sp.style.fontWeight = 700; if (r.i) sp.style.fontStyle = 'italic'; if (r.u || r.link) sp.style.textDecoration = 'underline'; if (r.link) { sp.href = r.link; sp.target = '_blank'; sp.style.color = 'inherit'; sp.onclick = ev => ev.stopPropagation(); } d.appendChild(sp); }); } else d.textContent = e.text; if (e.align === 'right') s.justifyContent = 'flex-start'; }
  else if (e.t === 'img') { s.overflow = 'hidden'; if (e.r) s.borderRadius = e.r + 'px'; if (e.shadow) { s.boxShadow = '0 6px 16px #0005'; } if (e.opacity) s.opacity = e.opacity; const im = document.createElement('img'); im.src = e.src; im.style.cssText = 'width:100%;height:100%;object-fit:' + e.fit + ';display:block'; d.appendChild(im); }
  return d;
}
function renderSlide(sl) { const d = document.createElement('div'); d.className = 'slide'; d.style.width = pgW() + 'px'; d.style.height = pgH() + 'px'; sl.els.forEach(e => d.appendChild(renderEl(e))); return d; }
let prevT; let zoom = 100;
function setZoom(z) { zoom = z === 0 ? 100 : Math.max(40, Math.min(250, zoom + z)); document.getElementById('zv').textContent = zoom + '%'; fitSlides(); }
function renderPreview() {
  clearTimeout(prevT); prevT = setTimeout(() => {
    const pv = document.getElementById('preview'), keep = pv.scrollTop; pv.innerHTML = '';
    const slides = buildSlides();
    const names = slides.map((sl,i) => sl.cover ? 'الغلاف' : sl.endPg ? 'الخاتمة' : sl.tocPg ? 'فهرس التقرير' : (slideName(sl) || 'صفحة إضافية'));
    const nav = document.createElement('nav'); nav.className = 'pageNav'; nav.setAttribute('aria-label','صفحات التقرير');
    const label = document.createElement('b'); label.textContent = 'صفحات التقرير (' + slides.length + ')'; nav.appendChild(label);
    const list = document.createElement('div'); list.className = 'pageLinks'; nav.appendChild(list); pv.appendChild(nav);
    slides.forEach((sl, i, a) => {
      const wrap = document.createElement('div'); wrap.className = 'slidewrap'; wrap.id = 'reportpage_' + i; const sle = renderSlide(sl); wrap.appendChild(sle); pv.appendChild(wrap); if (sl.cv) cvAttach(sle, sl);
      const c = document.createElement('div'); c.className = 'cap'; c.textContent = 'صفحة ' + (i + 1) + ' من ' + a.length + ' · ' + names[i]; pv.appendChild(c);
      const btn = document.createElement('button'); btn.textContent = (i + 1) + '. ' + names[i]; btn.onclick = () => { pv.scrollTop = wrap.offsetTop - pv.offsetTop - nav.offsetHeight - 8; }; list.appendChild(btn);
    });
    fitSlides(); pv.scrollTop = keep; updPageNums();
    pv.onscroll = () => { const wraps = [...pv.querySelectorAll('.slidewrap')], y = pv.getBoundingClientRect().top + nav.offsetHeight + 30; let at = 0; wraps.forEach((w,i) => { if (w.getBoundingClientRect().top <= y) at = i; }); list.querySelectorAll('button').forEach((b,i) => { b.classList.toggle('active',i===at); b.setAttribute('aria-current',i===at?'page':'false'); }); label.textContent = 'صفحة ' + (at+1) + ' من ' + slides.length + ' · ' + names[at]; }; pv.onscroll();
  }, 200);
}
function fitSlides() {
  const pv = document.getElementById('preview'); if (!pv) return; const avail = Math.min(pv.clientWidth > 900 ? 760 : 620, pv.clientWidth - 14) * zoom / 100;
  const k = avail / pgW();
  let ps = document.getElementById('pgstyle'); if (!ps) { ps = document.createElement('style'); ps.id = 'pgstyle'; document.head.appendChild(ps); }
  const pin = PG[pgKey()], psz = isLand() ? pin[1] + 'in ' + pin[0] + 'in' : pin[0] + 'in ' + pin[1] + 'in';
  ps.textContent = '.slide{width:' + pgW() + 'px!important;height:' + pgH() + 'px!important}@media print{@page{size:' + psz + ';margin:0}html{zoom:' + (pin[0] * 96 / W).toFixed(5) + '!important}.slidewrap{width:' + pgW() + 'px!important;height:' + Math.min(pgH(), ((isLand() ? pin[0] : pin[1]) * 96 - 8) / (pin[0] * 96 / W)).toFixed(1) + 'px!important}}';
  pv.querySelectorAll('.slidewrap').forEach(w => { w.style.width = (pgW() * k) + 'px'; w.style.height = (pgH() * k) + 'px'; w.firstChild.style.transform = 'scale(' + k + ')'; });
}
window.addEventListener('resize', fitSlides);


const LIBS = { JSZip: ['https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', 'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'], PptxGenJS: ['https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js', 'https://unpkg.com/pptxgenjs@4.0.1/dist/pptxgen.bundle.js', 'https://cdnjs.cloudflare.com/ajax/libs/pptxgenjs/3.12.0/pptxgen.bundle.js'], docx: ['https://cdn.jsdelivr.net/npm/docx@9.0.2/build/index.umd.js', 'https://unpkg.com/docx@9.0.2/build/index.umd.js'], XLSX: ['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', 'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'] };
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
const tmplPack = () => { const st = JSON.parse(JSON.stringify(S.settings)); delete st.date; delete st.hero; delete st.heroScale; const bl = (S.blocks || []).map(b => Object.assign({}, JSON.parse(JSON.stringify(b)), b.type === 'table' ? { rows: [b.cols.map(() => '')] } : b.type === 'photos' ? { photos: [], text: '' } : b.type === 'canvas' ? { objs: [] } : {})); return { v: 1, kind: 'daily-report-settings', settings: st, blocks: bl, contractors: CONTR.slice(), lists: JSON.parse(JSON.stringify(LISTS)) }; };
function tmplApplyTo(t, withBlocks) { const keep = { date: S.settings.date, hero: S.settings.hero, heroScale: S.settings.heroScale }; S.settings = Object.assign(JSON.parse(JSON.stringify(t.settings)), keep); if (withBlocks) S.blocks = JSON.parse(JSON.stringify(t.blocks || [])); normalize(); }
async function tmplSave() { await DB.set('tmpl', tmplPack()); toast('تم حفظ الإعدادات كافتراضية: أي تقرير جديد سيبدأ بها'); renderEditor(); }
async function tmplUse() { const t = await DB.get('tmpl'); if (!t) return toast('لا توجد إعدادات افتراضية محفوظة'); if (!confirm('تطبيق الإعدادات الافتراضية المحفوظة على هذا التقرير؟ (لن تتغير بياناتك، فقط الإعدادات والمظهر والترتيب)')) return; tmplApplyTo(t, false); save(); renderAll(); toast('تم تطبيق الإعدادات'); }
async function tmplReset() { if (!confirm('إرجاع الإعدادات لوضع المصنع (الشعارات، الهوامش، الألوان، الترتيب، التذييل، الفهرس...)؟ بياناتك لن تُحذف، وتُمسح الإعدادات الافتراضية المحفوظة.')) return; await DB.set('tmpl', null); const k = { date: S.settings.date, hero: S.settings.hero, heroScale: S.settings.heroScale, project: S.settings.project }; S.settings = Object.assign(blank().settings, k); save(); renderAll(); toast('تم الإرجاع لإعدادات المصنع'); }
function tmplExport() { saveBlob(new Blob([JSON.stringify(tmplPack())], { type: 'application/json' }), 'daily-report-settings.json'); }
async function tmplImport(f) { if (!f) return; try { const t = JSON.parse(await f.text()); if (!t || t.kind !== 'daily-report-settings' || !t.settings) return toast('هذا ليس ملف إعدادات صالح'); await DB.set('tmpl', t); if (Array.isArray(t.contractors) && t.contractors.length) { CONTR = Array.from(new Set(CONTR.concat(t.contractors))); saveContr(); } if (t.lists) { ['roles', 'buildings'].forEach(k => { LISTS[k] = Array.from(new Set((LISTS[k] || []).concat((t.lists[k]) || []))); }); saveLists(); } tmplApplyTo(t, !(S.blocks || []).length); save(); renderAll(); toast('تم استيراد الإعدادات وتطبيقها وحفظها كافتراضية'); } catch (e) { toast('تعذر قراءة الملف'); } }
window.RB_VER = 'N6';
function organizePages(only, silent) {
  if (!only) { try { relayoutAll(); } catch (e) { } }
  const items = only || (S.pages || []).concat((S.blocks || []).filter(b => b.type === 'photos')); let n = 0;
  items.forEach(it => { const ph = (it.photos || []).filter(Boolean); if (!ph.length || it.paras) return; const land = ph.filter(c => { try { const d = dimsOf(c); return d.w >= d.h; } catch (e) { return true; } }).length; const pl = plOf(it); pl.frame = land * 2 >= ph.length ? 'l' : 'p'; pl.fit = 'cover'; pl.per = 0; it.scale = Math.max(it.scale || 100, 100); n++; });
  if (!silent) { save(); renderAll(); toast('تم تنظيم ' + n + ' صفحة: صور بأحجام متساوية وشبكة موحدة'); }
  return n;
}
function resetReport() { if (!confirm('مسح التقرير الحالي والبدء بتقرير فارغ؟ سيتم حفظ نسخة من الحالي في التقارير المحفوظة أولاً.')) return; Promise.resolve(saveReport()).catch(() => { }).then(() => { const keep = S.settings; S = blank(); try { S.settings = Object.assign(S.settings, { logos: keep.logos, wm: keep.wm }); } catch (e) { } save(); renderAll(); toast('تم مسح التقرير (النسخة السابقة في التقارير المحفوظة)'); }); }
function newDay() { if (!confirm('بدء تقرير يوم جديد؟ سيتم حفظ تقرير اليوم الحالي في التقارير المحفوظة، والاحتفاظ بكل الإعدادات (الشعارات، الألوان، العلامة المائية، الورقة والهوامش) واسم المشروع والوظائف (بدون أعداد).')) return; const o = S.settings, rows = S.manpower.rows; saveReport().then(() => { const oldB = S.blocks || []; S = blank(); S.blocks = oldB.map(b => Object.assign({}, b, b.type === 'table' ? { rows: [b.cols.map(() => '')] } : b.type === 'photos' ? { photos: [], text: '' } : {})); const keep = JSON.parse(JSON.stringify(o)); keep.date = S.settings.date; keep.hero = ''; keep.heroScale = 100; S.settings = keep; S.manpower.rows = rows.map(r => ({ role: r.role, company: r.company, count: '' })); save(); renderAll(); }); }

/* ---------- editor ---------- */
function upd(path, v) { if (path.indexOf('settings.titles.') === 0 && !S.settings.titles) S.settings.titles = {}; const k = path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; const mm = path.match(/^manpower\.(staff|labor|equip)\.(\d+)\.(\w+)$/); if (mm && useGrid() && !mpWrite(mm[1], +mm[2], mm[3], v)) mpStruct(); save(); renderPreview(); }
const rngU = (path, val, min, max, label, unit) => `<label>${label}: <b>${val == null ? 0 : val}${unit}</b></label><input type="range" min="${min}" max="${max}" value="${val == null ? 0 : val}" oninput="upd('${path}',+this.value);this.previousElementSibling.querySelector('b').textContent=this.value+'${unit}'">`;
const rng = (path, val, min, max, label) => `<label>${label}: <b>${val || 100}%</b></label><input type="range" min="${min}" max="${max}" value="${val || 100}" oninput="upd('${path}',+this.value);this.previousElementSibling.querySelector('b').textContent=this.value+'%'">`;
let CONTR = [];
let LISTS = { roles: [], buildings: [] };
const saveLists = () => DB.set('lists', LISTS);
const LNAME = { roles: 'التخصص / المسمى الوظيفي', buildings: 'المبنى / الموقع' };
const inpL = (kind, path, val, ph) => `<div class="row"><input type="text" value="${esc(val)}" placeholder="${esc(ph || '')}" oninput="upd('${path}',this.value)">${(LISTS[kind] || []).length ? `<select style="max-width:130px" onchange="pickL('${kind}','${path}',this)"><option value="">اختر ▾</option>${LISTS[kind].map((c, i) => `<option value="${i}">${esc(c)}</option>`).join('')}</select>` : ''}</div>`;
function pickL(kind, path, el) { if (el.value === '') return; upd(path, LISTS[kind][+el.value]); renderAll(); }
function addL(kind) { const el = document.getElementById('newL_' + kind), v = (el.value || '').trim(); if (!v) return; if (!LISTS[kind].includes(v)) LISTS[kind].push(v); saveLists(); renderAll(); }
function editL(kind, i, v) { LISTS[kind][i] = v; saveLists(); }
function delL(kind, i) { if (!confirm('حذف العنصر من القائمة؟ (لن يتغير التقرير الحالي)')) return; LISTS[kind].splice(i, 1); saveLists(); renderAll(); }
const listSec = (kind, hint, ph) => `<div class="hint">${hint}</div>` + LISTS[kind].map((c, i) => `<div class="row"><input type="text" value="${esc(c)}" oninput="editL('${kind}',${i},this.value)" onchange="renderAll()"><button class="sm red" onclick="delL('${kind}',${i})">×</button></div>`).join('') + `<div class="row"><input type="text" id="newL_${kind}" placeholder="${ph}" onkeydown="if(event.key==='Enter')addL('${kind}')"><button onclick="addL('${kind}')">+ إضافة</button></div>`;
const saveContr = () => DB.set('contractors', CONTR);
const inpC = (path, val, ph) => `<div class="row"><input type="text" value="${esc(val)}" placeholder="${esc(ph || '')}" oninput="upd('${path}',this.value)"><select style="max-width:130px" onchange="pickC('${path}',this)"><option value="">اختر ▾</option>${CONTR.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join('')}</select></div>`;
function pickC(path, el) { if (el.value === '') return; upd(path, CONTR[+el.value]); renderAll(); }
function addC() { const el = document.getElementById('newC'), v = (el.value || '').trim(); if (!v) return; if (!CONTR.includes(v)) CONTR.push(v); saveContr(); renderAll(); }
function editC(i, v) { CONTR[i] = v; saveContr(); }
function delC(i) { if (!confirm('حذف المقاول من القائمة؟ (لن يتغير التقرير الحالي)')) return; CONTR.splice(i, 1); saveContr(); renderAll(); }
const inp = (path, val, ph) => `<input type="text" value="${esc(val)}" placeholder="${esc(ph || '')}" oninput="upd('${path}',this.value)">`;
async function addPhotos(path, files, max) { const o = path.split('.').reduce((a, k) => a[k], S); for (const f of files) { if (max && o.length >= max) break; try { o.push(await readImg(f, 1400)); } catch (e) { } } save(); renderAll(); }
async function setImg(path, file, png, max) { if (!file) return; const v = await readImg(file, max || 1400, png); const k = path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; save(); renderAll(); }
function del(path, i) { path.split('.').reduce((a, k) => a[k], S).splice(i, 1); if (/^manpower\.(staff|labor|equip)$/.test(path)) mpStruct(); save(); renderAll(); }
function mv(path, i, d) { const a = path.split('.').reduce((a, k) => a[k], S); const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); renderAll(); }
function thumbs(path, arr) { return `<div class="thumbs">${arr.map((p, i) => `<div><img src="${p}"><b onclick="del('${path}',${i})">×</b><span class="mv"><i onclick="mvPhoto('${path}',${i},-1)">▶</i><i onclick="rotPhoto('${path}',${i})" title="تدوير 90°">↻</i><i onclick="mvPhoto('${path}',${i},1)">◀</i></span></div>`).join('')}</div>`; }
function mvPhoto(path, i, d) { const a = path.split('.').reduce((o, k) => o[k], S), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); renderAll(); }

/* ---------- collapsible editor lists and cards (v41) ---------- */
const FOLD = (() => { try { return JSON.parse(localStorage.getItem('n_dr_fold') || '{}'); } catch (e) { return {}; } })();
function foldify(ed) {
  const mk = (head, nodes, key, defOpen, n) => {
    const d = document.createElement('details'); d.className = 'fold'; const sm = document.createElement('summary'); sm.className = 'foldsum'; const t = head.textContent.trim();
    sm.innerHTML = '<span></span>'; sm.firstChild.textContent = t + (n ? ' (' + n + ')' : ''); d.appendChild(sm); const body = document.createElement('div'); d.appendChild(body); nodes.forEach(x => body.appendChild(x));
    d.open = key in FOLD ? !!FOLD[key] : defOpen; sm.addEventListener('click', () => setTimeout(() => { FOLD[key] = d.open ? 1 : 0; try { localStorage.setItem('n_dr_fold', JSON.stringify(FOLD)); } catch (e) { } }, 0));
    if (n) { const upd = () => { const ins = [...body.querySelectorAll('input[type=number]')], sum = ins.reduce((a, i) => a + (parseFloat(i.value) || 0), 0), rows = ins.length; sm.firstChild.textContent = t + ' (' + rows + ' صف · المجموع ' + sum + ')'; }; upd(); body.addEventListener('input', upd); }
    head.replaceWith(d); head.style.display = 'none'; return d;
  };
  const owner = el => { const p = el.closest('details[data-id]'); return p ? p.dataset.id : 'x'; };
  // list headings that sit directly in a section body
  ed.querySelectorAll('.sec').forEach(sec => {
    const heads = [...sec.children].filter(c => c.tagName === 'B');
    heads.forEach(h => { const nodes = []; let x = h.nextSibling; while (x && !(x.nodeType === 1 && x.tagName === 'B')) { const nx = x.nextSibling; if (!(x.nodeType === 1 && x.tagName === 'BR' && !nodes.length)) nodes.push(x); else x.remove(); x = nx; } const n = nodes.filter(z => z.nodeType === 1 && z.querySelector && z.querySelector('input:not([type=checkbox]):not([type=file])') && !z.matches('button')).length; mk(h, nodes, owner(sec) + '|' + h.textContent.trim(), n <= 8, n); });
  });
  // cards that start with a heading
  ed.querySelectorAll('.card').forEach(c => { const h = c.firstElementChild; if (!h || h.tagName !== 'B' || c.children.length < 2 || c.closest('.fold') && false) return; const nodes = []; let x = h.nextSibling; while (x) { const nx = x.nextSibling; nodes.push(x); x = nx; } mk(h, nodes, owner(c) + '|' + h.textContent.trim().slice(0, 40), true, 0); });
}
function renderEditor() {
  const st = S.settings, ed = document.getElementById('editor');
  const sec = (id, title, body) => `<details data-id="${id}" ${openSet.has(id) ? 'open' : ''}><summary>${title}</summary><div class="sec">${body}</div></details>`;
  const logos = st.logos.map((lg, i) => `<div class="card" style="padding:6px"><div class="row"><span>${i + 1}</span><img src="${lg}" style="height:36px;max-width:90px;object-fit:contain"><button class="sm" onclick="mvLogo(${i},-1)">▲</button><button class="sm" onclick="mvLogo(${i},1)">▼</button><button class="sm red" onclick="rmLogo(${i})">حذف</button></div>${st.logoFill === false ? rng('settings.logoScale.' + i, (st.logoScale || [])[i], 30, 150, 'حجم الشعار') : ''}</div>`).join('') + `<div class="row"><button class="dark" onclick="document.getElementById('lgAdd').click()">+ إضافة شعار</button><input id="lgAdd" type="file" accept="image/*" multiple style="display:none" onchange="addLogos(this.files)"></div>`;
  const logoSliders = '';
  const mg = mgS(), mgIn = (k, lb) => `<label style="display:inline-block;width:48%">${lb} (مم)<input type="number" min="0" max="80" value="${mg[k]}" oninput="mgS().${k}=Math.max(0,Math.min(80,+this.value||0));save();renderPreview()"></label>`;
  const ttBox = `<div class="card"><b>✏️ عناوين الصفحات (غيّر الاسم أو اتركه فارغاً للاسم الافتراضي)</b>${TITLE_KEYS.filter(x => x[0] !== "mp").map(([k, d]) => `<label>${esc(d)}</label><input value="${esc((st.titles || {})[k] || '')}" placeholder="${esc(d)}" oninput="setTitle('${k}',this.value)">`).join('')}<p class="hint">عنوان كل صفحة داخل التقرير (المعاينة وPDF وPowerPoint وWord). عناوين الأعمال الفرعية والصفحات الإضافية لها خانة عنوان في قسمها.</p></div>`;
  st.titles = st.titles || {}; const endBox = `<div class="card"><b>🏁 صفحة الختام</b><label>عنوان الختام</label>${inp('settings.titles.end', (st.titles || {}).end || '', 'نهاية التقرير اليومي')}<label>عبارة الشكر</label>${inp('settings.thanks', st.thanks || '', 'شكراً لكم')}<p class="hint">اتركها فارغة للنص الافتراضي. تُقرأ تلقائياً من صفحة الختام عند الاستيراد.</p></div>`.replace('</div>', '</div>') + `<div class="card"><b>📋 بيانات الصفحة الأخيرة</b>${(st.endLines || []).map((ln, li) => `<div class="row">${inp(`settings.endLines.${li}.k`, ln.k, 'البيان (مثال: رقم التقرير)')}${inp(`settings.endLines.${li}.v`, ln.v, 'القيمة')}<button class="sm red" onclick="del('settings.endLines',${li})">×</button></div>`).join('')}<div class="row"><button class="sm" onclick="S.settings.endLines=S.settings.endLines||[];S.settings.endLines.push({k:'',v:''});save();renderAll()">+ إضافة سطر</button></div><p class="hint">تظهر في الصفحة بتنسيق التطبيق، في المعاينة وPDF وPowerPoint وWord. اترك البيان فارغاً ليظهر النص وحده.</p></div>`;
  const tmBox = `<div class="card"><b>💾 الإعدادات الافتراضية</b><p class="hint">يشمل: الورقة والهوامش، الشعارات والعلامة المائية، العناوين والأسماء، الترتيب والإخفاء، التذييل، الفهرس، وهيكل الأقسام الإضافية (بدون بياناتك). التقارير الجديدة تبدأ بها. الحفظ تلقائي لتقريرك الحالي، وهذا الزر لحفظ الإعدادات كقالب.</p><div class="row"><button onclick="tmplSave()">حفظ الإعدادات كافتراضية</button><button class="dark" onclick="tmplUse()">تطبيق المحفوظة</button><button class="dark" onclick="tmplExport()">تصدير ملف الإعدادات</button><button class="dark" onclick="document.getElementById('tmplF').click()">استيراد ملف إعدادات</button><button class="red" onclick="tmplReset()">إرجاع لإعدادات المصنع</button></div><input id="tmplF" type="file" accept=".json" hidden onchange="tmplImport(this.files[0]);this.value=''"></div>`;
  const ftBox = `<div class="card"><b>🦶 تذييل الصفحة (اختياري)</b><label><input type="checkbox" ${ftS().on ? 'checked' : ''} onchange="setFt('on',this.checked)"> إظهار تذييل: رقم الصفحة على اليسار وبيانات التقرير على اليمين</label><label>النص على اليمين</label><input value="${esc(ftS().right)}" oninput="S.settings.footer=Object.assign(ftS(),{right:this.value});save();renderPreview()"><p class="hint">يمكنك استخدام: {project} اسم المشروع، {date} التاريخ، {title} عنوان التقرير، {page_name} اسم الصفحة الحالية. رقم الصفحة يظهر يساراً إذا كان خيار أرقام الصفحات مفعّلاً. في Word يظهر التذييل نفسه لكن بدون اسم الصفحة. الغلاف بدون تذييل.</p></div>`;
  const lbBox = `<div class="card"><b>✏️ عناوين شيت العمالة والكادر والمعدات (العناوين والأعمدة والإجماليات)</b>${LB_KEYS.map(k => `<label>${esc(k)}</label><input value="${esc((st.labels || {})[k] || '')}" placeholder="${esc(k)}" oninput="setLB(this.dataset.k,this.value)" data-k="${esc(k)}">`).join('')}<p class="hint">اكتب الاسم الذي تريده، أو اتركه فارغاً للاسم الافتراضي. يطبق على المعاينة وPDF وPowerPoint وWord. في عرض الشيت الأصلي (Excel) عدّل الخلايا مباشرة.</p></div>`;
  const showBox = `<div class="card"><b>الصفحات الثابتة</b><label><input type="checkbox" ${S.settings.noCover ? '' : 'checked'} onchange="S.settings.noCover=!this.checked;save();renderAll()"> الغلاف</label><label><input type="checkbox" ${S.settings.noEnd ? '' : 'checked'} onchange="S.settings.noEnd=!this.checked;save();renderAll()"> صفحة الختام</label></div>`;
  const tocBox = showBox;
  const lgBox = `<div class="card" style="border:2px solid #b8a58c"><b>🏷️ الشعارات وتنسيقها والعلامة المائية</b>
   <label>الشعارات (بدون حد، تترتب تلقائياً في شريط أعلى الصفحة، ويمكنك رفع علامة مائية منفصلة أدناه)</label>${logos}
   <label><input type="checkbox" ${st.logoFill !== false ? 'checked' : ''} onchange="upd('settings.logoFill',this.checked);renderAll()"> ملء الشعارات تلقائياً (توزيع متساوٍ على كامل عرض الشريط، وبدونه تظهر أشرطة تحكم في حجم كل شعار)</label>
   <label>عرض الشعارات: <select onchange="S.settings.logoMode=this.value;delete S.settings.coverOnly;delete S.settings.hideCoverLogos;save();renderAll()">${[['all', 'كل الصفحات'], ['cover', 'صفحة الغلاف فقط (باقي الصفحات بدون شريط الشعارات)'], ['rest', 'كل الصفحات ما عدا الغلاف (الغلاف بدون شعارات)'], ['none', 'بدون شعارات في أي صفحة (يبقى الشريط)']].map(a => `<option value="${a[0]}" ${logoMode(st) === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></label>
   <div class="card"><b>ألوان شريط الشعارات</b>
    <div class="row"><label>خلفية الشريط</label><input type="color" value="${hdrS().bar.c}" oninput="hdrS().bar.c=this.value;hdrS().bar.on=true;save();renderPreview()"><label><input type="checkbox" ${hdrS().bar.on ? '' : 'checked'} onchange="hdrS().bar.on=!this.checked;save();renderAll()"> بدون لون (شفاف)</label></div>
    <div class="row"><label>خلفية كل شعار</label><input type="color" value="${hdrS().tile.c}" oninput="hdrS().tile.c=this.value;hdrS().tile.on=true;save();renderPreview()"><label><input type="checkbox" ${hdrS().tile.on ? '' : 'checked'} onchange="hdrS().tile.on=!this.checked;save();renderAll()"> بدون لون (شفاف)</label></div></div>
   <div class="card"><b>العلامة المائية (صورة خاصة بك)</b>
    <div class="row">${wmS().img ? `<img src="${wmS().img}" style="height:36px;max-width:90px;object-fit:contain"><button class="sm red" onclick="S.settings.wm.img='';save();renderAll()">حذف</button>` : ''}<button class="dark" onclick="document.getElementById('wmF').click()">${wmS().img ? 'تغيير الصورة' : '+ رفع صورة'}</button><input id="wmF" type="file" accept="image/*" style="display:none" onchange="setWm(this.files[0])"></div>
    <label><input type="checkbox" ${wmS().on ? 'checked' : ''} onchange="wmS().on=this.checked;save();renderAll()"> إظهار العلامة المائية</label>
    ${rngU('settings.wm.op', wmS().op, 2, 60, 'الشفافية (الظهور)', '%')}${rngU('settings.wm.size', wmS().size, 20, 100, 'الحجم', '%')}</div>
   </div>`;
  const sP = `   <label>حجم الورقة: <select onchange="upd('settings.page',this.value);renderAll()">${Object.keys(PG).map(k => `<option value="${k}" ${pgKey() === k ? 'selected' : ''}>${PG[k][2]}</option>`).join('')}</select></label>
   <label>اتجاه الصفحة: <select onchange="upd('settings.orient',this.value);renderAll()"><option value="p" ${S.settings.orient !== 'l' ? 'selected' : ''}>طولي (Portrait)</option><option value="l" ${S.settings.orient === 'l' ? 'selected' : ''}>عرضي (Landscape)</option></select></label>
   <label><input type="checkbox" ${pnOn() ? 'checked' : ''} onchange="upd('settings.pageNums',this.checked)"> إظهار أرقام الصفحات</label>
   <div class="card"><b>الهوامش (مم)</b><div>${mgIn('t', 'أعلى')}${mgIn('b', 'أسفل')}${mgIn('l', 'يسار')}${mgIn('r', 'يمين')}</div><p class="hint">الهوامش تُطبق على المعاينة وPDF وPowerPoint وWord. الإعدادات كلها (الورقة، الاتجاه، الهوامش، الشعارات، الألوان، العلامة المائية) تُحفظ تلقائياً وتبقى لكل تقرير جديد.</p></div>${lgBox}${window.tableStyleCard ? tableStyleCard() : ''}${ttBox}${lbBox}${ftBox}${tocBox}${endBox}${tmBox}`;
  const s1 = `<label>اسم المشروع</label>${inp('settings.project', st.project)}
   <label>عنوان التقرير</label>${inp('settings.title', st.title)}
   <label>التاريخ</label><input type="date" value="${esc(st.date)}" oninput="upd('settings.date',this.value)">
   ${logoSliders}
   ${rng('settings.fontScale', st.fontScale, 60, 140, 'حجم الخط في كل التقرير')}
   <div class="card" style="border:2px solid #b8a58c"><b>🖼️ صورة الغلاف (الصفحة الأولى)</b>${st.hero ? `<img src="${st.hero}" style="display:block;width:100%;max-height:180px;object-fit:contain;margin:6px 0;border-radius:8px;background:#eee">` : '<div class="hint">لم يتم رفع صورة بعد</div>'}<div class="row"><label class="btnlbl" style="cursor:pointer;background:#2b2b2b;color:#fff;padding:7px 12px;border-radius:8px">${st.hero ? 'استبدال الصورة' : 'رفع صورة الغلاف'}<input type="file" accept="image/*" style="display:none" onchange="setImg('settings.hero',this.files[0])"></label>${st.hero ? `<button class="sm red" onclick="S.settings.hero='';save();renderAll()">حذف الصورة</button>` : ''}</div><div class="hint">تظهر في الغلاف في المعاينة وفي PowerPoint وWord وPDF. تتحكم في حجمها من شريط "حجم صورة الغلاف" تحت.</div></div>
   <label>شكل صورة الغلاف: <select onchange="upd('settings.heroFit',this.value);renderAll()"><option value="cover" ${st.heroFit !== 'contain' ? 'selected' : ''}>ملء العرض والارتفاع المتاح (قص الأطراف)</option><option value="contain" ${st.heroFit === 'contain' ? 'selected' : ''}>ملاءمة (الصورة كاملة بدون قص)</option></select></label>
   ${rng('settings.heroScale', st.heroScale, 30, 100, 'حجم صورة الغلاف')}
   ${rngU('settings.heroDx', st.heroDx, -50, 50, 'إزاحة أفقية', '%')}
   ${rngU('settings.heroDy', st.heroDy, -50, 50, 'إزاحة رأسية', '%')}
   <p class="hint">الشعارات واسم المشروع تتحفظ على جهازك فقط، ولا تتبعت لأي مكان.</p>
   <div class="card"><b>📋 بيانات الغلاف (الصفحة الأولى)</b>${(st.coverLines || []).map((ln, li) => `<div class="row">${inp(`settings.coverLines.${li}.k`, ln.k, 'البيان (مثال: رقم التقرير)')}${inp(`settings.coverLines.${li}.v`, ln.v, 'القيمة')}<button class="sm red" onclick="del('settings.coverLines',${li})">×</button></div>`).join('')}<div class="row"><button class="sm" onclick="S.settings.coverLines=S.settings.coverLines||[];S.settings.coverLines.push({k:'',v:''});save();renderAll()">+ إضافة سطر</button></div><p class="hint">تظهر في الصفحة بتنسيق التطبيق، في المعاينة وPDF وPowerPoint وWord. اترك البيان فارغاً ليظهر النص وحده.</p></div>
   <button class="dark sm" onclick="loadDemo()">تحميل مثال تجريبي</button>`;
  const mp = S.manpower;
  const s2 = `<label><input type="checkbox" ${staffOn() ? 'checked' : ''} onchange="upd('settings.staffPage',this.checked);renderAll()"> إظهار صفحة الكادر الفني في التقرير${useGrid() && S.settings.staffPage === undefined ? ' (مخفية افتراضياً لأنها موجودة في شيت Excel)' : ''}</label>${mp.rows.map((r, i) => `<div class="card"><div class="row">${inp(`manpower.rows.${i}.role`, r.role, 'المسمى الوظيفي')}<input type="number" min="0" value="${esc(r.count)}" placeholder="العدد" oninput="upd('manpower.rows.${i}.count',this.value)" style="max-width:90px"><button class="sm red" onclick="del('manpower.rows',${i})">×</button></div>${inpC(`manpower.rows.${i}.company`, r.company, 'الشركة / المقاول')}</div>`).join('')}
   <div class="row"><button onclick="S.manpower.rows.push({role:'',company:'',count:''});save();renderAll()">+ إضافة فرد / وظيفة</button><button class="dark" onclick="addRoles()">إضافة الوظائف الشائعة</button></div>
   <div class="row"><button class="dark" onclick="document.getElementById('mf').click()">استيراد من ملف Excel / CSV</button><button class="dark" onclick="downloadTemplate('mp')">تحميل نموذج الملف</button></div><input id="mf" type="file" accept=".xlsx,.xls,.csv" hidden onchange="pick(this,f=>importFile('mp',f))"><p class="hint">أعمدة الملف: المسمى الوظيفي، الشركة، العدد</p>`;
  const mpx = S.manpower, sh = S.settings.sheet || {};
  const sX = `${guideBox('تُنتج هذه الصفحة من: <b>استيراد ملف</b> (Excel/CSV أو PPTX/Word — تختار الورقة والجزء ويظهر بتنسيق التطبيق)، أو <b>لصق مباشر</b> من Excel (زر 📋 لصق) — يظهر كجدول بتنسيق التطبيق قابل للتعديل.', '<button onclick="document.getElementById(\'xf\').click()">استيراد لهذه الصفحة (Excel / PPTX / Word)</button> <button onclick="pasteDlg(\'mp\')">📋 لصق</button>', 'mp')}<input id="xf" type="file" accept=".xlsx,.xls,.csv,.pptx,.docx" hidden onchange="pick(this,f=>pageImport('mp',f))">
   <div class="row"><button class="dark" onclick="document.getElementById('xm').click()">استيراد من أي ملف (اختيار الأعمدة)</button></div><input id="xm" type="file" accept=".xlsx,.xls,.csv" hidden onchange="pick(this,f=>openMapper(f,'labor'))"><p class="hint">يقرأ ملف تقرير العمالة والمعدات بنفس تنسيقه: الكادر الإداري والهندسي، العمالة بالمقاول ومكان العمل، والمعدات. بعد الاستيراد تقدر تعدّل كل رقم هنا.</p>
   <label><input type="checkbox" ${S.settings.onePage ? 'checked' : ''} onchange="upd('settings.onePage',this.checked)"> عرض شيت الأعداد (العمالة + الكادر + المعدات + الملخص) في صفحة واحدة</label>
   ${S.settings.onePage ? `<div class="card"><b>التحكم في شيت الأعداد</b>${rngU('settings.sheet.scale', sh.scale, 30, 140, 'حجم الشيت', '%')}${rngU('settings.sheet.rowH', sh.rowH, 50, 160, 'ارتفاع الصفوف', '%')}${rngU('settings.sheet.dx', sh.dx, -300, 300, 'تحريك أفقي (يمين / شمال)', '')}${rngU('settings.sheet.dy', sh.dy, -300, 300, 'تحريك رأسي (فوق / تحت)', '')}${S.manpower.grid && !S.settings.simple ? rngU('settings.sheet.font', sh.font || 100, 50, 250, 'حجم خط الشيت (الأقصى، يصغر تلقائياً لو لم يتسع)', '%') + rngU('settings.sheet.wItem', sh.wItem, 60, 160, 'عرض الشيت (تمدد أفقي)', '%') : rngU('settings.sheet.wItem', sh.wItem, 50, 200, 'عرض عمود البند', '%') + rngU('settings.sheet.wContr', sh.wContr, 50, 200, 'عرض عمود المقاول', '%') + rngU('settings.sheet.wPlace', sh.wPlace, 50, 200, 'عرض عمود مكان العمل', '%')}${S.manpower.grid ? '<div class="card" style="font-size:12px">لتعديل رقم في الشيت: اضغط على الخلية في المعاينة واكتب القيمة الجديدة. الإجماليات (المحسوبة بمعادلات من ملف Excel) تتحدث تلقائياً.</div>' : ''}${S.manpower.grid ? `<label><input type="checkbox" ${S.settings.simple ? 'checked' : ''} onchange="upd('settings.simple',this.checked);renderAll()"> عرض مبسط (قابل للتعديل) بدل شكل ملف Excel الأصلي</label>` : ''}<div class="row"><button class="sm" onclick="S.settings.sheet={scale:100,dx:0,dy:0,wItem:100,wContr:100,wPlace:100,rowH:100};save();renderAll()">إعادة الضبط</button></div><div class="hint">الشيت دايماً في صفحة واحدة، ويتصغر تلقائياً عشان يتسع. التعديلات دي بتتطبق في المعاينة وPowerPoint وWord وPDF.</div></div>` : ''}`;
  const qy = S.qty || [];
  const sQ = `${guideBox('تُنتج من: <b>استيراد ملف</b> (Excel/CSV أو PPTX/Word) أو <b>إدخال يدوي</b> بالبنود بالأسفل.', '<button onclick="document.getElementById(\'qf2\').click()">استيراد لهذه الصفحة (Excel / PPTX / Word)</button> <button onclick="pasteDlg(\'qty\')">📋 لصق</button>', 'qty')}<input id="qf2" type="file" accept=".xlsx,.xls,.csv,.pptx,.docx" hidden onchange="pick(this,f=>pageImport('qty',f))"><div class="row"><button onclick="document.getElementById('qf').click()">استيراد من ملف (اختيار الأعمدة)</button><button class="dark" onclick="downloadTemplate('qty')">تحميل نموذج الملف</button></div><input id="qf" type="file" accept=".xlsx,.xls,.csv" hidden onchange="pick(this,f=>openMapper(f,'qty'))"><p class="hint">أعمدة الملف: البند، الوحدة، كمية اليوم، الإجمالي (اختياري)</p>` + qy.map((r, i) => `<div class="card"><div class="row">${inp(`qty.${i}.item`, r.item, 'البند')}<button class="sm red" onclick="del('qty',${i})">×</button></div><div class="row">${inp(`qty.${i}.unit`, r.unit, 'الوحدة')}${inp(`qty.${i}.qty`, r.qty, 'كمية اليوم')}${inp(`qty.${i}.total`, r.total, 'الإجمالي')}</div></div>`).join('') + `<button onclick="S.qty=S.qty||[];S.qty.push({item:'',unit:'',qty:'',total:''});save();renderAll()">+ إضافة بند</button>`;
  const sS = `<div class="row"><button onclick="saveReport()">حفظ تقرير اليوم</button></div><div id="savedList" class="hint">...</div>`;
  const s3 = guideBox('تُنتج من: <b>استيراد صفحات التوريدات</b> من ملف PPTX/Word، أو <b>يدوياً</b>: اسم المادة + المورد + صور التوريد.', '<button onclick="document.getElementById(\'sf2\').click()">استيراد لهذه الصفحة (PPTX / Word)</button> <button onclick="pasteDlg(\'sup\')">📋 لصق</button>', 'sup') + '<input id="sf2" type="file" accept=".pptx,.docx" hidden onchange="pick(this,f=>pageImport(\'sup\',f))">' + S.supplies.map((sp, i) => `<div class="card"><div class="row">${inp(`supplies.${i}.material`, sp.material, 'المادة (مثال: مواد لياسة)')}<button class="sm" onclick="mv('supplies',${i},-1)">↑</button><button class="sm" onclick="mv('supplies',${i},1)">↓</button><button class="sm red" onclick="del('supplies',${i})">×</button></div>${inpC(`supplies.${i}.supplier`, sp.supplier, 'المورد')}${thumbs(`supplies.${i}.photos`, sp.photos)}${rng(`supplies.${i}.scale`, sp.scale, 40, 100, 'حجم الصور')}${plUI(`supplies.${i}`, sp)}<input type="file" accept="image/*" multiple onchange="addPhotos('supplies.${i}.photos',this.files)"><div class="hint">عدد الصور في الصفحة من تنسيق الصور (الافتراضي 6)</div></div>`).join('') + `<button onclick="S.supplies.push({material:'',supplier:'',photos:[]});save();renderAll()">+ إضافة توريد</button>`;
  const s4 = guideBox('تُنتج من: <b>استيراد صفحات الأعمال</b> من ملف PPTX/Word، أو <b>يدوياً</b>: القسم + الأعمال + المكان + صور.', '<button onclick="document.getElementById(\'wf2\').click()">استيراد لهذه الصفحة (PPTX / Word)</button> <button onclick="pasteDlg(\'works\')">📋 لصق</button>', 'works') + '<input id="wf2" type="file" accept=".pptx,.docx" hidden onchange="pick(this,f=>pageImport(\'works\',f))">' + `<datalist id="cats">${CATS.map(c => `<option value="${c}">`).join('')}</datalist>` + S.works.map((w, i) => `<div class="card"><div class="row"><b>عمل ${i + 1}</b><button class="sm" onclick="mv('works',${i},-1)">↑</button><button class="sm" onclick="mv('works',${i},1)">↓</button><button class="sm" onclick="dup(${i})">نسخ</button><button class="sm red" onclick="del('works',${i})">×</button></div>
    <label>القسم</label><input type="text" list="cats" value="${esc(w.cat)}" oninput="upd('works.${i}.cat',this.value)">
    <label>الأعمال</label>${inp(`works.${i}.work`, w.work, 'مثال: لياسة')}
    <label>المكان</label>${inp(`works.${i}.zone`, w.zone, 'مثال: ZONE 3')}
    <div class="row"><div><label>المبنى</label>${inpL('buildings', `works.${i}.building`, w.building, 'F1')}</div><div><label>الدور / الموقع</label>${inp(`works.${i}.floor`, w.floor, 'الملحق')}</div></div>
    <label>تفاصيل الموقع</label>${inp(`works.${i}.location`, w.location, 'مثال: منطقة المسابح')}
    <label>الصور</label>${thumbs(`works.${i}.photos`, w.photos)}${rng(`works.${i}.scale`, w.scale, 40, 100, 'حجم الصور')}${plUI(`works.${i}`, w)}<input type="file" accept="image/*" multiple onchange="addPhotos('works.${i}.photos',this.files)"><div class="hint">عدد الصور في الصفحة من تنسيق الصور (الافتراضي 6)</div></div>`).join('') + `<button onclick="S.works.push({cat:'${CATS[0]}',work:'',zone:'',building:'',floor:'',location:'',photos:[]});save();renderAll()">+ إضافة عمل منفذ</button>`;
  const s5 = guideBox('صفحات حرة: عنوان + نص + صور — تُكتب <b>يدوياً</b> هنا أو تُستورد من PPTX/Word.', '<button onclick="document.getElementById(\'pf2\').click()">استيراد لهذه الصفحة (PPTX / Word)</button> <button onclick="pasteDlg(\'pages\')">📋 لصق</button>', 'pages') + '<input id="pf2" type="file" accept=".pptx,.docx" hidden onchange="pick(this,f=>pageImport(\'pages\',f))">' + (S.pages || []).map((pg, i) => `<div class="card"><div class="row"><b>صفحة ${i + 1}</b><button class="sm" onclick="mv('pages',${i},-1)">↑</button><button class="sm" onclick="mv('pages',${i},1)">↓</button><button class="sm red" onclick="del('pages',${i})">×</button></div>
    <label>عنوان الصفحة</label>${inp(`pages.${i}.title`, pg.title, 'مثال: ملاحظات الموقع')}
    <label>النص (اختياري)</label><textarea rows="4" oninput="upd('pages.${i}.text',this.value)">${esc(pg.text)}</textarea>
    <label>الصور</label>${thumbs(`pages.${i}.photos`, pg.photos)}${rng(`pages.${i}.scale`, pg.scale, 40, 100, 'حجم الصور')}${plUI(`pages.${i}`, pg)}<input type="file" accept="image/*" multiple onchange="addPhotos('pages.${i}.photos',this.files)"></div>`).join('') + `<button onclick="S.pages=S.pages||[];S.pages.push({title:'',text:'',photos:[]});save();renderAll()">+ إضافة صفحة جديدة</button>`;
  const edTop = ed.scrollTop;
  const ordr = dispOrder(), nvis = ordr.filter(k => !isOff(k)).length; let nn = 2; const so = `<p class="hint">رتّب أقسام التقرير، والعلامة ☑ بجانب كل قسم تعني أنه يظهر في التقرير (أزلها لاستبعاده بدون حذف بياناته). الترتيب هنا هو ترتيب الصفحات في المعاينة وPDF وPowerPoint وWord، وهو نفس ترتيب الأقسام في هذه اللوحة. الغلاف أولاً ونهاية التقرير آخراً دائماً.</p>` + ordr.map((k, i) => { const off = isOff(k), isB = k.startsWith('b:'); return `<div class="row"><input type="checkbox" title="ضمّن في التقرير" ${off ? '' : 'checked'} onchange="setInc('${k}',this.checked)"><b style="flex:1;${off ? 'opacity:.45;text-decoration:line-through' : ''}">${off ? '—' : (i + 1) + '.'} ${esc(gName(k))} <span data-pn="${k}" style="font-weight:400;color:#2a7de1;font-size:12px"></span></b>${off ? '' : `<button class="sm" ${i ? '' : 'disabled'} onclick="moveEdge(${i},'start')" title="إلى أول التقرير">⤒</button><button class="sm" ${i < nvis - 1 ? '' : 'disabled'} onclick="moveEdge(${i},'end')" title="إلى آخر التقرير">⤓</button><button class="sm" ${i ? '' : 'disabled'} onclick="moveGrp(${i},-1)">↑</button><button class="sm" ${i < nvis - 1 ? '' : 'disabled'} onclick="moveGrp(${i},1)">↓</button>`}<button class="sm" onclick="renameGrp('${k}')">✏️</button>${isB ? `<button class="sm red" onclick="delGrp('${k}')">×</button>` : ''}</div>`; }).join('') + `<hr><b>إضافة قسم مخصص</b><div class="row"><button onclick="pasteDlg('')">📋 لصق من الحافظة (Excel / نص)</button><button onclick="addBlock('table')">+ جدول</button><button onclick="addBlock('chart')">+ رسم بياني</button><button onclick="addBlock('photos')">+ عنوان وصور</button><button onclick="addBlock('divider')">+ صفحة عنوان</button></div><label>قوالب جاهزة</label><select onchange="addTemplate(this.value);this.value=''"><option value="">اختر قالباً لإضافته...</option>${Object.keys(TEMPLATES).map(k => `<option value="${k}">${TEMPLATES[k].n}</option>`).join('')}</select><p class="hint">الأقسام المخصصة تظهر هنا في الترتيب، وفي المعاينة وPDF وPowerPoint وWord.</p>`;
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); const gsec = { mp: () => { const a = nn++; return sec('sx', AR(a) + '. ' + SN('mp', 'العمالة والمعدات (من ملف Excel)') + (isOff('mp') ? ' — غير مضمّن' : ''), incBox('mp') + sX) ; }, qty: () => sec('sq', AR(nn++) + '. ' + SN('qty', 'الكميات المنفذة') + (isOff('qty') ? ' — غير مضمّن' : ''), incBox('qty') + sQ), sup: () => sec('s3', AR(nn++) + '. ' + SN('sup', 'التوريدات') + (isOff('sup') ? ' — غير مضمّن' : ''), incBox('sup') + s3), works: () => sec('s4', AR(nn++) + '. ' + SN('works', 'الأعمال المنفذة') + (isOff('works') ? ' — غير مضمّن' : ''), incBox('works') + s4), pages: () => sec('s5', AR(nn++) + '. ' + SN('pages', 'صفحات إضافية (حرة)') + (isOff('pages') ? ' — غير مضمّن' : ''), incBox('pages') + s5) };
  const mid = ordr.map(k => { if (gsec[k]) return gsec[k](); const bi = (S.blocks || []).findIndex(x => 'b:' + x.id === k); if (bi < 0) return ''; const b = S.blocks[bi]; return sec('b_' + b.id, AR(nn++) + '. ' + esc(b.title ? b.title + ' (' + BTYPES[b.type] + ')' : BTYPES[b.type]), blockUI(b, bi)); }).join('');
  ed.innerHTML = sec('sp', '٠. إعداد الصفحة (الورقة / الاتجاه / الهوامش)', sP) + sec('s1', '١. بيانات التقرير', s1) + sec('so', 'ترتيب صفحات التقرير', so) + mid + sec('s6', AR(nn++) + '. التقارير المحفوظة', sS) + sec('s7', AR(nn++) + '. المستخدمون والصلاحيات', `<p class="hint" style="font-size:13px;color:#444"><b>مفيش حسابات ولا تسجيل دخول في هذه النسخة.</b> التطبيق بيشتغل بالكامل على جهازك: البيانات والتقارير المحفوظة موجودة في متصفح هذا الجهاز فقط، ولا تتبعت لأي سيرفر، وأي شخص يفتح الموقع من نفس المتصفح يشوف نفس البيانات. مفيش أدوار (مدير / مهندس / مشاهد) لأنها مش هتكون آمنة بدون سيرفر.<br>للمشاركة بين أكتر من شخص: استخدم زر "نسخة احتياطية" وابعت الملف، والشخص التاني يضغط "استرجاع".<br>حسابات حقيقية وصلاحيات وتخزين مشترك محتاجة سيرفر (Firebase مجاني ممكن)، وده تطوير لاحق لو حبيت.</p>`) + sec('sc', AR(nn++) + '. قائمة المقاولين والموردين (محفوظة على جهازك)', `<div class="hint">أضف الأسماء مرة واحدة، وبعدها تختارها من القائمة المنسدلة في العمالة والتوريدات. القائمة تفضل محفوظة حتى لو بدأت تقرير جديد.</div>${CONTR.map((c, i) => `<div class="row"><input type="text" value="${esc(c)}" oninput="editC(${i},this.value)" onchange="renderAll()"><button class="sm red" onclick="delC(${i})">×</button></div>`).join('')}<div class="row"><input type="text" id="newC" placeholder="اسم مقاول / مورد جديد" onkeydown="if(event.key==='Enter')addC()"><button onclick="addC()">+ إضافة</button></div>`) + sec('sl1', AR(nn++) + '. قائمة التخصصات / المسميات الوظيفية', listSec('roles', 'أضف التخصصات مرة واحدة، وتختارها من القائمة في الكادر الإداري والهندسي. محفوظة على جهازك وتدخل في النسخة الاحتياطية.', 'تخصص جديد')) + sec('sl2', AR(nn++) + '. قائمة المباني / المواقع', listSec('buildings', 'أضف المباني أو الأماكن مرة واحدة (مثل F1 أو القبو)، وتختارها في مكان العمل بالعمالة وفي المبنى بالأعمال المنفذة. محفوظة على جهازك وتدخل في النسخة الاحتياطية.', 'مبنى / موقع جديد'));
  refreshSaved();
  ed.scrollTop = edTop;
  updPageNums(); arFiles(ed); try { foldify(ed); } catch (e) { console.warn(e); }
  ed.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { d.open ? openSet.add(d.dataset.id) : openSet.delete(d.dataset.id); }));
}
function arFiles(root) { (root || document).querySelectorAll('input[type=file]').forEach(f => { if (f.dataset.ar || f.style.display === 'none') return; f.dataset.ar = '1'; const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'sm dark'; bt.textContent = f.multiple ? '📁 اختيار ملفات / صور' : '📁 اختيار ملف'; bt.onclick = () => f.click(); f.style.display = 'none'; f.parentNode.insertBefore(bt, f); }); }
function renderAll() { renderEditor(); arFiles(document.getElementById('editor')); renderPreview(); }
async function setWm(f) { if (!f) return; wmS().img = await readImg(f, 900, true); wmS().on = true; save(); renderAll(); }
async function addLogos(fl) { for (const f of fl) S.settings.logos.push(await readImg(f, 700, true)); save(); renderAll(); }
async function setLogo(i, f) { if (!f) return; S.settings.logos[i] = await readImg(f, 700, true); save(); renderAll(); }
function mvLogo(i, d) { const L = S.settings.logos, j = i + d; if (j < 0 || j >= L.length) return; const sc = S.settings.logoScale = S.settings.logoScale || []; while (sc.length < L.length) sc.push(100); [L[i], L[j]] = [L[j], L[i]]; [sc[i], sc[j]] = [sc[j], sc[i]]; save(); renderAll(); }
function rmLogo(i) { S.settings.logos.splice(i, 1); if (S.settings.logoScale) S.settings.logoScale.splice(i, 1); save(); renderAll(); }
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
async function openSaved(k) { const a = await listSaved(); if (!a[k]) return; await saveReport(); S = a[k]; normalize(); save(); renderAll(); toast('تم فتح تقرير ' + fmtDate(k)); }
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
  h.forEach((t, c) => { if (/^معدة|^معدات|ماكين/.test(t)) { const e = stopRow(c); for (let i = hr + 1; i < e; i++) { const name = nz(g[i][c]); if (name) res.equip.push({ name, count: nz(g[i][c + 1]) }); } } });
  return res;
}
const norm = v => String(v == null ? '' : v).trim();
function pickCol(head, keys, fallback) { const i = head.findIndex(h => keys.some(k => norm(h).toLowerCase().includes(k))); return i >= 0 ? i : fallback; }
async function importFile(kind, f) {
  if (!f) return; say('جاري تحميل مكتبة Excel ...'); if (!(await ensureLib('XLSX'))) return say('تعذر تحميل مكتبة Excel. تأكد من الاتصال بالإنترنت (أو أن المواقع cdn.jsdelivr.net و unpkg.com غير محجوبة) ثم أعد المحاولة.', 'err');
  if (kind === 'sheet') {
    try {
      const abuf = await f.arrayBuffer(); const wb = XLSX.read(abuf, { type: 'array', cellStyles: true }); let res = null, gws = null, gname = '';
      for (const nm of wb.SheetNames) { const ws = wb.Sheets[nm]; const rg = XLSX.utils.decode_range(ws['!ref']); rg.s.r = 0; rg.s.c = 0; ws['!ref'] = XLSX.utils.encode_range(rg); const g = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }); res = parseSheet(g); if (res) { gws = ws; gname = nm; break; } }
      if (!res) return say('ما لقيتش تنسيق العمالة والمعدات في الملف','err');
      try { S.manpower.grid = buildGrid(gws, wb, await xlsxFonts(abuf, gname)); recalcGrid(); } catch (e) { console.error(e); S.manpower.grid = null; }
      S.manpower.staff = res.staff; S.manpower.labor = res.labor; S.manpower.equip = res.equip; S.settings.onePage = true;
      if (res.project && !S.settings.project) S.settings.project = res.project;
      save(); renderAll(); try { _xlOrient = await sheetOrient(abuf, gname); const gl = gridLayout(), mt = gl.pop(); offerLandscape(mt.Wn, mt.Hn); } catch (e) { } say('✔ تم الاستيراد: ' + res.staff.length + ' كادر، ' + res.labor.length + ' بند عمالة، ' + res.equip.length + ' معدة','ok'); openSet.add('sx'); renderEditor();
    } catch (e) { console.error(e); say('تعذر قراءة الملف','err'); }
    return;
  }
  try {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).filter(r => r.some(c => norm(c)));
    if (rows.length < 2) return say('الملف فاضي أو ما فيهوش صفوف','err');
    if (kind === 'sheet') return;
    const head = rows[0], data = rows.slice(1);
    if (kind === 'mp') { const a = pickCol(head, ['مسمى', 'وظيف', 'role'], 0), b = pickCol(head, ['شركة', 'مقاول', 'company'], 1), c = pickCol(head, ['عدد', 'count'], 2);
      S.manpower.rows = data.map(r => ({ role: norm(r[a]), company: norm(r[b]), count: norm(r[c]) })).filter(r => r.role); }
    else { const a = pickCol(head, ['بند', 'وصف', 'item'], 0), b = pickCol(head, ['وحد', 'unit'], 1), c = pickCol(head, ['يوم', 'كمي', 'qty'], 2), d = pickCol(head, ['إجمالي', 'اجمالي', 'تراكم', 'total'], 3);
      S.qty = data.map(r => ({ item: norm(r[a]), unit: norm(r[b]), qty: norm(r[c]), total: norm(r[d]) })).filter(r => r.item); }
    save(); renderAll(); say('✔ تم استيراد ' + (kind === 'mp' ? S.manpower.rows.length : S.qty.length) + ' صف بنجاح', 'ok');
  } catch (e) { say('تعذر قراءة الملف','err'); }
}
function downloadTemplate(kind) {
  const d = kind === 'mp' ? [['المسمى الوظيفي', 'الشركة', 'العدد'], ['عامل لياسة', 'مقاول الباطن', 10], ['دهان', 'مقاول الباطن', 5]] : [['البند', 'الوحدة', 'كمية اليوم', 'الإجمالي'], ['لياسة', 'م2', 120, 800], ['بلاط', 'م2', 60, 300]];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(d), 'Sheet1'); XLSX.writeFile(wb, kind === 'mp' ? 'نموذج-اليد-العاملة.xlsx' : 'نموذج-الكميات.xlsx');
}


/* ---------- column mapper (any Excel/CSV layout) ---------- */
const TARGETS = {
  labor: { name: 'العمالة (بند / مقاول / عدد / مكان)', path: 'manpower.labor', fields: [['item', 'البند', ['بند', 'وصف', 'نشاط', 'مهام', 'صنف', 'الاعمال', 'item', 'description', 'desc', 'activity', 'task', 'scope', 'trade', 'work']], ['contractor', 'المقاول', ['مقاول', 'شركة', 'مورد', 'منفذ', 'contractor', 'company', 'supplier', 'vendor', 'sub']], ['count', 'العدد', ['عدد', 'عمال', 'كمية', 'count', 'qty', 'quantity', 'manpower', 'workers', 'no.', 'nos']], ['place', 'مكان العمل', ['مكان العمل', 'مكان', 'موقع', 'منطقة', 'مبنى', 'مبني', 'الدور', 'place', 'location', 'zone', 'area', 'building', 'floor', 'blk']]] },
  staff: { name: 'الكادر الإداري والهندسي', path: 'manpower.staff', fields: [['role', 'التخصص / المسمى', ['تخصص', 'مسمى', 'وظيف', 'الدور', 'المسمى', 'role', 'title', 'position', 'designation', 'job', 'trade']], ['count', 'العدد', ['عدد', 'count', 'qty', 'quantity', 'no.', 'nos', 'manpower']]] },
  equip: { name: 'المعدات', path: 'manpower.equip', fields: [['name', 'المعدة', ['معدة', 'معدات', 'معده', 'ماكين', 'اليات', 'آلية', 'معدات', 'equipment', 'machine', 'plant', 'vehicle']], ['count', 'العدد', ['عدد', 'count', 'qty', 'quantity', 'no.', 'nos']]] },
  qty: { name: 'الكميات', path: 'qty', fields: [['item', 'البند', ['بند', 'وصف', 'صنف', 'نشاط', 'item', 'description', 'desc', 'activity']], ['unit', 'الوحدة', ['وحدة', 'وحد', 'unit', 'uom']], ['qty', 'كمية اليوم', ['كمية اليوم', 'يوم', 'كمي', 'qty', 'quantity', 'today', 'daily']], ['total', 'الإجمالي', ['إجمالي', 'اجمالي', 'تراكم', 'سابق', 'total', 'cumul', 'previous']]] },
  mp: { name: 'الكادر الفني', path: 'manpower.rows', fields: [['role', 'المسمى الوظيفي', ['مسمى', 'وظيف', 'تخصص', 'role', 'title', 'position', 'designation']], ['company', 'الشركة', ['شركة', 'مقاول', 'مورد', 'company', 'contractor', 'supplier']], ['count', 'العدد', ['عدد', 'count', 'qty', 'no.', 'nos']]] }
};
let MAP = null;
const colName = i => { let n = '', k = i + 1; while (k > 0) { const m = (k - 1) % 26; n = String.fromCharCode(65 + m) + n; k = Math.floor((k - 1) / 26); } return n; };
async function openMapper(file, target) {
  if (!file) return; window.__mapFile = file.name || ''; say('جاري تحميل مكتبة Excel ...'); if (!(await ensureLib('XLSX'))) return say('تعذر تحميل مكتبة Excel. تأكد من الاتصال بالإنترنت (أو أن المواقع cdn.jsdelivr.net و unpkg.com غير محجوبة) ثم أعد المحاولة.', 'err');
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const grids = wb.SheetNames.map(nm => { const ws = wb.Sheets[nm]; if (!ws['!ref']) return []; const rg = XLSX.utils.decode_range(ws['!ref']); rg.s.r = 0; rg.s.c = 0; ws['!ref'] = XLSX.utils.encode_range(rg); return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }); });
    MAP = { names: wb.SheetNames, grids, sheet: 0, hdr: 0, target: target || 'labor', cols: {}, stop: true };
    let bestS = 0, bestN = -1; for (let k = 0; k < grids.length; k++) { MAP.sheet = k; autoHeader(); autoCols(); const n = mappedRows().length; if (n > bestN) { bestN = n; bestS = k; } }
    MAP.sheet = bestS; autoHeader(); autoCols();
    const rows = mappedRows(), T = TARGETS[MAP.target], first = T.fields[0][0];
    const kwN = T.fields.filter(f => MAP.kw && MAP.kw[f[0]]).length;
    if (rows.length && MAP.kw && MAP.kw[first] && kwN >= 2) { smartApply(rows); } else { say(rows.length ? 'تعرفت على بعض الأعمدة فقط. راجع الاختيارات ثم اضغط "إضافة" أو "استبدال".' : 'لم أتعرف على الأعمدة تلقائياً. اختر الأعمدة يدوياً ثم اضغط "إضافة" أو "استبدال".', rows.length ? 'ok' : 'err'); drawMapper(); }
  } catch (e) { console.error(e); say('تعذر قراءة الملف. تأكد أنه Excel أو CSV سليم.', 'err'); }
}
const nrm = t => impNorm(t).toLowerCase();
const TOTAL_KW = ['اجمال', 'تراكم', 'مجموع', 'total', 'cumul', 'sum'];
function colScore(h, f, T) {
  const t = nrm(h).replace(/\s+/g, ' ').trim(); if (!t || t.length > 40) return 0;
  if (T === 'qty' && f[0] === 'qty' && TOTAL_KW.some(w => t.includes(w))) return 0;
  if (T === 'qty' && f[0] === 'total') return TOTAL_KW.some(w => t.includes(w)) ? 4 : 0;
  let s = 0;
  f[2].forEach(w => { const k = nrm(w); if (!k) return; if (t === k) s = Math.max(s, 4); else if (new RegExp('(^|\\s|[^\\w])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|\\s|[^\\w])').test(t)) s = Math.max(s, 3); else if (t.includes(k)) s = Math.max(s, 1); });
  return s;
}
function autoHeader() {
  const g = MAP.grids[MAP.sheet] || [], T = TARGETS[MAP.target]; let best = 0, bi = -1;
  g.slice(0, 40).forEach((r, i) => {
    const cells = r.map(c => c); let sc = 0, word = 0;
    T.fields.forEach(f => { let bs = 0; cells.forEach(c => { bs = Math.max(bs, colScore(c, f, MAP.target)); }); if (bs > 0) { sc++; if (bs >= 3) word++; } });
    const numCells = r.filter(c => /^[\d٠-٩.,\s\-]+$/.test(norm(c)) && norm(c)).length;
    const score = sc * 10 + word * 3 - (sc === 0 ? numCells : 0);
    if (score > best) { best = score; bi = i; }
  });
  if (bi >= 0 && best >= 10) MAP.hdr = bi; else { const r0 = g.findIndex(r => r.filter(c => norm(c)).length >= 2); MAP.hdr = r0 < 0 ? 0 : (g[r0].some(c => /^[\d٠-٩.,\s\-]+$/.test(norm(c)) && norm(c)) ? r0 - 1 : r0); }
}
function autoCols() {
  const g = MAP.grids[MAP.sheet] || [], h = (g[MAP.hdr] || []).map(norm), h2 = ((g[MAP.hdr - 1] || [])).map(norm), T = TARGETS[MAP.target];
  const key = MAP.target + '|' + h.join('|'); let saved = null; try { saved = (JSON.parse(localStorage.getItem('n_dr_maps') || '{}'))[key]; } catch (e) { }
  MAP.cols = {}; MAP.kw = {}; const used = new Set();
  const order = T.fields.slice().sort((a, b) => (b[0] === 'total' ? 1 : 0) - (a[0] === 'total' ? 1 : 0));
  if (saved) T.fields.forEach(f => { if (saved[f[0]] != null && saved[f[0]] !== '') { MAP.cols[f[0]] = saved[f[0]]; MAP.kw[f[0]] = true; used.add(String(saved[f[0]])); } });
  // best-score global assignment: exact/whole-word header matches beat substrings, every field and column used once
  const cand = [];
  order.forEach(f => { if (MAP.cols[f[0]] != null) return; h.forEach((x, k) => { if (used.has(String(k))) return; let s = colScore(x, f, MAP.target); if (!s && !norm(x) && norm(h2[k])) s = Math.min(2, colScore(h2[k], f, MAP.target)); if (s > 0) cand.push({ f, k, s, hl: norm(x).length }); }); });
  cand.sort((a, b) => b.s - a.s || b.hl - a.hl);
  cand.forEach(cd => { if (MAP.cols[cd.f[0]] != null || used.has(String(cd.k))) return; MAP.cols[cd.f[0]] = cd.k; MAP.kw[cd.f[0]] = true; used.add(String(cd.k)); });
  order.forEach(f => { if (MAP.cols[f[0]] == null) MAP.cols[f[0]] = ''; });
  // content fallback: first field -> first mostly-text column, number fields -> numeric columns in order
  const rows = g.slice(MAP.hdr + 1, MAP.hdr + 40), ncol = Math.max(0, ...g.slice(0, 60).map(r => r.length));
  const stat = Array.from({ length: ncol }, (_, c) => { const v = rows.map(r => norm(r[c])).filter(Boolean); const num = v.filter(x => /^[\d٠-٩.,\s\-]+$/.test(x)).length; return { n: v.length, num, short: v.filter(x => x.length <= 8).length }; });
  const isNum = c => stat[c].n && stat[c].num / stat[c].n > 0.7, isTxt = c => stat[c].n && stat[c].num / stat[c].n < 0.3;
  if (MAP.cols[T.fields[0][0]] === '') { const c = stat.findIndex((x, k) => !used.has(String(k)) && isTxt(k)); if (c >= 0) { MAP.cols[T.fields[0][0]] = c; used.add(String(c)); } }
  T.fields.slice(1).forEach(f => { if (MAP.cols[f[0]] !== '') return; const numeric = /qty|total|count/.test(f[0]); const c = stat.findIndex((x, k) => !used.has(String(k)) && (numeric ? isNum(k) : (isTxt(k) && stat[k].short / stat[k].n > 0.7))); if (c >= 0) { MAP.cols[f[0]] = c; used.add(String(c)); } });
}
const DIG = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };
const cleanNum = v => { let t = String(v == null ? '' : v).replace(/[٠-٩]/g, d => DIG[d]).replace(/٫/g, '.').replace(/٬/g, ','); if (/^\s*-?[\d,]*\.?\d+\s*$/.test(t)) return t.replace(/,/g, '').trim(); return String(v == null ? '' : v); };
function mappedRows() {
  const g = MAP.grids[MAP.sheet] || [], T = TARGETS[MAP.target], out = [], sc = MAP.cols[T.fields[0][0]];
  for (let i = MAP.hdr + 1; i < g.length; i++) {
    const r = g[i];
    if (MAP.stop && r.some(c => /^(المجموع|إجمالي|اجمالي|ملخص|total)/i.test(norm(c)))) break;
    const o = {}; T.fields.forEach(f => { const c = MAP.cols[f[0]]; o[f[0]] = c === '' || c == null ? '' : (/qty|total|count/.test(f[0]) ? cleanNum(norm(r[c])) : norm(r[c])); });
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
   <label>يتم استيراده كـ</label><select onchange="MAP.target=this.value;autoHeader();autoCols();drawMapper()">${Object.keys(TARGETS).filter(k => k !== 'mp').map(k => `<option value="${k}" ${k === MAP.target ? 'selected' : ''}>${TARGETS[k].name}</option>`).join('')}</select>
   <label>رقم صف العناوين في الملف</label><input type="number" min="1" value="${MAP.hdr + 1}" onchange="MAP.hdr=Math.max(0,+this.value-1);autoCols();drawMapper()">
   ${T.fields.map(f => `<label>${f[1]}</label><select onchange="MAP.cols['${f[0]}']=this.value;drawMapper()">${opts(MAP.cols[f[0]])}</select>`).join('')}
   <label><input type="checkbox" ${MAP.stop ? 'checked' : ''} onchange="MAP.stop=this.checked;drawMapper()"> التوقف عند صف "المجموع / الإجمالي"</label>
   <div class="hint">معاينة (أول ${rows.length} صفوف من ${mappedRows().length}):</div>
   <div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12px">${rows.map(r => `<tr>${T.fields.map(f => `<td style="border:1px solid #ccc;padding:3px">${esc(r[f[0]])}</td>`).join('')}</tr>`).join('') || '<tr><td>لا توجد صفوف، راجع الأعمدة</td></tr>'}</table></div>
   <div class="row" style="margin-top:10px"><button onclick="applyMap(false)">استبدال البيانات الحالية</button><button class="dark" onclick="applyMap(true)">إضافة للموجود</button><button class="red" onclick="closeMapper()">إلغاء</button></div></div>`;
}
function closeMapper() { const o = document.getElementById('mapper'); if (o) o.remove(); MAP = null; }
function smartApply(rows) {
  const T = TARGETS[MAP.target], k = T.path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]];
  const last = k[k.length - 1], cur = (o[last] || []).filter(r => T.fields.some(f => String(r[f[0]] == null ? '' : r[f[0]]).trim() !== '')), key = r => T.fields.map(f => String(r[f[0]] == null ? '' : r[f[0]])).join('\u0001');
  const cf = T.fields.find(f => f[0] === 'count'); let hd = 0;
  if (cf) { const has = r => String(r[cf[0]] == null ? '' : r[cf[0]]).trim() !== '', nf = r => T.fields.filter(f => String(r[f[0]] == null ? '' : r[f[0]]).trim() !== '').length; if (rows.filter(has).length >= rows.length / 2) { const keep = rows.filter(r => has(r) || nf(r) > 1); hd = rows.length - keep.length; rows = keep; } }
  window.__hdSkipped = hd;
  const seen = new Set(cur.map(key)); const fresh = rows.filter(r => { const q = key(r); if (seen.has(q)) return false; seen.add(q); return true; });
  o[last] = cur.concat(fresh); const g = MAP.grids[MAP.sheet] || [], hs = (g[MAP.hdr] || []).map(norm); try { const m = JSON.parse(localStorage.getItem('n_dr_maps') || '{}'); m[MAP.target + '|' + hs.join('|')] = MAP.cols; localStorage.setItem('n_dr_maps', JSON.stringify(m)); } catch (e) { }
  const colN = f => MAP.cols[f[0]] === '' || MAP.cols[f[0]] == null ? 'غير موجود' : colName(+MAP.cols[f[0]]) + ' "' + norm((g[MAP.hdr] || [])[MAP.cols[f[0]]]).slice(0, 20) + '"';
  const map = T.fields.map(f => f[1] + ' ← ' + colN(f)).join('\n');
  openSet.add(MAP.target === 'qty' ? 'sq' : 'sx'); save(); renderAll();
  window.__mapRep = { kind: 'map', file: window.__mapFile || '', sheet: MAP.names[MAP.sheet] || '', hdr: MAP.hdr, target: T.name, applied: fresh.length, skipped: window.__hdSkipped || 0, dups: rows.length - fresh.length, existing: cur.length, map };
  say('✔ تم استيراد ' + fresh.length + ' صف إلى ' + T.name + (window.__hdSkipped ? ' (تم تجاهل ' + window.__hdSkipped + ' صف عنوان بدون عدد)' : '') + (cur.length ? ' (أُضيفت إلى ' + cur.length + ' صف موجود' + (rows.length - fresh.length ? '، وتم تجاهل ' + (rows.length - fresh.length) + ' صف مكرر' : '') + ')' : '') + '\nالصفحة: ' + (MAP.names[MAP.sheet] || '') + ' | صف العناوين: ' + (MAP.hdr < 0 ? 'لا يوجد (الصف الأول بيانات)' : MAP.hdr + 1) + '\n' + map + '\n\nلو الأعمدة غير صحيحة اضغط "تعديل الأعمدة" أو "للخلف".', 'ok', [['تعديل الأعمدة', () => drawMapper()], ['تنزيل سجل الاستيراد (.txt)', downloadMapLog]]);
}
function applyMap(add) {
  const T = TARGETS[MAP.target], rows = mappedRows(); if (!rows.length) return say('مفيش صفوف للاستيراد. اختر عمود البند على الأقل.','err');
  const k = T.path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]];
  const last = k[k.length - 1]; o[last] = add ? (o[last] || []).concat(rows) : rows;
  const g = MAP.grids[MAP.sheet] || [], hs = (g[MAP.hdr] || []).map(norm); try { const m = JSON.parse(localStorage.getItem('n_dr_maps') || '{}'); m[MAP.target + '|' + hs.join('|')] = MAP.cols; localStorage.setItem('n_dr_maps', JSON.stringify(m)); } catch (e) { }
  const n = rows.length; closeMapper(); save(); openSet.add(MAP === null ? 'sx' : 'sx'); renderAll(); say('✔ تم استيراد ' + n + ' صف (والتنسيق اتحفظ للمرة الجاية)', 'ok');
}

/* ---------- init ---------- */
(async function () {
  try { CONTR = (await DB.get('contractors')) || []; } catch (e) { CONTR = []; }
  try { LISTS = Object.assign({ roles: [], buildings: [] }, (await DB.get('lists')) || {}); } catch (e) { }
  const v = await DB.get('state'); if (v && v.settings) { S = v; normalize(); } else { try { const t = await DB.get('tmpl'); if (t && t.settings) tmplApplyTo(t, true); } catch (e) { } }
  renderAll(); HIST.cur = hPack(S); hBtns();
})();


/* ---------- Word export ---------- */
async function exportDOCX() {
  if (!(await ensureLib('docx'))) return toast('تعذر تحميل مكتبة Word');
  try { await exportDOCX_(); } catch (e) { console.error(e); toast('خطأ أثناء تصدير Word: ' + (e && e.message || e)); }
}
async function exportDOCX_() {
  toast('جاري تجهيز ملف Word...');
  const D = docx, st = S.settings, FONT = 'Tahoma';
  const bytes = u => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const run = (t, o = {}) => new D.TextRun(Object.assign({ text: cleanTxt(t), font: FONT, rightToLeft: true }, o));
  const para = (t, o = {}) => new D.Paragraph({ bidirectional: true, alignment: o.align || D.AlignmentType.CENTER, pageBreakBefore: !!o.brk, spacing: { before: o.before || 80, after: o.after || 80 }, children: [run(t, { bold: !!o.bold, size: (o.size || 24), color: o.color })] });
  async function pic(src, maxW, maxH) { const im = await loadImg(src); if (!im) return null; const k = Math.min(maxW / im.width, maxH / im.height, 1e9); const type = src.startsWith('data:image/png') ? 'png' : 'jpg'; return new D.ImageRun({ type, data: bytes(src), transformation: { width: Math.round(im.width * k), height: Math.round(im.height * k) } }); }
  const border = { style: D.BorderStyle.SINGLE, size: 4, color: '8A7F70' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (t, o = {}) => new D.TableCell({ borders, width: o.w ? { size: o.w, type: D.WidthType.PERCENTAGE } : undefined, columnSpan: o.span, shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined, verticalAlign: D.VerticalAlign.CENTER, children: [para(t, { bold: o.bold, size: 22, before: 40, after: 40, color: o.color })] });
  const table = rows => new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, rows });
  const photosTable = async (arr, cols0, mw0, mh0, ph, defPer) => {
    ph = ph || { frame: 'auto', fit: 'cover', per: 0 }; let cols = cols0, mw = mw0, mh = mh0;
    const gmm = GAPMM(ph), pmm = PADMM(ph), gpx = gmm * 3.7795, ppx = pmm * 3.7795, gtw = Math.round(gmm * 56.7), ptw = Math.round(pmm * 56.7);
    { const [pw1, ph1] = docSize(), aw0 = (pw1 - (mgS().l + mgS().r) * 56.7) / 15 - 20 - 2 * ppx, ah0 = (ph1 - (mgS().t + mgS().b) * 56.7) / 15 - 230 - 2 * ppx; mw = aw0 / cols0 - gpx; mh = ah0 / Math.ceil(arr.length / cols0) - gpx; if (arr.length === 1) { mh = ah0 - gpx; mw = Math.min(mw, mh * 0.65); } }
    if (ph.frame !== 'auto' || ph.fit !== 'cover' || ph.per) {
      const n = arr.length, per = ph.per || defPer || 6, nn = Math.min(n, per); const lnd = arr.slice(0, nn).filter(c => { const d = dimsOf(c); return d.w >= d.h; }).length; cols = colsFor(Math.max(1, nn), ph.fit === 'auto' && ph.frame === 'auto' ? (lnd * 2 >= nn ? 'l' : 'p') : ph.frame);
      const [pw1, ph1] = docSize(); let aw = (pw1 - (mgS().l + mgS().r) * 56.7) / 15 - 20, ah = (ph1 - (mgS().t + mgS().b) * 56.7) / 15 - 170; const rws = Math.ceil(Math.max(1, nn) / cols);
      aw -= 2 * ppx; ah -= 2 * ppx; mw = aw / cols - gpx; mh = ah / rws - gpx; const ar = ph.fit === 'auto' ? 0 : frameAR(ph.frame); if (ar) { mw = Math.min(mw, mh * ar); mh = mw / ar; }
    }
    const crop = ph.fit === 'cover' && ph.frame !== 'auto';
    const arr2 = crop ? await Promise.all(arr.map(a => cropCover(a, mw * 2, mh * 2))) : arr;
    arr = arr2;
    const rows = []; for (let i = 0; i < arr.length; i += cols) { const cells = []; for (let j = 0; j < cols; j++) { const src = arr[i + j]; const r = src ? await pic(src, mw, mh) : null; cells.push(new D.TableCell({ borders: { top: { style: D.BorderStyle.NONE }, bottom: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE } }, margins: { top: Math.round(gtw / 2), bottom: Math.round(gtw / 2), left: Math.round(gtw / 2), right: Math.round(gtw / 2) }, children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: r ? [r] : [] })] })); } rows.push(new D.TableRow({ children: cells })); }
    const tw = Math.round(cols * (mw + gpx) * 15); return new D.Table({ visuallyRightToLeft: true, alignment: D.AlignmentType.CENTER, width: { size: tw, type: D.WidthType.DXA }, columnWidths: Array(cols).fill(Math.round(tw / cols)), rows });
  };
  const ch = [];
  // cover
  ch.push(para(st.title || 'التقرير اليومي', { bold: true, size: 56, before: 200 }));
  if (st.project) ch.push(para(st.project, { bold: true, size: 40 }));
  ch.push(para(fmtDate(st.date), { bold: true, size: 32, color: '555555' }));
  if (st.hero) {
    const m = mgS(), uw = Math.round((docSize()[0] - (m.l + m.r) * 56.7) * 96 / 1440), uh = Math.round((docSize()[1] - (m.t + m.b) * 56.7) * 96 / 1440), hk = (st.heroScale || 100) / 100, bw = Math.round(uw * hk), bh = Math.max(150, Math.min(Math.round(uw * 0.89), uh - 330)) * hk;
    let r = null;
    if (st.heroFit === 'contain') r = await pic(st.hero, bw, Math.round(bh)); else { const cr = await cropCover(st.hero, bw * 2, Math.round(bh) * 2); r = await pic(cr, bw, Math.round(bh)); }
    const dx = st.heroDx || 0;
    if (r) ch.push(new D.Paragraph({ alignment: dx > 15 ? D.AlignmentType.RIGHT : dx < -15 ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, spacing: { before: 200 }, children: [r] }));
  }
  const GM = {}; GM.mp = ch.length;
  // manpower (imported sheet)
  if (useGrid()) {
    const g = S.manpower.grid, L = gridLayout(), meta = L.pop(), sh = st.sheet || {};
    const [pw, ph] = docSize(), tw = pw - Math.round((mgS().l + mgS().r) * 56.7), uh = ph - Math.round((mgS().t + mgS().b) * 56.7) - 1100;
    const sc = Math.min(tw / meta.Wn, uh / meta.Hn) * (sh.scale || 100) / 100;
    const cw = g.colw.map(w => Math.max(40, Math.round(w * sc))), tot = cw.reduce((a, b) => a + b, 0);
    const at = {}; g.cells.forEach((c, i) => { at[c.r + ',' + c.c] = [c, L[i]]; });
    const occ = {}; g.cells.forEach(c => { for (let r = c.r; r < c.r + c.rs; r++) for (let k = c.c; k < c.c + c.cs; k++) if (r !== c.r || k !== c.c) occ[r + ',' + k] = 1; });
    const bd = { style: D.BorderStyle.SINGLE, size: 4, color: '7D7468' }, borders = { top: bd, bottom: bd, left: bd, right: bd };
    const rowsW = [];
    for (let r = 0; r < g.nr; r++) {
      const kids = [];
      for (let c = 0; c < g.nc; c++) {
        if (occ[r + ',' + c]) continue;
        const e = at[r + ',' + c], cell = e ? e[0] : { rs: 1, cs: 1, t: '', fill: '' }, lay = e ? e[1] : { t: '', fs: 10, bold: false };
        let w = 0; for (let k = c; k < c + cell.cs && k < g.nc; k++) w += cw[k];
        kids.push(new D.TableCell({ borders, columnSpan: cell.cs > 1 ? cell.cs : undefined, rowSpan: cell.rs > 1 ? cell.rs : undefined, width: { size: w, type: D.WidthType.DXA }, shading: { type: D.ShadingType.CLEAR, fill: (cell.fill || '#FFFFFF').replace('#', ''), color: 'auto' }, verticalAlign: D.VerticalAlign.CENTER, margins: { top: 0, bottom: 0, left: 20, right: 20 }, children: [para(lay.t, { bold: lay.bold, size: Math.max(5, Math.round(lay.fs * sc / 10 * ((st.fontScale || 100) / 100))), before: 0, after: 0 })] }));
      }
      rowsW.push(new D.TableRow({ height: { value: Math.max(60, Math.round(g.rowh[r] * sc * (sh.rowH || 100) / 100)), rule: D.HeightRule.EXACT }, cantSplit: true, children: kids }));
    }
    ch.push(para('', { size: 2, brk: true, before: 0, after: 0 }));
    ch.push(new D.Table({ visuallyRightToLeft: g.rtl, alignment: D.AlignmentType.CENTER, layout: D.TableLayoutType.FIXED, width: { size: tot, type: D.WidthType.DXA }, columnWidths: cw, rows: rowsW }));
  } else if (st.onePage && ((S.manpower.labor || []).length || (S.manpower.staff || []).length)) {
    const d = sheetData(), sh = st.sheet || {};
    const half = Math.ceil(d.labor.length / 2), A = d.labor.slice(0, half), B = d.labor.slice(half), pad = ['', '', '', '', ''];
    const bottomRows = Math.max(d.staff.length + 2, d.equip.length + 2, d.summary.length + 1);
    const pageH = docSize()[1], usable = pageH - 3300 - (sh.dy > 0 ? sh.dy * 4 : 0);
    const kf = (sh.scale || 100) / 100;
    const rhT = Math.max(100, Math.min(330, Math.floor(usable / (half + 1 + bottomRows + 1)))) , rh = Math.round(rhT * kf * (sh.rowH || 100) / 100);
    const fsz = Math.max(6, Math.min(20, Math.round(rh * 0.075)));
    const c2 = (t, o = {}) => new D.TableCell({ borders, width: o.w ? { size: o.w, type: D.WidthType.PERCENTAGE } : undefined, shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined, margins: { top: 0, bottom: 0, left: 30, right: 30 }, verticalAlign: D.VerticalAlign.CENTER, children: [para(t, { bold: o.bold, size: fsz, before: 0, after: 0, color: o.color })] });
    const row = (cells, w, fill, bold, color) => new D.TableRow({ height: { value: rh, rule: D.HeightRule.EXACT }, cantSplit: true, children: cells.map((v, k) => c2(v, { w: w[k], fill, bold, color })) });
    const ind = { size: Math.round((sh.dx || 0) * -8), type: D.WidthType.DXA };
    const mk = (hdr, rows, w, foot) => { const r = [row(hdr, w, '2B2B2B', true, 'FFFFFF')]; rows.forEach((x, i) => r.push(row(x, w, i % 2 ? 'F3F1ED' : undefined))); (foot || []).forEach(x => r.push(row(x, w, 'B8A58C', true))); return new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, indent: ind, rows: r }); };
    ch.push(para(TT('sheet', 'بيان أعداد اليد العاملة والمعدات بالموقع'), { bold: true, size: 28, brk: true, before: Math.max(0, (sh.dy || 0) * 4), after: 40 }));
    const rows = A.map((a, i) => a.concat(B[i] || pad));
    const vw = [17 * (sh.wItem || 100) / 100, 8 * (sh.wContr || 100) / 100, 12 * (sh.wPlace || 100) / 100], vk = 37 / (vw[0] + vw[1] + vw[2]);
    const w10 = [4, vw[0] * vk, vw[1] * vk, 4, vw[2] * vk].map(x => Math.round(x * 10) / 10), hd = [LB('م'), LB('البند'), LB('المقاول'), LB('العدد'), LB('مكان العمل')];
    ch.push(mk(hd.concat(hd), rows, w10.concat(w10).map(x => x * 2)));
    ch.push(para('', { size: 4, before: 0, after: 0 }));
    const nb = { top: { style: D.BorderStyle.NONE }, bottom: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE } };
    const wrap = t => new D.TableCell({ borders: nb, width: { size: 33, type: D.WidthType.PERCENTAGE }, children: [t, new D.Paragraph({ spacing: { before: 0, after: 0 }, children: [] })] });
    const parts = [wrap(mk([LB('التخصص'), LB('العدد')], d.staff, [80, 20], [[LB('المجموع'), String(d.staffT)]]))];
    if (d.equip.length) parts.push(wrap(mk([LB('المعدة'), LB('العدد')], d.equip, [80, 20], [[LB('إجمالي المعدات'), String(d.eqT)]])));
    parts.push(wrap(mk(['الملخص', 'العدد'], d.summary.slice(0, d.nSum), [75, 25], d.summary.slice(d.nSum))));
    ch.push(new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: [new D.TableRow({ cantSplit: true, children: parts })] }));
  } else for (const t of mpTables()) {
    ch.push(para(t.title, { bold: true, size: 36, brk: true }));
    const tw = t.cols.reduce((a, c) => a + c[1], 0), w = t.cols.map(c => Math.round(c[1] / tw * 100));
    const rows = [new D.TableRow({ tableHeader: true, children: t.cols.map((c, i) => cell(c[0], { w: w[i], fill: '2B2B2B', bold: true, color: 'FFFFFF' })) })];
    t.rows.forEach((r, i) => rows.push(new D.TableRow({ children: r.map((v, k) => cell(v, { w: w[k], fill: i % 2 ? 'F3F1ED' : undefined })) })));
    t.foot.forEach(r => rows.push(new D.TableRow({ children: r.map((v, k) => cell(v, { w: w[k], fill: 'B8A58C', bold: true })) })));
    ch.push(table(rows));
  }
  // manpower (simple)
  const mp = S.manpower;
  if (mp.rows.length && staffOn()) {
    ch.push(para(TT('mp', 'الكادر الفني'), { bold: true, size: 36, brk: true }));
    if (mp.image) { const r = await pic(mp.image, 560, 760); if (r) ch.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [r] })); }
    else {
      const hd = ['م', 'المسمى الوظيفي', 'الشركة / المقاول', 'العدد'], w = [8, 42, 35, 15];
      const rows = [new D.TableRow({ tableHeader: true, children: hd.map((h, i) => cell(h, { w: w[i], fill: '2B2B2B', bold: true, color: 'FFFFFF' })) })];
      mp.rows.forEach((r, i) => rows.push(new D.TableRow({ children: [String(i + 1), r.role, r.company, r.count].map((v, k) => cell(v, { w: w[k], fill: i % 2 ? 'F3F1ED' : undefined })) })));
      const tot = mp.rows.reduce((a, r) => a + (parseFloat(r.count) || 0), 0);
      rows.push(new D.TableRow({ children: [cell('', { w: w[0], fill: 'B8A58C' }), cell('إجمالي الكادر الفني', { w: w[1], fill: 'B8A58C', bold: true }), cell('', { w: w[2], fill: 'B8A58C' }), cell(String(tot), { w: w[3], fill: 'B8A58C', bold: true })] }));
      ch.push(table(rows));
    }
  }
  GM.qty = ch.length;
  if (qtyRows().length) {
    ch.push(para(TT('qty', 'الكميات المنفذة'), { bold: true, size: 36, brk: true }));
    const hd = ['م', 'البند', 'الوحدة', 'كمية اليوم', 'الإجمالي'], w = [7, 43, 14, 18, 18];
    const rows = [new D.TableRow({ tableHeader: true, children: hd.map((h, i) => cell(h, { w: w[i], fill: '2B2B2B', bold: true, color: 'FFFFFF' })) })];
    qtyRows().forEach((r, i) => rows.push(new D.TableRow({ children: [String(i + 1), r.item, r.unit, r.qty, r.total].map((v, k) => cell(v, { w: w[k], fill: i % 2 ? 'F3F1ED' : undefined })) })));
    ch.push(table(rows));
  }
  GM.sup = ch.length;
  for (const sp of S.supplies) {
    ch.push(para(TT('sup', 'التوريدات الخاصة بالمشروع'), { bold: true, size: 36, brk: true }));
    ch.push(await (async () => { const ph = sp.photos.filter(Boolean); return photosTable(ph, ph.length === 1 ? 1 : (ph.length === 2 || ph.length === 4 ? 2 : 3), ph.length === 1 ? 300 : (ph.length === 2 || ph.length === 4 ? 230 : 150), ph.length === 1 ? 420 : 260, plOf(sp), 6); })());
    ch.push(para(sp.material || '', { bold: true, size: 30 }));
    if (sp.supplier) ch.push(para('المورد: ' + sp.supplier, { size: 26 }));
  }
  GM.works = ch.length;
  if (S.works.length) ch.push(para(TT('works', 'الأعمال المنفذة بالمشروع'), { bold: true, size: 44, brk: true, before: 1500 }));
  for (const w of S.works) {
    const ph = w.photos.filter(Boolean);
    ch.push(para(w.cat || '', { bold: true, size: 36, brk: true }));
    if (ph.length) ch.push(await photosTable(ph, ph.length === 1 ? 1 : (ph.length === 2 || ph.length === 4 ? 2 : 3), ph.length === 1 ? 300 : (ph.length === 2 || ph.length === 4 ? 230 : 150), ph.length === 1 ? 420 : 260, plOf(w), 6));
    ch.push(para('', {}));
    ch.push(table([
      new D.TableRow({ children: [cell('الأعمال', { w: 20, fill: 'E6E1D9', bold: true }), cell(w.work, { w: 80, span: 3, bold: true })] }),
      new D.TableRow({ children: [cell('المكان', { w: 20, fill: 'E6E1D9', bold: true }), cell(w.zone, { w: 80, span: 3 })] }),
      new D.TableRow({ children: [cell('المبنى', { w: 20, fill: 'E6E1D9', bold: true }), cell(w.building, { w: 20 }), cell(w.floor, { w: 25 }), cell(w.location, { w: 35 })] })
    ]));
  }
  GM.pages = ch.length;
  const addWPage = async pg => {
    ch.push(para(pg.title || '', { bold: true, size: 36, brk: true }));
    (pg.text || '').split('\n').forEach(l => ch.push(para(l, { size: 26, align: D.AlignmentType.RIGHT })));
    const ph = (pg.photos || []).filter(Boolean); if (ph.length) ch.push(await photosTable(ph, ph.length === 1 ? 1 : 2, ph.length === 1 ? 320 : 230, 300, plOf(pg), 6));
  };
  for (const pg of (S.pages || [])) await addWPage(pg);
  for (const b of (S.blocks || [])) {
    GM['b:' + b.id] = ch.length;
    if (b.type === 'table' && b.rich && window.rtWord) rtWord(b, { D, para, pic, borders }).forEach(x => ch.push(x));
    else if (b.type === 'table') {
      const cols = b.cols && b.cols.length ? b.cols : [''], w = Math.floor(90 / cols.length);
      ch.push(para(b.title || '', { bold: true, size: 36, brk: true }));
      ch.push(table([new D.TableRow({ children: [cell('م', { w: 10, fill: '2B2B2B', bold: true })].concat(cols.map(c => cell(c, { w, fill: 'E6E1D9', bold: true }))) })].concat((b.rows || []).map((r, i) => new D.TableRow({ children: [cell(String(i + 1), { w: 10 })].concat(cols.map((c, k) => cell(r[k] == null ? '' : String(r[k]), { w }))) })))));
    } else if (b.type === 'chart') {
      ch.push(para(b.title || '', { bold: true, size: 36, brk: true }));
      { const r = await pic(chartPng(b), 560, 330); if (r) ch.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [r] })); }
    } else if (b.type === 'canvas') {
      { const A = CVA(), w = 560, r = await pic(await cvPng(b), w, Math.min(820, Math.round(w * A.h / A.w))); ch.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, pageBreakBefore: true, children: r ? [r] : [] })); }
    } else if (b.type === 'divider') {
      ch.push(para(b.title || '', { bold: true, size: 44, brk: true, before: 1500 }));
      (b.text || '').split('\n').forEach(l => ch.push(para(l, { size: 26 })));
    } else if (b.type === 'photos' && b.paras && window.rtParasWord) (await rtParasWord(b, { D, para, pic, borders })).forEach(x => ch.push(x));
    else await addWPage(b);
  }
  GM.end = ch.length;
  { const r = reorderGroups(ch, GM); ch.length = 0; r.forEach(x => ch.push(x)); }
  if (tocS().on) { let en = []; try { buildSlides(); en = tocEntries(0); } catch (e) { } if (!en.length) en = grpOrder().filter(k => !isOff(k)).map(k => [tocName(k), 0]); const tp = [para(TT('toc', 'فهرس التقرير'), { bold: true, size: 40, brk: true })]; en.forEach((e, i) => tp.push(para((i + 1) + '. ' + e[0], { size: 28, before: 120 }))); ch.splice(GM.mp, 0, ...tp); }
  ch.push(para(TT('end', 'نهاية التقرير اليومي'), { bold: true, size: 44, brk: true, before: 1500 }));
  ch.push(para((S.settings.thanks || 'شكراً لكم'), { bold: true, size: 56, color: '8A7A64' }));
  // header logos
  const logos = st.logos.filter(Boolean), hr = [];
  const lgFill = st.logoFill !== false && logos.length > 0;
  let hdrTable = null;
  if (lgFill) {
    const m = mgS(), usable = Math.round((docSize()[0] - (m.l + m.r) * 56.7) * 96 / 1440), n = logos.length, cw = Math.floor(usable / n), nb = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bd = { top: nb, bottom: nb, left: nb, right: nb };
    const hb = hdrS().bar.on ? { type: D.ShadingType.CLEAR, fill: hdrS().bar.c.replace('#', ''), color: 'auto' } : undefined, cells = [];
    for (const l of logos) { const r = await pic(l, cw - 16, 56); cells.push(new D.TableCell({ borders: bd, width: { size: Math.floor(10000 / n), type: D.WidthType.DXA }, shading: hb, verticalAlign: D.VerticalAlign.CENTER, children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 40, after: 40 }, children: r ? [r] : [] })] })); }
    hdrTable = new D.Table({ visuallyRightToLeft: true, width: { size: 100, type: D.WidthType.PERCENTAGE }, columnWidths: cells.map(() => Math.floor(10000 / n)), borders: { top: nb, bottom: nb, left: nb, right: nb, insideHorizontal: nb, insideVertical: nb }, rows: [new D.TableRow({ children: cells })] });
  }
  if (!lgFill) for (const [li, l] of logos.entries()) { const lk = ((st.logoScale || [])[li] || 100) / 100; const r = await pic(l, Math.round(110 * lk), Math.round(40 * lk)); if (r) { hr.push(r); hr.push(run('   ')); } }
  const wmr = [], wm = wmS();
  if (wm.img && wm.on) { try {
    const im = await loadImg(wm.img), [pw0, ph0] = docSize(), kpx = 96 / 1440, ww = pw0 * kpx * wm.size / 100, k = Math.min(ww / im.width, ph0 * kpx * 0.8 / im.height);
    const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d'); cx.globalAlpha = wm.op / 100; cx.drawImage(im, 0, 0);
    const d = cv.toDataURL('image/png');
    wmr.push(new D.ImageRun({ type: 'png', data: bytes(d), transformation: { width: Math.round(im.width * k), height: Math.round(im.height * k) }, floating: { horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, align: D.HorizontalPositionAlign.CENTER }, verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, align: D.VerticalPositionAlign.CENTER }, behindDocument: true, allowOverlap: true, wrap: { type: D.TextWrappingType.NONE } } }));
  } catch (e) { console.warn('wm', e); } }
  const barShade = hdrS().bar.on ? { type: D.ShadingType.CLEAR, fill: hdrS().bar.c.replace('#', ''), color: 'auto' } : undefined;
  const headerEmpty = new D.Header({ children: [new D.Paragraph({ spacing: { before: 0, after: 0 }, children: wmr.slice() })] });
  const headerNoLogo = new D.Header({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, shading: barShade, spacing: { before: 60, after: 300 }, children: wmr.slice() })] });
  const header = new D.Header({ children: hdrTable ? [hdrTable, new D.Paragraph({ children: wmr, spacing: { before: 0, after: 0 } })] : [new D.Paragraph({ alignment: D.AlignmentType.CENTER, shading: hdrS().bar.on ? { type: D.ShadingType.CLEAR, fill: hdrS().bar.c.replace('#', ''), color: 'auto' } : undefined, spacing: { before: 60, after: 60 }, children: hr.concat(wmr) })] });
  const ftW = ftS(); const wNB = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' }, nbs = { top: wNB, bottom: wNB, left: wNB, right: wNB };
  const ftWord = () => { const tx = ftText(ftW.right.replace(/\{page_name\}/g, ''), ''); const half = Math.floor(10000 / 2); const mk = (children, al) => new D.TableCell({ borders: nbs, width: { size: half, type: D.WidthType.DXA }, children: [new D.Paragraph({ alignment: al, children })] }); return new D.Footer({ children: [new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, borders: { top: wNB, bottom: wNB, left: wNB, right: wNB, insideHorizontal: wNB, insideVertical: wNB }, rows: [new D.TableRow({ children: [mk(pnOn() ? [new D.TextRun({ children: [D.PageNumber.CURRENT, ' / ', D.PageNumber.TOTAL_PAGES], size: 18, color: '666666', font: 'Tahoma' })] : [], D.AlignmentType.LEFT), mk(tx ? [new D.TextRun({ text: tx, rightToLeft: true, size: 18, color: '666666', font: 'Tahoma' })] : [], D.AlignmentType.RIGHT)] })] })] }); };
  const footerW = ftW.on ? ftWord() : new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, bidirectional: true, children: pnOn() ? [new D.TextRun({ rightToLeft: true, children: ['صفحة ', D.PageNumber.CURRENT, ' من ', D.PageNumber.TOTAL_PAGES], size: 18, color: '666666', font: 'Tahoma' })] : [] })] });
  const doc = new D.Document({ sections: [{ properties: { titlePage: logoMode(st) !== 'all', page: { size: { width: Math.min(...docSize()), height: Math.max(...docSize()), orientation: isLand() ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT }, margin: { top: Math.round(mgS().t * 56.7), bottom: Math.round(mgS().b * 56.7), left: Math.round(mgS().l * 56.7), right: Math.round(mgS().r * 56.7), header: 300, footer: 300 } } }, headers: { default: logoMode(st) === 'cover' ? headerEmpty : logoMode(st) === 'none' ? headerNoLogo : header, first: (logoMode(st) === 'rest' || logoMode(st) === 'none') ? headerNoLogo : header }, footers: { default: footerW, first: footerW }, children: ch }] });
  const raw = await (await D.Packer.toBlob(doc)).arrayBuffer();
  saveBlob(await repackOffice(raw, DOCX_MIME), 'daily-report-' + st.date + '.docx');
  toast('تم تحميل ملف Word');
}

;(function(){ const ed = document.getElementById('editor'); ed.addEventListener('toggle', e => { const d = e.target; if (d.tagName !== 'DETAILS' || d.parentElement !== ed) return; if (d.open) { ed.querySelectorAll(':scope > details').forEach(o => { if (o !== d && o.open) { o.open = false; openSet.delete(o.dataset.id); } }); } }, true); })();

/* ---------- Import from PowerPoint / Word ---------- */
const AR_MONTHS = [['يناير', 'jan', 'كانون الثاني'], ['فبراير', 'feb', 'شباط'], ['مارس', 'mar', 'آذار'], ['أبريل', 'ابريل', 'apr', 'نيسان'], ['مايو', 'may', 'أيار'], ['يونيو', 'jun', 'حزيران'], ['يوليو', 'jul', 'تموز'], ['أغسطس', 'اغسطس', 'aug', 'آب'], ['سبتمبر', 'sep', 'أيلول'], ['أكتوبر', 'اكتوبر', 'oct', 'تشرين الأول'], ['نوفمبر', 'nov', 'تشرين الثاني'], ['ديسمبر', 'dec', 'كانون الأول']];
const impNorm = t => String(t || '').replace(/[\u064B-\u065F\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
/* ---------- EMF/WMF metafiles (v45): text extraction + canvas render ---------- */
// Parses Windows Enhanced Metafiles (EMF) and Windows Metafiles (WMF) client-side.
// Two uses: (1) recover table text (Excel tables pasted as pictures), (2) render to a
// canvas so image-only pages can be imported as photo pages.
function metaParse(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u8.length < 8) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  // EMF: record 1 = EMR_HEADER (type 1), signature ' EMF' at offset 40
  if (dv.getUint32(0, true) === 1 && u8.length > 44 && dv.getUint32(40, true) === 0x464D4520) return emfParse(u8, dv);
  // WMF: placeable key 0x9AC6CDD7, or standard header type 1/2
  const k = dv.getUint32(0, true);
  if (k === 0x9AC6CDD7) return wmfParse(u8, dv, 22);
  if (u8.length >= 18 && (dv.getUint16(0, true) === 1 || dv.getUint16(0, true) === 2) && dv.getUint16(2, true) === 9) return wmfParse(u8, dv, 0);
  return null;
}
function emfParse(u8, dv) {
  const texts = [], draw = []; let off = 0, bw = 0, bh = 0;
  const fonts = {}, objs = {}; let curFont = null, txColor = '#000', bkColor = '#fff', bkMode = 1, ta = 0, curBrush = null;
  const st = { x: 0, y: 0, wox: 0, woy: 0, wex: 1, wey: 1, vex: 1, vey: 1 };
  const stack = [];
  const save = () => { stack.push(JSON.parse(JSON.stringify({ st, txColor, bkColor, bkMode, curFont, ta, curBrush }))); draw.push({ op: 'save' }); };
  const restore = () => { const s = stack.pop(); if (s) { Object.assign(st, s.st); txColor = s.txColor; bkColor = s.bkColor; bkMode = s.bkMode; curFont = s.curFont; ta = s.ta; curBrush = s.curBrush; draw.push({ op: 'restore' }); } };
  while (off + 8 <= u8.length) {
    const rt = dv.getUint32(off, true), rs = dv.getUint32(off + 4, true);
    if (rs < 8 || off + rs > u8.length) break;
    const b = off + 8;
    try {
      if (rt === 1) { bw = dv.getInt32(b + 8, true) - dv.getInt32(b, true); bh = dv.getInt32(b + 12, true) - dv.getInt32(b + 4, true); }
      else if (rt === 9) { st.wex = dv.getInt32(b, true); st.wey = dv.getInt32(b + 4, true); }
      else if (rt === 10) { st.wox = dv.getInt32(b, true); st.woy = dv.getInt32(b + 4, true); }
      else if (rt === 11) { st.vex = dv.getInt32(b, true); st.vey = dv.getInt32(b + 4, true); }
      else if (rt === 12) { /* viewport org */ }
      else if (rt === 18) bkMode = dv.getUint32(b, true);
      else if (rt === 24) txColor = 'rgb(' + dv.getUint8(b) + ',' + dv.getUint8(b + 1) + ',' + dv.getUint8(b + 2) + ')';
      else if (rt === 25) bkColor = 'rgb(' + dv.getUint8(b) + ',' + dv.getUint8(b + 1) + ',' + dv.getUint8(b + 2) + ')';
      else if (rt === 22) ta = dv.getUint32(b, true);
      else if (rt === 30) draw.push({ op: 'clip', r: [dv.getInt32(b, true), dv.getInt32(b + 4, true), dv.getInt32(b + 8, true), dv.getInt32(b + 12, true)] });
      else if (rt === 27) { st.x = dv.getInt32(b, true); st.y = dv.getInt32(b + 4, true); }
      else if (rt === 33) save();
      else if (rt === 34) restore();
      else if (rt === 37) { const ih = dv.getUint32(b, true); curFont = fonts[ih] || curFont; if (ih >= 0x80000000) { const ix = ih - 0x80000000; if (ix <= 4) curBrush = { kind: 'brush', c: ['#fff', '#c0c0c0', '#808080', '#404040', '#000'][ix] }; else if (ix === 5) curBrush = null; } else if (objs[ih] && objs[ih].kind === 'brush') curBrush = objs[ih]; }
      else if (rt === 38 || rt === 95) { const ih = dv.getUint32(b, true); objs[ih] = { kind: 'pen', style: dv.getUint32(b + 4, true), w: rt === 38 ? dv.getUint32(b + 8, true) : dv.getUint32(b + 16, true), c: 'rgb(' + dv.getUint8(b + (rt === 38 ? 16 : 20)) + ',' + dv.getUint8(b + (rt === 38 ? 17 : 21)) + ',' + dv.getUint8(b + (rt === 38 ? 18 : 22)) + ')' }; }
      else if (rt === 39) { const ih = dv.getUint32(b, true); objs[ih] = { kind: 'brush', c: 'rgb(' + dv.getUint8(b + 8) + ',' + dv.getUint8(b + 9) + ',' + dv.getUint8(b + 10) + ')' }; }
      else if (rt === 40) { const ih = dv.getUint32(b, true); delete objs[ih]; delete fonts[ih]; }
      else if (rt === 54) { const nx = dv.getInt32(b, true), ny = dv.getInt32(b + 4, true); draw.push({ op: 'line', x1: st.x, y1: st.y, x2: nx, y2: ny, pen: lastPen(objs) }); st.x = nx; st.y = ny; }
      else if (rt === 42 || rt === 43) { draw.push({ op: rt === 42 ? 'ellipse' : 'rect', x: dv.getInt32(b + 16, true), y: dv.getInt32(b + 20, true), w: dv.getInt32(b + 24, true) - dv.getInt32(b + 16, true), h: dv.getInt32(b + 28, true) - dv.getInt32(b + 20, true), pen: lastPen(objs), brush: lastBrush(objs) }); }
      else if (rt === 87 || rt === 86 || rt === 91 || rt === 90) { const n = dv.getUint32(b + 20, true), pts = []; let p = b + 24; if (rt === 90 || rt === 91) { const np = dv.getUint32(b + 24, true); p = b + 28 + np * 4; } for (let i = 0; i < n && p + 4 <= off + rs; i++) { pts.push([dv.getInt16(p, true), dv.getInt16(p + 2, true)]); p += 4; } draw.push({ op: rt === 86 || rt === 91 ? 'poly' : 'polyline', pts, pen: lastPen(objs), brush: lastBrush(objs) }); }
      else if (rt === 82 || rt === 26) { const ih = dv.getUint32(b, true), hgt = dv.getInt32(b + 12, true), wgt = dv.getUint16(b + 24, true); let face = ''; for (let i = 0; i < 32; i++) { const ch = dv.getUint16(b + 28 + i * 2, true); if (!ch) break; face += String.fromCharCode(ch); } fonts[ih] = { h: Math.abs(hgt) || 12, bold: wgt >= 700, face: face || 'Tahoma' }; if (rt === 26) curFont = fonts[ih]; }
      else if (rt === 83 || rt === 84) {
        const base = b + 16 + 12, px = dv.getInt32(base, true), py = dv.getInt32(base + 4, true), nch = dv.getUint32(base + 8, true), offS = dv.getUint32(base + 12, true), opt = dv.getUint32(base + 16, true);
        const rx = dv.getInt32(base + 20, true), ry = dv.getInt32(base + 24, true), rx2 = dv.getInt32(base + 28, true), ry2 = dv.getInt32(base + 32, true);
        let s = '';
        if (rt === 84) { for (let i = 0; i < nch; i++) s += String.fromCharCode(dv.getUint16(off + offS + i * 2, true)); }
        else { for (let i = 0; i < nch; i++) s += String.fromCharCode(u8[off + offS + i]); }
        const f = curFont || { h: 12, bold: false, face: 'Tahoma' };
        if (s.trim()) { texts.push({ x: px, y: py, s }); draw.push({ op: 'text', x: px, y: py, s, f, ta, color: txColor, bk: bkMode === 2 || (opt & 2) ? bkColor : null, rect: (opt & 6) ? [rx, ry, rx2, ry2] : null }); }
      }
      else if (rt === 96 || rt === 97) { const base = b + 16, nstr = dv.getUint32(base + 16, true), offA = dv.getUint32(base + 24, true); let p = off + offA; for (let i = 0; i < nstr && p + 36 <= off + rs; i++) { const px = dv.getInt32(p, true), py = dv.getInt32(p + 4, true), n = dv.getUint32(p + 8, true), offS = dv.getUint32(p + 12, true); let s = ''; if (rt === 97) { for (let j = 0; j < n; j++) s += String.fromCharCode(dv.getUint16(off + offS + j * 2, true)); } else { for (let j = 0; j < n; j++) s += String.fromCharCode(u8[off + offS + j]); } const f = curFont || { h: 12, bold: false, face: 'Tahoma' }; if (s.trim()) { texts.push({ x: px, y: py, s }); draw.push({ op: 'text', x: px, y: py, s, f, ta, color: txColor, bk: null, rect: null }); } p += 36; } }
      else if (rt === 80 || rt === 81 || rt === 76) { const im = dibFromRec(u8, dv, off, rs, rt, curBrush); if (im) draw.push(im); }
    } catch (e) { /* skip bad record */ }
    off += rs;
    if (rt === 14) break;
  }
  return { kind: 'emf', w: bw, h: bh, texts, draw };
  function lastPen(o) { const ks = Object.keys(o); for (let i = ks.length - 1; i >= 0; i--) if (o[ks[i]].kind === 'pen') return o[ks[i]]; return null; }
  function lastBrush(o) { const ks = Object.keys(o); for (let i = ks.length - 1; i >= 0; i--) if (o[ks[i]].kind === 'brush') return o[ks[i]]; return null; }
}
function dibFromRec(u8, dv, off, rs, rt, brush) {
  try {
    // EMR_BITBLT(76): bounds(16) xDest(4)yDest(4)cx(4)cy(4) rop(4) xSrc(4)ySrc(4) xform(24) crBk(4) offBmiSrc(4) cbBmiSrc(4) offBitsSrc(4) cbBitsSrc(4) ...
    // EMR_STRETCHDIBITS(81): bounds(16) xDest yDest xSrc ySrc cxSrc cySrc offBmi cbBmi offBits cbBits iUsage rop cxDest cyDest
    // EMR_SETDIBITSTODEVICE(80): bounds(16) xDest yDest xSrc ySrc cx cy offBmi cbBmi offBits cbBits iUsage iStart cScans
    let b = off + 8, xD, yD, wD, hD, offBmi, cbBmi, offBits, cbBits, rop = 0xCC0020;
    if (rt === 76) { xD = dv.getInt32(b + 16, true); yD = dv.getInt32(b + 20, true); wD = dv.getInt32(b + 24, true); hD = dv.getInt32(b + 28, true); rop = dv.getUint32(b + 32, true); offBmi = dv.getUint32(b + 76, true); cbBmi = dv.getUint32(b + 80, true); offBits = dv.getUint32(b + 84, true); cbBits = dv.getUint32(b + 88, true); }
    else if (rt === 81) { xD = dv.getInt32(b + 16, true); yD = dv.getInt32(b + 20, true); const cxS = dv.getInt32(b + 32, true), cyS = dv.getInt32(b + 36, true); offBmi = dv.getUint32(b + 40, true); cbBmi = dv.getUint32(b + 44, true); offBits = dv.getUint32(b + 48, true); cbBits = dv.getUint32(b + 52, true); rop = dv.getUint32(b + 60, true); wD = dv.getInt32(b + 64, true); hD = dv.getInt32(b + 68, true); }
    else { xD = dv.getInt32(b + 16, true); yD = dv.getInt32(b + 20, true); wD = dv.getInt32(b + 32, true); hD = dv.getInt32(b + 36, true); offBmi = dv.getUint32(b + 40, true); cbBmi = dv.getUint32(b + 44, true); offBits = dv.getUint32(b + 48, true); cbBits = dv.getUint32(b + 52, true); }
    if (!cbBmi || !cbBits) { if (rop === 0xF00021) return brush ? { op: 'fill', x: xD, y: yD, w: wD, h: hD, c: brush.c } : null; if (rop === 0xFF0062) return { op: 'fill', x: xD, y: yD, w: wD, h: hD, c: '#fff' }; if (rop === 0x42) return { op: 'fill', x: xD, y: yD, w: wD, h: hD, c: '#000' }; return null; }
    const ho = off + offBmi; if (ho + 16 > u8.length) return null;
    const hs = dv.getUint32(ho, true), iw = dv.getInt32(ho + 4, true), ih0 = dv.getInt32(ho + 8, true), bpp = dv.getUint16(ho + 14, true), comp = dv.getUint32(ho + 16, true);
    if (comp !== 0 || (bpp !== 24 && bpp !== 32 && bpp !== 8 && bpp !== 4 && bpp !== 1)) return null;
    const ih = Math.abs(ih0) || 1, iw2 = Math.abs(iw) || 1; if (iw2 > 4000 || ih > 4000) return null;
    let pal = []; const ncol = bpp <= 8 ? (dv.getUint32(ho + 32, true) || (1 << bpp)) : 0;
    for (let i = 0; i < ncol && ho + hs + i * 4 + 4 <= u8.length; i++) pal.push([u8[ho + hs + i * 4 + 2], u8[ho + hs + i * 4 + 1], u8[ho + hs + i * 4]]);
    const bo = off + offBits; if (bo >= u8.length) return null;
    const rowB = Math.floor((bpp * iw2 + 31) / 32) * 4, px = new Uint8ClampedArray(iw2 * ih * 4);
    const topDown = ih0 < 0;
    for (let r = 0; r < ih; r++) { const sr = topDown ? r : ih - 1 - r, ro = bo + sr * rowB; if (ro + rowB > u8.length) break; for (let c = 0; c < iw2; c++) { let R, G, B; if (bpp === 24) { B = u8[ro + c * 3]; G = u8[ro + c * 3 + 1]; R = u8[ro + c * 3 + 2]; } else if (bpp === 32) { B = u8[ro + c * 4]; G = u8[ro + c * 4 + 1]; R = u8[ro + c * 4 + 2]; } else if (bpp === 8) { const p = pal[u8[ro + c]] || [255, 255, 255]; R = p[0]; G = p[1]; B = p[2]; } else if (bpp === 4) { const v = u8[ro + (c >> 1)], idx = c % 2 ? v & 15 : v >> 4, p = pal[idx] || [255, 255, 255]; R = p[0]; G = p[1]; B = p[2]; } else { const v = u8[ro + (c >> 3)], p = pal[(v >> (7 - (c % 8))) & 1] || [255, 255, 255]; R = p[0]; G = p[1]; B = p[2]; } const o = (r * iw2 + c) * 4; px[o] = R; px[o + 1] = G; px[o + 2] = B; px[o + 3] = 255; } }
    return { op: 'dib', x: xD, y: yD, w: wD, h: hD, iw: iw2, ih, px };
  } catch (e) { return null; }
}
function wmfParse(u8, dv, base) {
  const texts = [], draw = []; let off = base + 18;
  let wox = 0, woy = 0;
  const objs = []; let curFont = null, txColor = '#000', bkColor = '#fff', bkMode = 1, x = 0, y = 0, textAlign = 0;
  while (off + 6 <= u8.length) {
    const sz = dv.getUint32(off, true) * 2, fn = dv.getUint16(off + 4, true);
    if (sz < 6 || off + sz > u8.length) break;
    const p = off + 6, P = i => dv.getInt16(p + i * 2, true), U = i => dv.getUint16(p + i * 2, true);
    try {
      if (fn === 0x020B) { woy = P(0); wox = P(1); }
      else if (fn === 0x0102) bkMode = P(0);
      else if (fn === 0x0201) bkColor = 'rgb(' + u8[p] + ',' + u8[p + 1] + ',' + u8[p + 2] + ')';
      else if (fn === 0x0209) txColor = 'rgb(' + u8[p] + ',' + u8[p + 1] + ',' + u8[p + 2] + ')';
      else if (fn === 0x012E) textAlign = U(0);
      else if (fn === 0x0214) { y = P(0); x = P(1); }
      else if (fn === 0x0213) { const ny = P(0), nx = P(1); draw.push({ op: 'line', x1: x, y1: y, x2: nx, y2: ny, pen: lastOf('pen') }); x = nx; y = ny; }
      else if (fn === 0x041B || fn === 0x0418) { const y2 = P(0), x2 = P(1), y1 = P(2), x1 = P(3); draw.push({ op: fn === 0x0418 ? 'ellipse' : 'rect', x: x1, y: y1, w: x2 - x1, h: y2 - y1, pen: lastOf('pen'), brush: lastOf('brush') }); }
      else if (fn === 0x0324 || fn === 0x0325) { const n = P(0), pts = []; for (let i = 0; i < n; i++) pts.push([P(1 + i * 2), P(2 + i * 2)]); draw.push({ op: fn === 0x0324 ? 'poly' : 'polyline', pts, pen: lastOf('pen'), brush: lastOf('brush') }); }
      else if (fn === 0x02FA) objs.push({ kind: 'pen', w: U(2) || 1, c: 'rgb(' + u8[p + 6] + ',' + u8[p + 7] + ',' + u8[p + 8] + ')' });
      else if (fn === 0x02FC) objs.push({ kind: 'brush', c: 'rgb(' + u8[p + 4] + ',' + u8[p + 5] + ',' + u8[p + 6] + ')' });
      else if (fn === 0x02FB) { const hgt = P(0), wgt = U(4); let face = ''; for (let i = 0; i < 18 && p + 12 + i < off + sz; i++) { const ch = u8[p + 12 + i]; if (!ch) break; face += String.fromCharCode(ch); } objs.push({ kind: 'font', h: Math.abs(hgt) || 12, bold: wgt >= 700, face: face || 'Tahoma' }); }
      else if (fn === 0x012D) { curFont = (objs[U(0)] && objs[U(0)].kind === 'font') ? objs[U(0)] : curFont; }
      else if (fn === 0x0521) { const n = P(0); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + 2 + i]); const yy = P(Math.ceil(n / 2) + 1), xx = P(Math.ceil(n / 2) + 2); if (s.trim()) { texts.push({ x: xx, y: yy, s }); draw.push({ op: 'text', x: xx, y: yy, s, f: curFont || { h: 12, bold: false, face: 'Tahoma' }, color: txColor, bk: bkMode === 2 ? bkColor : null, rect: null }); } }
      else if (fn === 0x0a32) { const n = P(0), opt = U(1), hr = (opt & 0x0006) ? 8 : 4, yy = P(hr - 2), xx = P(hr - 1); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + hr * 2 + i]); const f = curFont || { h: 12, bold: false, face: 'Tahoma' }; if (s.trim()) { texts.push({ x: xx, y: yy, s }); draw.push({ op: 'text', x: xx, y: yy, s, f, color: txColor, bk: bkMode === 2 ? bkColor : null, rect: null }); } }
    } catch (e) { /* skip */ }
    off += sz;
    if (fn === 0x0000) break;
  }
  let bw = 0, bh = 0; draw.concat(texts).forEach(d => { if (d.w) { bw = Math.max(bw, d.x + d.w); bh = Math.max(bh, d.y + d.h); } if (d.x != null) { bw = Math.max(bw, d.x + 40); bh = Math.max(bh, d.y + 20); } });
  if (base === 22) { const bl = dv.getInt16(6, true), bt = dv.getInt16(8, true), br = dv.getInt16(10, true), bb = dv.getInt16(12, true); bw = br - bl || bw; bh = bb - bt || bh; wox = bl; woy = bt; }
  return { kind: 'wmf', w: bw, h: bh, wox, woy, texts, draw };
  function lastOf(k) { for (let i = objs.length - 1; i >= 0; i--) if (objs[i] && objs[i].kind === k) return objs[i]; return null; }
}
function metaRender(meta, maxW) {
  if (!meta || !meta.w || !meta.h) return null;
  const scale = Math.min(4, (maxW || 1400) / Math.max(1, meta.w));
  const cv = document.createElement('canvas'); cv.width = Math.round(meta.w * scale); cv.height = Math.round(meta.h * scale);
  if (cv.width < 2 || cv.height < 2) return null;
  const x2d = cv.getContext('2d'); x2d.fillStyle = '#fff'; x2d.fillRect(0, 0, cv.width, cv.height);
  const ox = -(meta.wox || 0), oy = -(meta.woy || 0);
  const X = v => (v + ox) * scale, Y = v => (v + oy) * scale;
  let depth = 0;
  for (const d of meta.draw) {
    try {
      if (d.op === 'save') { x2d.save(); depth++; }
      else if (d.op === 'restore') { if (depth > 0) { x2d.restore(); depth--; } }
      else if (d.op === 'clip') { x2d.beginPath(); x2d.rect(X(d.r[0]), Y(d.r[1]), (d.r[2] - d.r[0]) * scale, (d.r[3] - d.r[1]) * scale); x2d.clip(); }
      else if (d.op === 'line') { x2d.strokeStyle = d.pen ? d.pen.c : '#000'; x2d.lineWidth = Math.max(1, (d.pen ? d.pen.w : 1) * scale); x2d.beginPath(); x2d.moveTo(X(d.x1), Y(d.y1)); x2d.lineTo(X(d.x2), Y(d.y2)); x2d.stroke(); }
      else if (d.op === 'rect') { if (d.brush) { x2d.fillStyle = d.brush.c; x2d.fillRect(X(d.x), Y(d.y), d.w * scale, d.h * scale); } if (d.pen && d.pen.style !== 5) { x2d.strokeStyle = d.pen.c; x2d.lineWidth = Math.max(1, d.pen.w * scale); x2d.strokeRect(X(d.x), Y(d.y), d.w * scale, d.h * scale); } }
      else if (d.op === 'ellipse') { x2d.beginPath(); x2d.ellipse(X(d.x + d.w / 2), Y(d.y + d.h / 2), Math.abs(d.w * scale / 2), Math.abs(d.h * scale / 2), 0, 0, 7); if (d.brush) { x2d.fillStyle = d.brush.c; x2d.fill(); } if (d.pen) { x2d.strokeStyle = d.pen.c; x2d.lineWidth = Math.max(1, d.pen.w * scale); x2d.stroke(); } }
      else if (d.op === 'poly' || d.op === 'polyline') { if (!d.pts.length) continue; x2d.beginPath(); x2d.moveTo(X(d.pts[0][0]), Y(d.pts[0][1])); for (let i = 1; i < d.pts.length; i++) x2d.lineTo(X(d.pts[i][0]), Y(d.pts[i][1])); if (d.op === 'poly') { x2d.closePath(); if (d.brush) { x2d.fillStyle = d.brush.c; x2d.fill(); } } if (d.pen) { x2d.strokeStyle = d.pen.c; x2d.lineWidth = Math.max(1, d.pen.w * scale); x2d.stroke(); } }
      else if (d.op === 'text') { if (d.rect && d.bk) { x2d.fillStyle = d.bk; x2d.fillRect(X(d.rect[0]), Y(d.rect[1]), (d.rect[2] - d.rect[0]) * scale, (d.rect[3] - d.rect[1]) * scale); } x2d.fillStyle = d.color || '#000'; x2d.font = (d.f.bold ? 'bold ' : '') + Math.max(6, d.f.h * scale) + 'px ' + (/[^\x00-\x7F]/.test(d.f.face) ? 'Tahoma' : '"' + d.f.face.replace(/"/g, '') + '"') + ',Tahoma,Arial'; const ta = d.ta || 0; x2d.textAlign = (ta & 6) === 6 ? 'center' : (ta & 2) ? 'right' : 'left'; x2d.textBaseline = (ta & 24) === 24 ? 'alphabetic' : (ta & 8) ? 'bottom' : 'top'; x2d.fillText(d.s, X(d.x), Y(d.y)); }
      else if (d.op === 'fill') { x2d.fillStyle = d.c; x2d.fillRect(X(d.x), Y(d.y), d.w * scale, d.h * scale); }
      else if (d.op === 'dib') { const tc = document.createElement('canvas'); tc.width = d.iw; tc.height = d.ih; const tctx = tc.getContext('2d'), id = tctx.createImageData(d.iw, d.ih); id.data.set(d.px); tctx.putImageData(id, 0, 0); x2d.drawImage(tc, X(d.x), Y(d.y), d.w * scale, d.h * scale); }
    } catch (e) { /* skip element */ }
  }
  return cv;
}
// Reconstruct a spreadsheet-like grid (rows x columns of strings) from a parsed metafile.
// Column boundaries come from the table's own vertical gridlines when present (authoritative
// for Excel-pasted tables); otherwise from clustered text x positions. Rows from y clustering.
function metaToGrid(meta) {
  const texts = (meta && meta.texts || []).filter(t => t.s && t.s.trim());
  if (texts.length < 6) return null;
  // rows: cluster by y
  const ys = texts.map(t => t.y).sort((a, b) => a - b), yGaps = [];
  for (let i = 1; i < ys.length; i++) if (ys[i] > ys[i - 1]) yGaps.push(ys[i] - ys[i - 1]);
  const yMed = yGaps.length ? yGaps.sort((a, b) => a - b)[Math.floor(yGaps.length / 2)] : 20;
  const yTol = Math.max(5, yMed * 0.5);
  const rows = [];
  texts.slice().sort((a, b) => a.y - b.y).forEach(t => { let r = rows[rows.length - 1]; if (!r || t.y - r.y > yTol) { r = { y: t.y, cells: [] }; rows.push(r); } r.cells.push(t); });
  if (rows.length < 3) return null;
  // columns: vertical gridlines from line/rect ops
  let bounds = [];
  (meta.draw || []).forEach(d => {
    if (d.op === 'line' && d.x1 === d.x2 && Math.abs(d.y2 - d.y1) > yMed) bounds.push(d.x1);
    else if (d.op === 'rect') { bounds.push(d.x); bounds.push(d.x + d.w); }
  });
  bounds.sort((a, b) => a - b);
  const uniq = []; bounds.forEach(x => { if (!uniq.length || x - uniq[uniq.length - 1] > Math.max(10, yTol)) uniq.push(x); });
  const minX = Math.min(...texts.map(t => t.x)), maxX = Math.max(...texts.map(t => t.x));
  if (uniq.length >= 3) { if (minX < uniq[0] - 4) uniq.unshift(Math.min(0, minX - 1)); if (maxX > uniq[uniq.length - 1] + 4) uniq.push(maxX + 1); }
  let cols = [];
  if (uniq.length >= 3) { for (let i = 0; i < uniq.length - 1; i++) cols.push({ l: uniq[i], r: uniq[i + 1] }); }
  else { // fallback: cluster text x positions
    const xs = texts.map(t => t.x).sort((a, b) => a - b), gs = [];
    for (let i = 1; i < xs.length; i++) if (xs[i] > xs[i - 1]) gs.push(xs[i] - xs[i - 1]);
    const xMed = gs.length ? gs.sort((a, b) => a - b)[Math.floor(gs.length / 2)] : 60;
    const anchors = [];
    xs.forEach(x => { if (!anchors.length || x - anchors[anchors.length - 1].max > Math.max(25, xMed)) anchors.push({ min: x, max: x }); else anchors[anchors.length - 1].max = x; });
    if (anchors.length < 2) return null;
    cols = anchors.map((a, i) => ({ l: i ? (anchors[i - 1].max + a.min) / 2 : a.min - 1, r: i < anchors.length - 1 ? (a.max + anchors[i + 1].min) / 2 : a.max + 1 }));
  }
  if (cols.length < 2) return null;
  const grid = rows.map(r => {
    const row = new Array(cols.length).fill('');
    r.cells.sort((a, b) => b.x - a.x); // RTL: rightmost fragment first
    r.cells.forEach(t => { const ci = cols.findIndex(c => t.x >= c.l && t.x < c.r); if (ci >= 0) row[ci] = row[ci] ? t.s.trim() + ' ' + row[ci] : t.s.trim(); });
    return row;
  });
  grid.forEach(r => r.reverse()); // rightmost column first, like RTL Excel sheets
  return grid;
}
function metaLines(m) {
  const ts = (m && m.texts || []).filter(t => t.s && t.s.trim());
  if (!ts.length) return [];
  const ys = ts.map(t => t.y).sort((a, b) => a - b), gs = [];
  for (let i = 1; i < ys.length; i++) if (ys[i] > ys[i - 1]) gs.push(ys[i] - ys[i - 1]);
  const med = gs.length ? gs.sort((a, b) => a - b)[Math.floor(gs.length / 2)] : 16;
  const rows = [];
  ts.sort((a, b) => a.y - b.y).forEach(t => { let r = rows[rows.length - 1]; if (!r || t.y - r.y > Math.max(5, med * 0.5)) { r = { y: t.y, parts: [] }; rows.push(r); } r.parts.push(t); });
  return rows.map(r => r.parts.sort((a, b) => b.x - a.x).map(t => t.s.trim()).filter(Boolean).join(' ')).filter(Boolean);
}
async function metaImg(z, path) {
  try { const f = z.file(path); if (!f) return null; const u = await f.async('uint8array'); const m = metaParse(u); if (!m) return null; const cv = metaRender(m, 1400); if (!cv) return null; const b = await new Promise(r => cv.toBlob(r, 'image/png')); return b ? await readImg(new File([b], 'i.png', { type: 'image/png' }), 1400, true) : null; } catch (e) { console.warn('metaImg', e); return null; }
}
async function metaTexts(z, path) { const cache = metaTexts.c || (metaTexts.c = {}); if (cache[path]) return cache[path]; try { const f = z.file(path); if (!f) return null; const m = metaParse(await f.async('uint8array')); cache[path] = m && m.texts.length ? m : null; return cache[path]; } catch (e) { return null; } }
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
    const n2 = imgs.length, cols = L.cols ? Math.min(L.cols, Math.max(1, n2)) : (n2 <= 1 ? 1 : n2 <= 4 ? 2 : n2 <= 9 ? 3 : 4), rws = Math.ceil(n2 / cols), areaH = Math.max(0.15, 0.975 - y), cw = (0.94 - GAP * (cols - 1)) / cols, ch = (areaH - GAP * (rws - 1)) / rws;
    imgs.forEach((im, k) => { const o = cvNew('photo', 0); Object.assign(o, { x: 0.03 + (k % cols) * (cw + GAP), y: y + Math.floor(k / cols) * (ch + GAP), w: cw, h: ch, img: im, fit: L.fit || 'contain', r: 0 }); objs.push(o); });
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
  let z, pages; try { z = await JSZip.loadAsync(await file.arrayBuffer()); pages = isP ? await pptxPages(z) : await docxPages(z); if (isP && !only && ((S.blocks || []).length + (S.pages || []).length) < 1) { const px = await z.file('ppt/presentation.xml').async('string'), m = /<p:sldSz[^>]*cx="(\d+)"[^>]*cy="(\d+)"/.exec(px); if (m) { const cx = +m[1], cy = +m[2]; S.settings.orient = cx > cy ? 'l' : 'p'; } } } catch (e) { console.warn(e); return say('تعذر قراءة الملف (قد يكون تالفاً أو ليس بصيغة pptx/docx حديثة): ' + (e && e.message || e), 'err'); }
  const rep = { cover: false, works: 0, supplies: 0, pages: 0, tables: [], skipped: [], photos: 0, log: [], file: file.name || '' };
  const LG = s => rep.log.push(s);
  let curSlide = 0; const works = [], supplies = [], extra = [], st = S.settings; const mp = S.manpower; const SHT = {};
  // watermark: a full-width picture repeated on several slides
  let wmPath = ''; if (isP) { const cnt = {}; pages.forEach(p => new Set(p.pics.filter(q => q.g && q.g.w >= 0.97 && q.g.y > 0.05).map(q => q.path)).forEach(k => { cnt[k] = (cnt[k] || 0) + 1; })); const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; if (best && best[1] >= 2) wmPath = best[0]; }
  const sigOf = {}, sigCnt = {}; for (const p of pages) for (const q of p.pics) { if (!sigOf[q.path]) { const f = z.file(q.path); if (f) { const u = await f.async('uint8array'); let h = u.length; for (let k = 0; k < u.length; k += 997) h = (h * 31 + u[k]) | 0; sigOf[q.path] = h; } } }
  pages.forEach(p => new Set(p.pics.map(q => sigOf[q.path])).forEach(k => { sigCnt[k] = (sigCnt[k] || 0) + 1; })); const rep3 = q => sigCnt[sigOf[q.path]] >= 3 && pages.length >= 4;
  if (!wmPath) { const c = pages.flatMap(p => p.pics).filter(q => rep3(q) && q.g && q.g.w > 0.4 && q.g.h > 0.15).sort((a, b) => b.g.w * b.g.h - a.g.w * a.g.h)[0]; if (c) wmPath = c.path; }
  const isWm = q => q.path === wmPath || (wmPath && sigOf[q.path] === sigOf[wmPath]);
  const photoPics = p => { let a = p.pics.filter(q => !isWm(q) && !rep3(q)); if (isP) a = a.filter(q => !q.g || (q.g.w < 0.97 && !(q.g.y < 0.1 && q.g.h < 0.15) && !(q.g.w > 0.8 && q.g.h < 0.1) && q.g.w * q.g.h > 0.01)); if (isP) { a.sort((m, n) => !m.g || !n.g ? 0 : (Math.abs(m.g.y - n.g.y) > 0.06 ? m.g.y - n.g.y : (n.g.x - m.g.x))); } return a; };
  const readPics = async arr => { const out = []; for (const q of arr) { const im = await impBlobImg(z, q.path); if (im) out.push(im); } rep.photos += out.length; return out; };
  const fbBlocks = []; rep.perSlide = [];
  const fallbackPage = async (p, i, why) => {
    let objs = []; const PW = pgW(), PH = pgH(), px = v => v / PH; const lines = (p.shapes || []).filter(s => s.ps && s.ps.length);
    lines.sort((m, k) => ((m.g ? m.g.y : 0.5) - (k.g ? k.g.y : 0.5)) || ((k.g ? k.g.x : 0) - (m.g ? m.g.x : 0)));
    const seen = new Set(), paras = []; lines.forEach(s => s.ps.forEach(t => { t = String(t || '').trim(); if (t && !seen.has(t)) { seen.add(t); paras.push(t); } }));
    const pics = (p.pics || []).filter(q => !isWm(q) && !rep3(q) && !(q.g && q.g.y < 0.1 && q.g.h < 0.15 && q.g.w > 0.5)); let got = 0, lost = 0;
    const imgs = []; for (const q of pics) { const im = await impBlobImg(z, q.path); if (im) { imgs.push(im); got++; } else lost++; }
    const tabs = (p.tables || []).filter(t => t.rows && t.rows.length);
    const title = paras.length ? paras.shift() : ''; const sem = { title, paras: paras.slice(), tabs: tabs.map(t => ({ rows: t.rows })) }; objs = layoutSem(sem, imgs, '');
    if (title && !paras.length && !tabs.length && !imgs.length) { fbBlocks.push({ _i: i, id: 'b' + Date.now().toString(36) + i + 'd', type: 'divider', title: uniqueName(title.slice(0, 40)), text: '', cols: [], rows: [], photos: [], scale: 100 }); rep.pages++; rep.perSlide.push('صفحة ' + (i + 1) + ': صفحة عنوان فاصلة'); return true; }
    if (!objs.length) { rep.perSlide.push('صفحة ' + (i + 1) + ': فارغة في الملف الأصلي (لا نص ولا صور مدعومة)'); return false; }
    const id = 'b' + Date.now().toString(36) + i; const first = title || (lines[0] && lines[0].ps[0]) || '';
    fbBlocks.push({ _i: i, id, type: 'canvas', title: uniqueName((first || 'صفحة ' + (i + 1)).slice(0, 40)), text: '', cols: [], rows: [], photos: [], scale: 100, chart: { kind: 'line', cum: false }, objs, sem, semN: objs.length });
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
const loosePics = p => p.pics.filter(q => !isWm(q) && (!q.g || (q.g.w * q.g.h > 0.04 && q.g.w < 0.97)));
    const asPhotoPage = async (note, strict) => { const lp = strict ? photoPics(p).filter(q => q.g && q.g.w * q.g.h > 0.15) : loosePics(p); const ph = lp.length ? await readPics(lp) : []; if (!ph.length) return false; const lines = isP ? p.shapes.slice().sort((a, b) => (a.g ? a.g.y : 0) - (b.g ? b.g.y : 0)).flatMap(s => s.ps) : p.texts; extra.push({ title: (lines[0] || '').trim(), text: lines.slice(1).join('\n'), photos: ph, scale: 100 }); rep.pages++; if (note) rep.skipped.push('صفحة ' + (i + 1) + ': ' + note); return true; };
    if (/اليد العامله/.test(allN)) { if (p.emb && p.emb.length) continue; if (await asPhotoPage('جدول العمالة موجود في الملف كرابط لملف Excel خارجي أو كصورة، فتم استيراده كصفحة صورة. للحصول على جدول قابل للتعديل ارفع ملف Excel نفسه من زر استيراد الكميات والعمالة', true)) continue; rep.skipped.push('صفحة ' + (i + 1) + ': جدول العمالة رابط لملف Excel خارجي ولا توجد بياناته داخل الملف. ارفع ملف Excel نفسه (استيراد Excel) أو أدخله يدوياً'); continue; }
    const ph = await readPics(photoPics(p)); if (ph.length) { const lines = isP ? p.shapes.slice().sort((a, b) => (a.g ? a.g.y : 0) - (b.g ? b.g.y : 0)).flatMap(s => s.ps) : p.texts; extra.push({ title: lines[0] || '', text: lines.slice(1).join('\n'), photos: ph, scale: 100 }); rep.pages++; LG('صفحة ' + (i + 1) + ': صفحة إضافية (' + ((lines[0] || '').trim() || 'بدون عنوان').slice(0, 40) + ') + ' + ph.length + ' صورة'); }
    else if (await asPhotoPage('')) { } else if (await fallbackPage(p, i, '')) { } else if (all.length || p.pics.length || p.tables.length) rep.skipped.push('صفحة ' + (i + 1) + ': ' + (p.pics.length ? 'الصور داخل الصفحة صور ديكور أو بصيغة غير مدعومة (مثل EMF/WMF)، ولم يظهر نص قابل للقراءة' : 'لا صور ولا بيانات مفهومة') );
    } catch (e) { console.warn(e); { let okf = false; try { okf = await fallbackPage(p, i, 'بعد خطأ في القراءة'); } catch (e2) { } if (!okf) rep.skipped.push('صفحة ' + (i + 1) + ': تعذرت قراءتها (' + (e && e.message || e) + ')'); } }
  }
  if (wmPath) { const im = await impBlobImg(z, wmPath); if (im) { const w = wmS(); w.img = im; w.on = true; } }
  if (SHT.labor || SHT.staff || SHT.equip) { if (SHT.labor) mp.labor = SHT.labor; if (SHT.staff) mp.staff = SHT.staff; if (SHT.equip) mp.equip = SHT.equip; mp.grid = null; }
  // v55: imports ADD to the report; they never replace or merge into existing pages
  if (works.length) S.works = (S.works || []).concat(works); if (supplies.length) S.supplies = (S.supplies || []).concat(supplies); if (fbBlocks.length && !only) { /* keep original slide order: every imported slide becomes its own page block, sorted by slide number */ S.blocks = S.blocks || []; const seq = extra.map((pg, k) => Object.assign({ id: 'b' + Date.now().toString(36) + 'p' + k + Math.floor(Math.random() * 1e4).toString(36), type: 'photos', text: '', cols: [], rows: [], photos: [], scale: 100 }, pg)).concat(fbBlocks); seq.sort((m, k) => (m._i || 0) - (k._i || 0)); seq.forEach(b => { delete b._i; S.blocks.push(b); }); try { organizePages(seq, true); } catch (e) { } } else { try { organizePages(extra, true); } catch (e) { } if (extra.length) S.pages = (S.pages || []).concat(extra); if (fbBlocks.length) { S.blocks = S.blocks || []; fbBlocks.forEach(b => S.blocks.push(b)); } }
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
let CVSEL = null;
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
async function cvPhotos(bid, files) { const b = cvBlk(bid); b.objs = b.objs || []; for (const f of files) { const o = cvNew('photo', b.objs.length % 8); o.img = await readImg(f, 1400, false); b.objs.push(o); CVSEL = { b: bid, id: o.id }; } save(); renderAll(); }
async function cvSetPhoto(bid, id, f) { const o = cvObj(bid, id); if (!o || !f) return; o.img = await readImg(f, 1400, false); save(); renderAll(); }
function cvSel(bid, id) { CVSEL = { b: bid, id }; renderAll(); }
function cvSet(bid, id, key, v) { const o = cvObj(bid, id); if (!o) return; o[key] = v; save(); renderPreview(); }
function cvDel(bid, id) { const b = cvBlk(bid); if (!b) return; b.objs = b.objs.filter(o => o.id !== id); if (CVSEL && CVSEL.id === id) CVSEL = null; save(); renderAll(); }
function cvDup(bid, id) { const b = cvBlk(bid), o = cvObj(bid, id); if (!o) return; const c = JSON.parse(JSON.stringify(o)); c.id = cvId(); c.x += 0.03; c.y += 0.03; b.objs.splice(b.objs.indexOf(o) + 1, 0, c); CVSEL = { b: bid, id: c.id }; save(); renderAll(); }
function cvZ(bid, id, d) { const b = cvBlk(bid), a = b.objs, i = a.findIndex(o => o.id === id), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); renderAll(); }
function cvTbl(bid, id, op, r, c, v) { const o = cvObj(bid, id); if (!o) return; if (op === 'cell') o.rows[r][c] = v; else if (op === 'addr') o.rows.push(o.rows[0].map(() => '')); else if (op === 'delr') { if (o.rows.length > 1) o.rows.pop(); } else if (op === 'addc') o.rows.forEach(x => x.push('')); else if (op === 'delc') { if (o.rows[0].length > 1) o.rows.forEach(x => x.pop()); } save(); if (op === 'cell') renderPreview(); else renderAll(); }
function cvUI(b) {
  b.objs = b.objs || []; const sel = CVSEL && CVSEL.b === b.id ? b.objs.find(o => o.id === CVSEL.id) : null, bid = b.id;
  const KN = { text: 'نص', rect: 'مستطيل', oval: 'دائرة', photo: 'صورة', table: 'جدول' };
  const add = `<p class="hint">اضغط على أي عنصر في المعاينة لتحديده، ثم اسحبه لتحريكه أو اسحب المربع الأزرق في زاويته لتغيير حجمه. اضغط مرتين على النص لكتابته مباشرة في الصفحة.</p><div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvAdd('${bid}','text')">+ نص</button><button class="sm" onclick="cvAdd('${bid}','rect')">+ مستطيل</button><button class="sm" onclick="cvAdd('${bid}','oval')">+ دائرة</button><button class="sm" onclick="cvAdd('${bid}','table')">+ جدول</button><button class="sm" onclick="document.getElementById('cvf_${bid}').click()">+ صورة</button><input id="cvf_${bid}" type="file" accept="image/*" multiple style="display:none" onchange="cvPhotos('${bid}',this.files);this.value=''"></div>`;
  const list = b.objs.map(o => `<div class="row"><button class="sm" style="flex:1;text-align:right;${sel && sel.id === o.id ? 'background:#2a7de1;color:#fff' : ''}" onclick="cvSel('${bid}','${o.id}')">${KN[o.k]}${o.k === 'text' ? ': ' + esc((o.text || '').slice(0, 24)) : ''}</button></div>`).join('');
  let pr = '';
  if (sel) {
    const id = sel.id, num = (lb, key, mn, mx) => `<label style="display:inline-block;width:48%">${lb}<input type="number" min="${mn}" max="${mx}" value="${Math.round(sel[key] * 100)}" oninput="cvSet('${bid}','${id}','${key}',(+this.value||0)/100)"></label>`;
    pr = `<div class="card" style="border:2px solid #2a7de1"><b>العنصر المحدد: ${KN[sel.k]}</b><div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvZ('${bid}','${id}',1)">للأمام ↑</button><button class="sm" onclick="cvZ('${bid}','${id}',-1)">للخلف ↓</button><button class="sm" onclick="cvDup('${bid}','${id}')">تكرار</button><button class="sm red" onclick="if(confirm('حذف العنصر؟'))cvDel('${bid}','${id}')">حذف</button></div>`;
    if (sel.k === 'text') pr += `<textarea rows="3" oninput="cvSet('${bid}','${id}','text',this.value)">${esc(sel.text)}</textarea><div class="row"><label>الحجم</label><input type="number" min="8" max="200" value="${sel.size}" oninput="cvSet('${bid}','${id}','size',+this.value||32)"><label><input type="checkbox" ${sel.bold ? 'checked' : ''} onchange="cvSet('${bid}','${id}','bold',this.checked)"> غامق</label></div><div class="row"><label>اللون</label><input type="color" value="${sel.color || '#222222'}" oninput="cvSet('${bid}','${id}','color',this.value)"><label>الخلفية</label><input type="color" value="${sel.fill || '#ffffff'}" oninput="cvSet('${bid}','${id}','fill',this.value)"><button class="sm" onclick="cvSet('${bid}','${id}','fill','');renderEditor()">بدون</button></div><select onchange="cvSet('${bid}','${id}','align',this.value)">${[['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']].map(a => `<option value="${a[0]}" ${sel.align === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select>`;
    if (sel.k === 'rect' || sel.k === 'oval') pr += `<div class="row"><label>اللون</label><input type="color" value="${sel.fill || '#b8a58c'}" oninput="cvSet('${bid}','${id}','fill',this.value)"><label>الإطار</label><input type="color" value="${sel.line || '#000000'}" oninput="cvSet('${bid}','${id}','line',this.value)"><button class="sm" onclick="cvSet('${bid}','${id}','line','');renderEditor()">بدون</button></div>`;
    if (sel.k === 'photo') pr += `<div class="row"><button class="sm" onclick="document.getElementById('cvs_${id}').click()">تغيير الصورة</button><input id="cvs_${id}" type="file" accept="image/*" style="display:none" onchange="cvSetPhoto('${bid}','${id}',this.files[0])"><select onchange="cvSet('${bid}','${id}','fit',this.value)"><option value="cover" ${sel.fit !== 'contain' ? 'selected' : ''}>ملء الإطار (قص)</option><option value="contain" ${sel.fit === 'contain' ? 'selected' : ''}>كاملة بدون قص</option></select></div>`;
    if (sel.k === 'table') pr += `<div class="row" style="flex-wrap:wrap"><button class="sm" onclick="cvTbl('${bid}','${id}','addr')">+ صف</button><button class="sm" onclick="cvTbl('${bid}','${id}','delr')">- صف</button><button class="sm" onclick="cvTbl('${bid}','${id}','addc')">+ عمود</button><button class="sm" onclick="cvTbl('${bid}','${id}','delc')">- عمود</button><label>الخط</label><input type="number" min="8" max="80" value="${sel.size || 24}" oninput="cvSet('${bid}','${id}','size',+this.value||24)"></div>` + sel.rows.map((r, ri) => `<div class="row">${r.map((c, ci) => `<input value="${esc(c)}" oninput="cvTbl('${bid}','${id}','cell',${ri},${ci},this.value)">`).join('')}</div>`).join('');
    pr += `<p class="hint">الموضع والحجم (% من الصفحة)</p>${num('يمين/يسار', 'x', -50, 150)}${num('أعلى/أسفل', 'y', -50, 150)}${num('العرض', 'w', 2, 200)}${num('الارتفاع', 'h', 2, 200)}</div>`;
  }
  return add + list + pr;
}
function marginK() { const m = mgS(), pw = pgW(), ph = pgH(), px = 1 / (ipp() * 25.4); return Math.min(1, Math.min((pw - (m.l + m.r) * px) / pw, (ph - (m.t + m.b) * px) / ph)); }
function cvAttach(slideEl, sl) {
  const bid = sl.cv, A = CVA(), mk = marginK(); let drag = null;
  const els = id => [...slideEl.querySelectorAll('[data-oid="' + id + '"]')];
  const paint = () => { slideEl.querySelectorAll('.cvh').forEach(h => h.remove()); slideEl.querySelectorAll('[data-oid]').forEach(e => { e.style.outline = ''; e.style.touchAction = ''; }); if (!CVSEL || CVSEL.b !== bid) return; const o = cvObj(bid, CVSEL.id); if (!o) return; const L = els(o.id); if (!L.length) return; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; L.forEach(e => { e.style.outline = '4px dashed #2a7de1'; e.style.touchAction = 'none'; x1 = Math.min(x1, e.offsetLeft); y1 = Math.min(y1, e.offsetTop); x2 = Math.max(x2, e.offsetLeft + e.offsetWidth); y2 = Math.max(y2, e.offsetTop + e.offsetHeight); }); const h = document.createElement('div'); h.className = 'cvh'; h.dataset.handle = o.id; h.style.cssText = 'position:absolute;width:70px;height:70px;background:#2a7de1;border:5px solid #fff;border-radius:50%;z-index:99;touch-action:none;left:' + (x2 - 35) + 'px;top:' + (y2 - 35) + 'px'; slideEl.appendChild(h); };
  const sc = () => slideEl.getBoundingClientRect().width / pgW();
  slideEl.addEventListener('pointerdown', ev => {
    const hd = ev.target.closest('.cvh'), t = ev.target.closest('[data-oid]'); if (ev.target.isContentEditable) return;
    if (hd) { const o = cvObj(bid, CVSEL.id); drag = { m: 'r', x: ev.clientX, y: ev.clientY, o, w: o.w, h: o.h }; slideEl.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (t) { const id = t.dataset.oid; const was = CVSEL && CVSEL.b === bid && CVSEL.id === id; CVSEL = { b: bid, id }; paint(); if (!was) { renderEditor(); return; } const o = cvObj(bid, id); drag = { m: 'm', x: ev.clientX, y: ev.clientY, o, ox: o.x, oy: o.y, L: els(id), moved: false }; slideEl.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (CVSEL && CVSEL.b === bid) { CVSEL = null; paint(); renderEditor(); }
  });
  slideEl.addEventListener('pointermove', ev => {
    if (!drag) return; const k = sc() * mk, dx = (ev.clientX - drag.x) / k, dy = (ev.clientY - drag.y) / k; drag.moved = true;
    if (drag.m === 'm') { drag.o.x = drag.ox + dx / A.w; drag.o.y = drag.oy + dy / A.h; drag.L.forEach(e => { e.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }); const h = slideEl.querySelector('.cvh'); if (h) h.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }
    else { drag.o.w = Math.max(0.03, drag.w + dx / A.w); drag.o.h = Math.max(0.02, drag.h + dy / A.h); const h = slideEl.querySelector('.cvh'); if (h) h.style.transform = 'translate(' + dx * mk + 'px,' + dy * mk + 'px)'; }
  });
  const end = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { save(); renderAll(); } };
  slideEl.addEventListener('pointerup', end); slideEl.addEventListener('pointercancel', end);
  slideEl.addEventListener('dblclick', ev => { const t = ev.target.closest('[data-oid]'); if (!t) return; const o = cvObj(bid, t.dataset.oid); if (!o || o.k !== 'text') return; const e = [...slideEl.querySelectorAll('[data-oid="' + o.id + '"]')].find(x => x.classList.contains('t')); if (!e) return; e.contentEditable = 'true'; e.style.outline = '4px solid #2a7de1'; e.focus(); const done = () => { e.removeEventListener('blur', done); o.text = e.innerText.replace(/\n+$/, ''); save(); renderAll(); }; e.addEventListener('blur', done); });
  paint();
}
