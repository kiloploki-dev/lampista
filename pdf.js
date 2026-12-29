// Generador de PDF mínim (A4, Helvetica, WinAnsi). Sense llibreries.
(function (g) {
  'use strict';
  const W = 595, H = 842;
  // Amplades Helvetica (ASCII 32..126) en mil·lèsimes.
  const AW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const BW = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const special = { '€': 128, '’': 146, '‘': 145, '“': 147, '”': 148, '–': 150, '—': 151, '…': 133, '•': 149, 'Œ': 140, 'œ': 156 };
  const byte = ch => { const c = ch.codePointAt(0); return special[ch] ?? (c >= 32 && c < 127 || c >= 160 && c < 256 ? c : 63); };
  const clean = s => String(s ?? '').normalize('NFC').replace(/\t/g, ' ');
  const width = (s, size, bold) => [...clean(s)].reduce((w, ch) => {
    const base = ch.normalize('NFD')[0].codePointAt(0);
    return w + (ch === '·' ? 278 : (bold ? BW : AW)[base - 32] ?? 556);
  }, 0) * size / 1000;
  function wrap(text, size, max, bold) {
    const out = [];
    for (const para of clean(text).split(/\r?\n/)) {
      let line = '';
      for (let word of para.split(' ')) {
        const test = line ? line + ' ' + word : word;
        if (width(test, size, bold) <= max) { line = test; continue; }
        if (line) out.push(line);
        while (width(word, size, bold) > max) {
          let i = word.length - 1;
          while (i > 1 && width(word.slice(0, i), size, bold) > max) i--;
          out.push(word.slice(0, i)); word = word.slice(i);
        }
        line = word;
      }
      out.push(line);
    }
    return out;
  }
  const esc = s => [...clean(s)].map(ch => {
    const b = byte(ch);
    if (b === 40 || b === 41 || b === 92) return '\\' + String.fromCharCode(b);
    return b < 127 ? String.fromCharCode(b) : '\\' + b.toString(8).padStart(3, '0');
  }).join('');
  // Un color és un gris (0..1) o «#rrggbb».
  const rgb = c => typeof c === 'number' ? `${c} ${c} ${c}` : [1, 3, 5].map(i => +(parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
  const mix = (a, b, p) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, '0')).join('');
  function create(title = '') {
    const pages = [[]], images = [], shades = [];
    let cur = pages[0];
    const f = n => +n.toFixed(2);
    // Camí amb coordenades de dalt a baix: ['M', x, y, 'C', …, 'Z'], desplaçat i escalat.
    const trace = (ops, ox = 0, oy = 0, k = 1) => {
      const out = []; let args = [];
      for (let i = 0; i < ops.length; i++) {
        const op = ops[i]; args = [];
        while (typeof ops[i + 1] === 'number') { args.push(f(ox + ops[i + 1] * k), f(H - oy - ops[i + 2] * k)); i += 2; }
        out.push(args.join(' ') + ' ' + { M: 'm', L: 'l', C: 'c', Z: 'h' }[op]);
      }
      return out.join(' ');
    };
    const round = (x, y, w, h, r) => { const c = r * 0.448; return ['M', x + r, y, 'L', x + w - r, y, 'C', x + w - c, y, x + w, y + c, x + w, y + r, 'L', x + w, y + h - r, 'C', x + w, y + h - c, x + w - c, y + h, x + w - r, y + h, 'L', x + r, y + h, 'C', x + c, y + h, x, y + h - c, x, y + h - r, 'L', x, y + r, 'C', x, y + c, x + c, y, x + r, y, 'Z']; };
    return {
      W, H, width, wrap, pages, round,
      page() { cur = []; pages.push(cur); },
      on(i) { cur = pages[i]; },
      text(x, y, s, o = {}) {
        const size = o.size || 10;
        if (o.right) x -= width(s, size, o.bold);
        if (o.center) x -= width(s, size, o.bold) / 2;
        const at = o.turn ? (c => `${f(Math.cos(c))} ${f(Math.sin(c))} ${f(-Math.sin(c))} ${f(Math.cos(c))} ${f(x)} ${f(H - y)} Tm`)(o.turn * Math.PI / 180) : `${f(x)} ${f(H - y)} Td`;
        cur.push(`${rgb(o.color ?? 0)} rg BT /F${o.bold ? 2 : 1} ${size} Tf ${at} (${esc(s)}) Tj ET`);
      },
      line(x1, y1, x2, y2, color = 0.75, w = 0.7) { cur.push(`${rgb(color)} RG ${w} w ${f(x1)} ${f(H - y1)} m ${f(x2)} ${f(H - y2)} l S`); },
      fill(ops, color, ox, oy, k) { cur.push(`${rgb(color)} rg ${trace(ops, ox, oy, k)} f`); },
      stroke(ops, color, w, ox, oy, k) { cur.push(`${rgb(color)} RG ${w} w 1 J 1 j ${trace(ops, ox, oy, k)} S`); },
      // Degradat lineal retallat a un camí.
      shade(ops, c1, c2, x1, y1, x2, y2) {
        shades.push(`<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${f(x1)} ${f(H - y1)} ${f(x2)} ${f(H - y2)}] /Extend [true true] /Function << /FunctionType 2 /Domain [0 1] /N 1 /C0 [${rgb(c1)}] /C1 [${rgb(c2)}] >> >>`);
        cur.push(`q ${trace(ops)} W n /S${shades.length} sh Q`);
      },
      // jpeg: cadena binària; iw/ih en píxels.
      image(jpeg, iw, ih, x, y, w, h) {
        images.push({ jpeg, iw: iw | 0, ih: ih | 0 }); // poden venir d'una còpia importada
        cur.push(`q ${f(w)} 0 0 ${f(h)} ${f(x)} ${f(H - y - h)} cm /I${images.length} Do Q`);
      },
      bytes() {
        const objs = [];
        const add = s => objs.push(s);
        add('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>');
        add('');
        add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        add(`<< /Title (${esc(title)}) /Creator (AlberClima) >>`);
        const xo = images.map((im, i) => {
          add(`<< /Type /XObject /Subtype /Image /Width ${im.iw} /Height ${im.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n${im.jpeg}\nendstream`);
          return `/I${i + 1} ${objs.length} 0 R`;
        }).join(' ');
        const sh = shades.map((s, i) => { add(s); return `/S${i + 1} ${objs.length} 0 R`; }).join(' ');
        const kids = pages.map(p => {
          const content = p.join('\n');
          add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
          add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${objs.length} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xo} >> /Shading << ${sh} >> >> >>`);
          return objs.length + ' 0 R';
        });
        objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
        let out = '%PDF-1.4\n';
        const off = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
        const x = out.length;
        out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
          `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF`;
        return Uint8Array.from(out, c => c.charCodeAt(0) & 255);
      }
    };
  }
  // Emblema: gota, flama i floc, dins d'una caixa de 120 × 146.
  const DROP = ['M', 60, 6, 'C', 44, 32, 14, 58, 14, 92, 'C', 14, 117.4, 34.6, 138, 60, 138, 'C', 85.4, 138, 106, 117.4, 106, 92, 'C', 106, 58, 76, 32, 60, 6, 'Z'];
  const FLAME = ['M', 25, 4, 'C', 26.5, 13, 37.5, 17.5, 37.5, 29.5, 'C', 37.5, 36.96, 31.46, 43, 24, 43, 'C', 16.54, 43, 10.5, 36.96, 10.5, 29.5, 'C', 10.5, 23, 13.7, 19.5, 17, 16.5, 'C', 17.2, 20.5, 18.8, 22.5, 21, 23.5, 'C', 19.5, 16, 21, 9, 25, 4, 'Z'];
  function emblem(p, x, y, h, back) {
    const k = h / 146;
    p.fill(DROP, '#ffffff', x, y, k); p.fill(FLAME, '#f0701c', x + 22 * k, y + 52 * k, k * 1.6); p.fill(FLAME, '#ffd36b', x + 41.5 * k, y + 88 * k, k * 0.78);
    const cx = x + 98 * k, cy = y + 32 * k, r = 23 * k, c = r * 0.552;
    p.fill(['M', cx - r, cy, 'C', cx - r, cy - c, cx - c, cy - r, cx, cy - r, 'C', cx + c, cy - r, cx + r, cy - c, cx + r, cy, 'C', cx + r, cy + c, cx + c, cy + r, cx, cy + r, 'C', cx - c, cy + r, cx - r, cy + c, cx - r, cy, 'Z'], back);
    for (const a of [0, 60, 120]) { const dx = Math.sin(a * Math.PI / 180) * 16 * k, dy = Math.cos(a * Math.PI / 180) * 16 * k; p.stroke(['M', cx - dx, cy - dy, 'L', cx + dx, cy + dy], '#dff6ff', 5 * k); }
  }
  // Maqueta un pressupost, factura o albarà.
  function document_(d, t, L, Core) {
    const { a, b } = { a: '#073247', b: '#0c6a80', ...d.theme };
    const M = 42, R = W - M, eur = Core.eur, ink = '#1b2430', soft = '#5a6675', tint = mix(b, '#ffffff', 0.08), rule = mix(b, '#ffffff', 0.25);
    const iss = d.issuer || {}, cli = d.client || {}, number = d.number || L.draft || '';
    const p = create([L.heading || L.title, number, iss.name].filter(Boolean).join(' · '));
    const draftMark = () => { if (!d.number && L.draft) p.text(150, 600, L.draft, { size: 74, bold: true, color: 0.945, turn: 38 }); };
    draftMark();
    // Capçalera de color amb la vora d'aigua.
    p.shade(['M', 0, 0, 'L', W, 0, 'L', W, 118, 'C', 470, 158, 380, 108, 250, 128, 'C', 150, 143, 70, 146, 0, 126, 'Z'], mix(b, '#ffffff', 0.55), mix(b, '#ffffff', 0.55), 0, 0, W, 0);
    p.shade(['M', 0, 0, 'L', W, 0, 'L', W, 108, 'C', 480, 146, 380, 100, 250, 118, 'C', 150, 132, 70, 134, 0, 112, 'Z'], a, b, 0, 0, W, 60);
    let x = M;
    if (iss.logo) {
      const k = Math.min(128 / iss.logo.w, 50 / iss.logo.h), w = iss.logo.w * k, h = iss.logo.h * k;
      p.fill(p.round(M, 26, w + 14, h + 14, 9), '#ffffff');
      p.image(atob(iss.logo.data.split(',')[1]), iss.logo.w, iss.logo.h, M + 7, 33, w, h);
      x += w + 30;
    } else { emblem(p, M, 25, 66, a); x += 70; }
    const room = 372 - x, big = width(iss.name || '', 19, true) <= room * 1.7 ? 19 : 14;
    let y = 45;
    p.wrap(iss.name || '', big, room, true).slice(0, 3).forEach(s => { p.text(x, y, s, { size: big, bold: true, color: 1 }); y += big + 2; });
    y -= 3;
    for (const s of p.wrap([iss.phone, iss.email].filter(Boolean).join('  ·  '), 9, room).slice(0, 2)) { p.text(x, y, s, { size: 9, color: 0.93 }); y += 12; }
    const heads = p.wrap(L.title || '', 18, 165, true);
    heads.forEach((s, i) => p.text(R, 46 + i * 20, s, { size: 18, bold: true, color: 1, right: true }));
    p.text(R, 46 + heads.length * 20 - 2, number, { size: 12, color: 0.95, right: true });
    // Emissor, client i dades del document.
    const top = 172, col = 176, box = 366;
    const party = (px, label, who, extra) => {
      let q = top; p.text(px, q, label || '', { size: 8.5, bold: true, color: b }); q += 15;
      for (const s of p.wrap(who.name || '', 11, col - 36, true)) { p.text(px, q, s, { size: 11, bold: true, color: ink }); q += 14; }
      for (const s of [who.nif && 'NIF ' + who.nif, ...p.wrap(who.address || '', 9, col - 36), ...extra]) if (s) { p.text(px, q, s, { size: 9, color: soft }); q += 12.5; }
      return q;
    };
    y = Math.max(party(M, L.client, cli, []), party(M + col - 8, L.from, iss, iss.reg ? p.wrap(iss.reg, 9, col - 36) : []));
    const facts = [[L.date, Core.fdate(d.date)], d.opDate && d.opDate !== d.date && [L.opDate, Core.fdate(d.opDate)], d.kind === 'invoice' && d.dueDate && [L.due, Core.fdate(d.dueDate)], d.validUntil && [L.valid, Core.fdate(d.validUntil)]].filter(Boolean);
    const boxH = 58 + facts.length * 15;
    p.fill(p.round(box, top - 16, R - box, boxH, 10), tint);
    p.text(box + 14, top + 2, L.total || '', { size: 8.5, bold: true, color: b });
    const sum = eur(t.total); let sz = 21; while (width(sum, sz, true) > R - box - 28) sz--;
    p.text(box + 14, top + 24, sum, { size: sz, bold: true, color: a });
    facts.forEach(([l, v], i) => { p.text(box + 14, top + 44 + i * 15, l || '', { size: 9, color: soft }); p.text(R - 14, top + 44 + i * 15, v, { size: 9, bold: true, color: ink, right: true }); });
    y = Math.max(y, top - 16 + boxH + 8);
    if (d.rectifies) { for (const s of p.wrap(L.rectifies + ' ' + d.rectifies, 9, R - M)) { p.text(M, y + 4, s, { size: 9, bold: true, color: ink }); y += 13; } }
    y += 22;
    // Taula de línies. Si no hi cap, segueix a la pàgina següent amb la capçalera repetida.
    const cols = [368, 440, 478, R - 10], bottom = H - 62;
    const head = () => {
      p.fill(p.round(M, y - 15, R - M, 24, 7), a);
      p.text(M + 10, y, L.desc, { size: 8.5, bold: true, color: 1 });
      [L.qty, L.price, L.vat, L.amount].forEach((s, i) => p.text(cols[i], y, s, { size: 8.5, bold: true, color: 1, right: true }));
      y += 27;
    };
    const next = () => { p.page(); draftMark(); p.fill(['M', 0, 0, 'L', W, 0, 'L', W, 9, 'L', 0, 9, 'Z'], a); p.text(M, 36, iss.name || '', { size: 9, bold: true, color: a }); p.text(R, 36, [L.heading || L.title, number].filter(Boolean).join(' '), { size: 9, color: soft, right: true }); y = 70; };
    const need = h => { if (y + h > bottom) { next(); return true; } return false; };
    head();
    for (const l of d.lines) {
      const rows = p.wrap(l.desc || '', 9.5, 268);
      if (Core.num(l.disc)) rows.push({ note: L.disc + ' ' + String(l.disc).replace('.', ',') + '%' });
      if (need(Math.min(rows.length, 4) * 13 + 6)) head();
      p.text(cols[0], y, String(l.qty).replace('.', ','), { size: 9.5, color: ink, right: true });
      p.text(cols[1], y, eur(l.price), { size: 9.5, color: ink, right: true });
      p.text(cols[2], y, (d.isp ? 0 : l.vat) + '%', { size: 9.5, color: soft, right: true });
      p.text(cols[3], y, eur(Core.lineBase(l)), { size: 9.5, bold: true, color: ink, right: true });
      for (const s of rows) { if (need(10)) head(); p.text(M + 10, y, s.note || s, { size: s.note ? 8.5 : 9.5, color: s.note ? b : ink }); y += 13; }
      p.line(M, y - 3, R, y - 3, rule, 0.6); y += 13;
    }
    // Totals a la dreta; cobrament i condicions a l'esquerra.
    const sums = [...t.vats.flatMap(v => [[L.base + ' ' + v.rate + '%', v.base], [L.vat + ' ' + v.rate + '%', v.tax]]), ...(t.irpf ? [['IRPF -' + String(d.irpf).replace('.', ',') + '%', -t.irpf]] : [])];
    need(sums.length * 16 + 62);
    const from = y + 4, page = p.pages.length - 1; let q = from;
    for (const [l, v] of sums) { p.text(box + 2, q + 8, l, { size: 9.5, color: soft }); p.text(R - 12, q + 8, eur(v), { size: 9.5, color: ink, right: true }); q += 16; }
    p.shade(p.round(box - 12, q + 4, R - box + 12, 36, 10), a, b, box, q, R, q);
    p.text(box + 2, q + 27, L.total, { size: 11, bold: true, color: 1 });
    let ts = 16; while (width(sum, ts, true) > 125) ts--;
    p.text(R - 12, q + 28, sum, { size: ts, bold: true, color: 1, right: true }); q += 54;
    if (d.kind === 'invoice' && d.status === 'paid' && L.stamp) {
      const w = width(L.stamp, 17, true) + 26;
      p.stroke(p.round(R - w - 8, q, w, 30, 8), '#1c8a55', 2.2); p.text(R - w + 5, q + 21, L.stamp, { size: 17, bold: true, color: '#1c8a55' }); q += 40;
    }
    const pay = [d.kind === 'invoice' && iss.iban && L.pay + ': ' + iss.iban, d.kind === 'invoice' && d.status !== 'paid' && iss.payLink && L.payLink + ': ' + iss.payLink].filter(Boolean);
    const notes = [pay.length && [L.payTitle, pay.join('\n')], d.isp && ['', L.isp], d.rectReason && [L.reason, d.rectReason], d.notes && [L.terms, d.notes]].filter(Boolean);
    y = from + 8; let narrow = true;
    for (const [title, body] of notes) {
      if (title) { if (y + 26 > bottom) { next(); narrow = false; } p.text(M, y, title, { size: 9, bold: true, color: b }); y += 14; }
      const wide = () => narrow && y < q ? box - M - 34 : R - M;
      let left = clean(body).split(/\r?\n/);
      while (left.length) {
        left[0] = left[0].trimStart();
        const [first, ...rest] = p.wrap(left[0], 9, wide());
        if (y + 12 > bottom) { next(); narrow = false; continue; }
        p.text(M, y, first, { size: 9, color: soft }); y += 12.5;
        left = rest.length ? [left[0].slice(first.length).trimStart(), ...left.slice(1)] : left.slice(1);
      }
      y += 9;
    }
    y = p.pages.length - 1 === page ? Math.max(y, q) : y;
    if (d.kind === 'quote' || d.signature) {
      need(118); y += 12;
      p.fill(p.round(M, y, R - M, 96, 10), tint);
      p.text(M + 14, y + 20, L.accept || '', { size: 10, bold: true, color: a });
      if (d.signature) {
        const k = Math.min(170 / d.signature.w, 66 / d.signature.h), w = d.signature.w * k, h = d.signature.h * k;
        p.fill(p.round(R - w - 22, y + 10, w + 12, h + 10, 7), '#ffffff'); p.image(atob(d.signature.data.split(',')[1]), d.signature.w, d.signature.h, R - w - 16, y + 15, w, h);
        p.text(M + 14, y + 38, [cli.name, d.signedAt && Core.fdate(d.signedAt)].filter(Boolean).join(' · '), { size: 9, color: soft });
      } else [[M + 14, 170, L.signName], [M + 208, 100, L.date], [M + 332, 164, L.signHere]].forEach(([sx, w, label]) => { p.line(sx, y + 70, sx + w, y + 70, soft, 0.7); p.text(sx, y + 83, label || '', { size: 8, color: soft }); });
    }
    // Peu a totes les pàgines.
    const foot = [iss.name, iss.nif && 'NIF ' + iss.nif, iss.phone, iss.email].filter(Boolean).join('  ·  ');
    p.pages.forEach((_, i) => { p.on(i); p.line(M, H - 40, R, H - 40, rule, 0.6); p.text(M, H - 26, p.wrap(foot, 8, 430)[0], { size: 8, color: soft }); p.text(R, H - 26, `${i + 1} / ${p.pages.length}`, { size: 8, color: soft, right: true }); });
    return p.bytes();
  }
  const api = { create, document: document_ };
  if (typeof module !== 'undefined') module.exports = api; else g.Pdf = api;
})(globalThis);
