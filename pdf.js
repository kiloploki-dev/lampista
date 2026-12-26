// Generador de PDF mínim (A4, Helvetica, WinAnsi). Sense llibreries.
(function (g) {
  'use strict';
  const W = 595, H = 842;
  // Amplades Helvetica (ASCII 32..126) en mil·lèsimes.
  const AW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const special = { '€': 128, '’': 146, '‘': 145, '“': 147, '”': 148, '–': 150, '—': 151, '…': 133, '•': 149, 'Œ': 140, 'œ': 156 };
  const byte = ch => { const c = ch.codePointAt(0); return special[ch] ?? (c >= 32 && c < 127 || c >= 160 && c < 256 ? c : 63); };
  const clean = s => String(s ?? '').normalize('NFC').replace(/\t/g, ' ');
  const width = (s, size) => [...clean(s)].reduce((w, ch) => {
    const base = ch.normalize('NFD')[0].codePointAt(0);
    return w + (AW[base - 32] ?? 556);
  }, 0) * size / 1000;
  function wrap(text, size, max) {
    const out = [];
    for (const para of clean(text).split(/\r?\n/)) {
      let line = '';
      for (let word of para.split(' ')) {
        const test = line ? line + ' ' + word : word;
        if (width(test, size) <= max) { line = test; continue; }
        if (line) out.push(line);
        while (width(word, size) > max) {
          let i = word.length - 1;
          while (i > 1 && width(word.slice(0, i), size) > max) i--;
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
  function create() {
    const pages = [[]], images = [];
    let cur = pages[0];
    const f = n => +n.toFixed(2);
    return {
      W, H, width, wrap,
      page() { cur = []; pages.push(cur); },
      text(x, y, s, o = {}) {
        const size = o.size || 10;
        if (o.right) x -= width(s, size) * (o.bold ? 1.05 : 1);
        cur.push(`${o.gray ?? 0} g BT /F${o.bold ? 2 : 1} ${size} Tf ${f(x)} ${f(H - y)} Td (${esc(s)}) Tj ET`);
      },
      line(x1, y1, x2, y2, gray = 0.75) { cur.push(`${gray} G 0.7 w ${f(x1)} ${f(H - y1)} m ${f(x2)} ${f(H - y2)} l S`); },
      rect(x, y, w, h, gray) { cur.push(`${gray} g ${f(x)} ${f(H - y - h)} ${f(w)} ${f(h)} re f`); },
      // jpeg: cadena binària; iw/ih en píxels.
      image(jpeg, iw, ih, x, y, w, h) {
        images.push({ jpeg, iw, ih });
        cur.push(`q ${f(w)} 0 0 ${f(h)} ${f(x)} ${f(H - y - h)} cm /I${images.length} Do Q`);
      },
      bytes() {
        const objs = [];
        const add = s => objs.push(s);
        add('<< /Type /Catalog /Pages 2 0 R >>');
        add('');
        add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        const xo = images.map((im, i) => {
          add(`<< /Type /XObject /Subtype /Image /Width ${im.iw} /Height ${im.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n${im.jpeg}\nendstream`);
          return `/I${i + 1} ${objs.length} 0 R`;
        }).join(' ');
        const kids = pages.map(p => {
          const content = p.join('\n');
          add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
          add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${objs.length} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xo} >> >> >>`);
          return objs.length + ' 0 R';
        });
        objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
        let out = '%PDF-1.4\n';
        const off = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
        const x = out.length;
        out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
          `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
        return Uint8Array.from(out, c => c.charCodeAt(0) & 255);
      }
    };
  }
  // Maqueta un pressupost, factura o albarà.
  function document_(d, t, L, Core) {
    const p = create(), M = 45, R = W - M, eur = Core.eur;
    let y = 55;
    const iss = d.issuer || {}, cli = d.client || {};
    p.rect(0, 0, W, 8, 0.2);
    if (iss.logo) {
      const k = Math.min(160 / iss.logo.w, 56 / iss.logo.h);
      p.image(atob(iss.logo.data.split(',')[1]), iss.logo.w, iss.logo.h, M, 28, iss.logo.w * k, iss.logo.h * k);
      y = 28 + iss.logo.h * k + 20;
    }
    p.wrap(iss.name || '', 16, 270).forEach(s => { p.text(M, y, s, { size: 16, bold: true }); y += 18; });
    for (const s of [iss.nif && 'NIF ' + iss.nif, ...p.wrap(iss.address || '', 9, 260), iss.phone, iss.email, iss.reg])
      if (s) { p.text(M, y, s, { size: 9, gray: 0.35 }); y += 12; }
    p.text(R, 55, L.title, { size: 18, bold: true, right: true });
    p.text(R, 74, d.number || L.draft, { size: 12, right: true });
    p.text(R, 90, L.date + ': ' + Core.fdate(d.date), { size: 9, right: true });
    if (d.opDate && d.opDate !== d.date) p.text(R, 102, L.opDate + ': ' + Core.fdate(d.opDate), { size: 9, right: true });
    if (d.kind === 'invoice' && d.status === 'paid') p.text(R, 134, L.stamp, { size: 20, bold: true, right: true });
    if (d.kind === 'invoice' && d.dueDate) p.text(R, 114, L.due + ': ' + Core.fdate(d.dueDate), { size: 9, right: true });
    if (d.validUntil) p.text(R, 114, L.valid + ': ' + Core.fdate(d.validUntil), { size: 9, right: true });
    if (d.rectifies) p.text(R, 114, L.rectifies + ' ' + d.rectifies, { size: 9, right: true });
    y = Math.max(y, 120) + 12;
    p.text(M, y, L.client, { size: 8, bold: true, gray: 0.45 }); y += 14;
    for (const s of [...p.wrap(cli.name || '', 11, 300), cli.nif && 'NIF ' + cli.nif, ...p.wrap(cli.address || '', 9, 300)])
      if (s) { p.text(M, y, s, { size: 10 }); y += 13; }
    y += 14;
    const head = () => {
      p.rect(M, y - 11, R - M, 17, 0.92);
      p.text(M + 4, y, L.desc, { size: 8, bold: true });
      p.text(355, y, L.qty, { size: 8, bold: true, right: true });
      p.text(430, y, L.price, { size: 8, bold: true, right: true });
      p.text(470, y, L.vat, { size: 8, bold: true, right: true });
      p.text(R - 4, y, L.amount, { size: 8, bold: true, right: true });
      y += 20;
    };
    const need = h => { if (y + h > H - 50) { p.page(); y = 55; return true; } return false; };
    head();
    for (const l of d.lines) {
      const rows = p.wrap(l.desc || '', 9, 260);
      if (need(14)) head();
      p.text(355, y, String(l.qty).replace('.', ','), { size: 9, right: true });
      p.text(430, y, eur(l.price), { size: 9, right: true });
      p.text(470, y, (d.isp ? 0 : l.vat) + '%', { size: 9, right: true });
      p.text(R - 4, y, eur(Core.lineBase(l)), { size: 9, right: true });
      if (Core.num(l.disc)) rows.push(L.disc + ' ' + l.disc + '%');
      for (const s of rows) { if (need(12)) head(); p.text(M + 4, y, s, { size: 9 }); y += 12; }
      p.line(M, y - 6, R, y - 6, 0.85); y += 7;
    }
    need(40 + t.vats.length * 28 + 30);
    y += 6;
    const row = (label, value, bold) => {
      p.text(430, y, label, { size: bold ? 12 : 9, bold, right: true });
      p.text(R - 4, y, value, { size: bold ? 12 : 9, bold, right: true }); y += bold ? 20 : 14;
    };
    for (const v of t.vats) { row(L.base + ' ' + v.rate + '%', eur(v.base)); row(L.vat + ' ' + v.rate + '%', eur(v.tax)); }
    if (t.irpf) row('IRPF -' + d.irpf + '%', eur(-t.irpf));
    y += 4; row(L.total, eur(t.total), true);
    const notes = [d.isp && L.isp, d.rectReason && L.reason + ': ' + d.rectReason,
      d.kind === 'invoice' && iss.iban && L.pay + ': ' + iss.iban, d.kind === 'invoice' && d.status !== 'paid' && iss.payLink && L.payLink + ': ' + iss.payLink, d.notes].filter(Boolean);
    y += 8;
    for (const n of notes) for (const s of p.wrap(n, 9, R - M)) { need(12); p.text(M, y, s, { size: 9, gray: 0.25 }); y += 12; }
    if (d.signature) {
      need(95); y += 10;
      p.text(M, y, L.accept + (d.signedAt ? ' (' + Core.fdate(d.signedAt) + ')' : ''), { size: 9, bold: true });
      p.image(atob(d.signature.data.split(',')[1]), d.signature.w, d.signature.h, M, y + 6, 180, 180 * d.signature.h / d.signature.w);
    } else if (d.kind === 'quote') { need(80); y += 14; p.text(M, y, L.accept + ':', { size: 9, bold: true }); p.line(M, y + 50, M + 200, y + 50); }
    return p.bytes();
  }
  const api = { create, document: document_ };
  if (typeof module !== 'undefined') module.exports = api; else g.Pdf = api;
})(globalThis);
