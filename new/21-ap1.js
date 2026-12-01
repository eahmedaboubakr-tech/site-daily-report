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
function askConfirm(msg, okLbl) { return new Promise(res => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#0006;z-index:21000;display:flex;align-items:center;justify-content:center;direction:rtl'; const box = document.createElement('div'); box.style.cssText = 'background:#fff;border-radius:12px;padding:18px 22px;max-width:min(92vw,430px);font-size:15px;line-height:1.7;box-shadow:0 10px 40px #0005'; const tx = document.createElement('div'); tx.textContent = msg; box.appendChild(tx); const row = document.createElement('div'); row.style.cssText = 'margin-top:14px;display:flex;gap:8px'; const ok = document.createElement('button'); ok.textContent = okLbl || 'تأكيد'; ok.style.cssText = 'background:#b3261e;color:#fff;border:0;border-radius:6px;padding:7px 20px;font-size:14px;cursor:pointer'; const no = document.createElement('button'); no.textContent = 'إلغاء'; no.style.cssText = 'border:1px solid #bbb;border-radius:6px;padding:7px 20px;background:#fff;font-size:14px;cursor:pointer'; row.appendChild(ok); row.appendChild(no); box.appendChild(row); d.appendChild(box); document.body.appendChild(d); const done = v => { d.remove(); document.removeEventListener('keydown', onk, true); res(v); }; const onk = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } if (e.key === 'Enter') { e.stopPropagation(); done(true); } }; document.addEventListener('keydown', onk, true); ok.onclick = () => done(true); no.onclick = () => done(false); d.addEventListener('click', e => { if (e.target === d) done(false); }); ok.focus(); }); }
async function delBlock(i) { const b = S.blocks[i]; if (!b) return; if (!await askConfirm('حذف صفحة «' + (b.title || BTYPES[b.type] || '') + '»؟ (يمكنك التراجع بزر للخلف)', 'حذف')) return; toast('جاري الحذف...'); setTimeout(() => { const j = S.blocks.indexOf(b); if (j < 0) return; S.blocks.splice(j, 1); save(); renderAll(); toast('تم حذف الصفحة'); }, 60); }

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
  _ls: false,
  open() { return Promise.race([new Promise((res, rej) => { const r = indexedDB.open('reportsys', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }), new Promise((res, rej) => setTimeout(() => rej(new Error('storage timeout')), 6000))]); },
  async get(k) { if (!this._ls) { try { const db = await this.open(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); } catch (e) { this._ls = true; } } try { return JSON.parse(localStorage.getItem('dr_' + k)); } catch (e2) { return null; } },
  async set(k, v) { if (!this._ls) { try { const db = await this.open(); await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; } catch (e) { this._ls = true; } } try { localStorage.setItem('dr_' + k, JSON.stringify(v)); return true; } catch (e2) { return false; } }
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
let saveT; const save = () => { clearTimeout(HIST.t); HIST.t = setTimeout(hCapture, 500); setInd('● تعديلات غير محفوظة', false); clearTimeout(saveT); saveT = setTimeout(async () => { const ok = await DB.set('state', S); setInd(ok === false ? '⚠ تعذر الحفظ: مساحة التخزين ممتلئة' : '✓ حفظ تلقائي ' + nowHM(), ok !== false); }, 400); };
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
