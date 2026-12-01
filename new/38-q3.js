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
