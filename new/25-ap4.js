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
