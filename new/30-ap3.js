const tmplPack = () => { const st = JSON.parse(JSON.stringify(S.settings)); delete st.date; delete st.hero; delete st.heroScale; const bl = (S.blocks || []).map(b => Object.assign({}, JSON.parse(JSON.stringify(b)), b.type === 'table' ? { rows: [b.cols.map(() => '')] } : b.type === 'photos' ? { photos: [], text: '' } : b.type === 'canvas' ? { objs: [] } : {})); return { v: 1, kind: 'daily-report-settings', settings: st, blocks: bl, contractors: CONTR.slice(), lists: JSON.parse(JSON.stringify(LISTS)) }; };
function tmplApplyTo(t, withBlocks) { const keep = { date: S.settings.date, hero: S.settings.hero, heroScale: S.settings.heroScale }; S.settings = Object.assign(JSON.parse(JSON.stringify(t.settings)), keep); if (withBlocks) S.blocks = JSON.parse(JSON.stringify(t.blocks || [])); normalize(); }
async function tmplSave() { await DB.set('tmpl', tmplPack()); toast('تم حفظ الإعدادات كافتراضية: أي تقرير جديد سيبدأ بها'); renderEditor(); }
async function tmplUse() { const t = await DB.get('tmpl'); if (!t) return toast('لا توجد إعدادات افتراضية محفوظة'); if (!await askConfirm('تطبيق الإعدادات الافتراضية المحفوظة على هذا التقرير؟ (لن تتغير بياناتك، فقط الإعدادات والمظهر والترتيب)', 'تطبيق')) return; tmplApplyTo(t, false); save(); renderAll(); toast('تم تطبيق الإعدادات'); }
async function tmplReset() { if (!await askConfirm('إرجاع الإعدادات لوضع المصنع (الشعارات، الهوامش، الألوان، الترتيب، التذييل، الفهرس...)؟ بياناتك لن تُحذف، وتُمسح الإعدادات الافتراضية المحفوظة.', 'إرجاع')) return; await DB.set('tmpl', null); const k = { date: S.settings.date, hero: S.settings.hero, heroScale: S.settings.heroScale, project: S.settings.project }; S.settings = Object.assign(blank().settings, k); save(); renderAll(); toast('تم الإرجاع لإعدادات المصنع'); }
function tmplExport() { saveBlob(new Blob([JSON.stringify(tmplPack())], { type: 'application/json' }), 'daily-report-settings.json'); }
async function tmplImport(f) { if (!f) return; try { const t = JSON.parse(await f.text()); if (!t || t.kind !== 'daily-report-settings' || !t.settings) return toast('هذا ليس ملف إعدادات صالح'); await DB.set('tmpl', t); if (Array.isArray(t.contractors) && t.contractors.length) { CONTR = Array.from(new Set(CONTR.concat(t.contractors))); saveContr(); } if (t.lists) { ['roles', 'buildings'].forEach(k => { LISTS[k] = Array.from(new Set((LISTS[k] || []).concat((t.lists[k]) || []))); }); saveLists(); } tmplApplyTo(t, !(S.blocks || []).length); save(); renderAll(); toast('تم استيراد الإعدادات وتطبيقها وحفظها كافتراضية'); } catch (e) { toast('تعذر قراءة الملف'); } }
window.RB_VER = 'N9';
function organizePages(only, silent) {
  if (!only) { try { relayoutAll(); } catch (e) { } }
  const items = only || (S.pages || []).concat((S.blocks || []).filter(b => b.type === 'photos')); let n = 0;
  items.forEach(it => { const ph = (it.photos || []).filter(Boolean); if (!ph.length || it.paras) return; const land = ph.filter(c => { try { const d = dimsOf(c); return d.w >= d.h; } catch (e) { return true; } }).length; const pl = plOf(it); pl.frame = land * 2 >= ph.length ? 'l' : 'p'; pl.fit = 'cover'; pl.per = 0; it.scale = Math.max(it.scale || 100, 100); n++; });
  if (!silent) { save(); renderAll(); toast('تم تنظيم ' + n + ' صفحة: صور بأحجام متساوية وشبكة موحدة'); }
  return n;
}
async function resetReport() { if (!await askConfirm('مسح التقرير الحالي والبدء بتقرير فارغ؟ سيتم حفظ نسخة من الحالي في التقارير المحفوظة أولاً.', 'مسح التقرير')) return; Promise.resolve(saveReport()).catch(() => { }).then(() => { const keep = S.settings; S = blank(); try { S.settings = Object.assign(S.settings, { logos: keep.logos, wm: keep.wm }); } catch (e) { } save(); renderAll(); toast('تم مسح التقرير (النسخة السابقة في التقارير المحفوظة)'); }); }
async function newDay() { if (!await askConfirm('بدء تقرير يوم جديد؟ سيتم حفظ تقرير اليوم الحالي في التقارير المحفوظة، والاحتفاظ بكل الإعدادات (الشعارات، الألوان، العلامة المائية، الورقة والهوامش) واسم المشروع والوظائف (بدون أعداد).', 'بدء يوم جديد')) return; const o = S.settings, rows = S.manpower.rows; saveReport().then(() => { const oldB = S.blocks || []; S = blank(); S.blocks = oldB.map(b => Object.assign({}, b, b.type === 'table' ? { rows: [b.cols.map(() => '')] } : b.type === 'photos' ? { photos: [], text: '' } : {})); const keep = JSON.parse(JSON.stringify(o)); keep.date = S.settings.date; keep.hero = ''; keep.heroScale = 100; S.settings = keep; S.manpower.rows = rows.map(r => ({ role: r.role, company: r.company, count: '' })); save(); renderAll(); }); }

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
async function delL(kind, i) { const it = LISTS[kind][i]; if (it == null) return; if (!await askConfirm('حذف العنصر من القائمة؟ (لن يتغير التقرير الحالي)', 'حذف')) return; const j = LISTS[kind].indexOf(it); if (j < 0) return; LISTS[kind].splice(j, 1); saveLists(); renderAll(); toast('تم الحذف'); }
const listSec = (kind, hint, ph) => `<div class="hint">${hint}</div>` + LISTS[kind].map((c, i) => `<div class="row"><input type="text" value="${esc(c)}" oninput="editL('${kind}',${i},this.value)" onchange="renderAll()"><button class="sm red" onclick="delL('${kind}',${i})">×</button></div>`).join('') + `<div class="row"><input type="text" id="newL_${kind}" placeholder="${ph}" onkeydown="if(event.key==='Enter')addL('${kind}')"><button onclick="addL('${kind}')">+ إضافة</button></div>`;
const saveContr = () => DB.set('contractors', CONTR);
const inpC = (path, val, ph) => `<div class="row"><input type="text" value="${esc(val)}" placeholder="${esc(ph || '')}" oninput="upd('${path}',this.value)"><select style="max-width:130px" onchange="pickC('${path}',this)"><option value="">اختر ▾</option>${CONTR.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join('')}</select></div>`;
function pickC(path, el) { if (el.value === '') return; upd(path, CONTR[+el.value]); renderAll(); }
function addC() { const el = document.getElementById('newC'), v = (el.value || '').trim(); if (!v) return; if (!CONTR.includes(v)) CONTR.push(v); saveContr(); renderAll(); }
function editC(i, v) { CONTR[i] = v; saveContr(); }
async function delC(i) { const it = CONTR[i]; if (it == null) return; if (!await askConfirm('حذف المقاول من القائمة؟ (لن يتغير التقرير الحالي)', 'حذف')) return; const j = CONTR.indexOf(it); if (j < 0) return; CONTR.splice(j, 1); saveContr(); renderAll(); toast('تم الحذف'); }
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
   <div class="card"><b>الهوامش (مم)</b><div class="row"><label style="flex:1">هامش موحد لكل الجهات (مم)<input type="number" min="0" max="80" value="${mg.t}" oninput="['t','b','l','r'].forEach(k=>mgS()[k]=Math.max(0,Math.min(80,+this.value||0)));save();renderPreview();renderEditor()"></label></div><div>${mgIn('t', 'أعلى')}${mgIn('b', 'أسفل')}${mgIn('l', 'يسار')}${mgIn('r', 'يمين')}</div><p class="hint">الهوامش تُطبق على المعاينة وPDF وPowerPoint وWord. الإعدادات كلها (الورقة، الاتجاه، الهوامش، الشعارات، الألوان، العلامة المائية) تُحفظ تلقائياً وتبقى لكل تقرير جديد.</p></div>${lgBox}${window.tableStyleCard ? tableStyleCard() : ''}${ttBox}${lbBox}${ftBox}${tocBox}${endBox}${tmBox}`;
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
  const sS = `<div class="row"><button onclick="saveReport()">حفظ تقرير اليوم</button></div><div id="storInfo" class="hint"></div><div id="savedList" class="hint">...</div>`;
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
async function saveReport() { const a = await listSaved(); a[S.settings.date] = JSON.parse(JSON.stringify(S)); let ok = await DB.set('saved', a); const pruned = []; while (!ok) { const old = Object.keys(a).filter(x => x !== S.settings.date).sort()[0]; if (!old) break; delete a[old]; pruned.push(old); ok = await DB.set('saved', a); } await DB.set('state', S); if (ok) toast('تم حفظ تقرير ' + fmtDate(S.settings.date) + (pruned.length ? ' (المساحة كانت ممتلئة فحُذف أقدم ' + pruned.length + ' تقرير محفوظ)' : '')); else say('تعذر حفظ نسخة في التقارير المحفوظة: مساحة تخزين المتصفح ممتلئة. احذف تقارير قديمة أو اعمل نسخة احتياطية على جهازك.', 'err'); refreshSaved(); return ok; }
async function refreshSaved() {
  const el = document.getElementById('savedList'); if (!el) return;
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { const si = document.getElementById('storInfo'); if (si && e && e.usage != null) { const u = Math.round(e.usage / 1048576), q = Math.round((e.quota || 0) / 1048576), full = e.quota && e.usage / e.quota > 0.8; si.textContent = 'مساحة التخزين على جهازك: ' + u + ' ميجا مستخدمة من ' + q + ' ميجا' + (full ? ' — المساحة شبه ممتلئة! احذف التقارير القديمة.' : ''); si.style.color = full ? '#b3261e' : ''; } });
  const a = await listSaved(); const ks = Object.keys(a).sort().reverse();
  el.innerHTML = ks.length ? ks.map(k => `<div class="card"><div class="row"><b>${esc(fmtDate(k))}</b><span>${esc(a[k].settings.project || '')}</span><button class="sm" onclick="openSaved('${k}')">فتح</button><button class="sm red" onclick="delSaved('${k}')">حذف</button></div></div>`).join('') : 'لا توجد تقارير محفوظة بعد. التقارير تتحفظ على جهازك فقط.';
}
async function openSaved(k) { const a = await listSaved(); if (!a[k]) return; await saveReport(); S = a[k]; normalize(); save(); renderAll(); toast('تم فتح تقرير ' + fmtDate(k)); }
async function delSaved(k) { if (!await askConfirm('حذف التقرير المحفوظ ' + fmtDate(k) + '؟ لا يمكن التراجع عن هذا.', 'حذف')) return; const a = await listSaved(); delete a[k]; let ok = await DB.set('saved', a); while (!ok) { const old = Object.keys(a).sort()[0]; if (old == null) break; delete a[old]; ok = await DB.set('saved', a); } refreshSaved(); if (ok) toast('تم حذف التقرير المحفوظ ' + fmtDate(k)); else say('تعذر إتمام الحذف: مساحة تخزين المتصفح ممتلئة جداً. اعمل نسخة احتياطية من زر "نسخة احتياطية" ثم امسح بيانات الموقع من إعدادات المتصفح.', 'err'); }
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
