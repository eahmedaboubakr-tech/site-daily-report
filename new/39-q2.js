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
