// Lògica pura (sense DOM): imports en cèntims enters.
(function (g) {
  'use strict';
  const num = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    let s = String(v ?? '').trim().replace(/[\s€]/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '');
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN;
  };
  const round = x => Math.sign(x) * Math.round(Math.abs(x) + 1e-7);
  const cents = v => { const n = num(v); return Number.isNaN(n) ? 0 : round(n * 100); };
  const eur = c => {
    const a = Math.abs(c || 0), i = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (c < 0 ? '-' : '') + i + ',' + String(a % 100).padStart(2, '0') + ' €';
  };
  const lineBase = l => {
    const q = num(l.qty), d = num(l.disc) || 0;
    return Number.isNaN(q) ? 0 : round(q * (l.price || 0) * (1 - Math.min(Math.max(d, 0), 100) / 100));
  };
  // L'IVA es calcula sobre la base sumada de cada tipus. ISP = inversió del subjecte passiu.
  function totals(doc) {
    const by = {};
    for (const l of doc.lines || []) {
      const r = doc.isp ? 0 : (num(l.vat) || 0);
      by[r] = (by[r] || 0) + lineBase(l);
    }
    const vats = Object.keys(by).map(Number).sort((a, b) => b - a)
      .map(rate => ({ rate, base: by[rate], tax: round(by[rate] * rate / 100) }));
    const base = vats.reduce((s, v) => s + v.base, 0);
    const vat = vats.reduce((s, v) => s + v.tax, 0);
    const irpf = round(base * (num(doc.irpf) || 0) / 100);
    return { vats, base, vat, irpf, total: base + vat - irpf };
  }
  const pad = n => String(n).padStart(2, '0');
  const today = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return today(new Date(y, m - 1, d + n)); };
  const addMonths = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    const last = new Date(y, m - 1 + n + 1, 0).getDate();
    return today(new Date(y, m - 1 + n, Math.min(d, last)));
  };
  const fdate = iso => iso ? iso.split('-').reverse().join('/') : '';
  // Numeració correlativa per sèrie i any.
  function nextNumber(docs, prefix, year) {
    const head = prefix + year + '-';
    const max = docs.reduce((m, d) => d.number && d.number.startsWith(head)
      ? Math.max(m, parseInt(d.number.slice(head.length), 10) || 0) : m, 0);
    return head + String(max + 1).padStart(4, '0');
  }
  // Retorna un codi d'error o null. Modifica el document només si tot és correcte.
  function issue(doc, db, date) {
    const s = db.settings;
    if (doc.number) return 'already';
    if (!doc.lines.length || doc.lines.some(l => !String(l.desc || '').trim() || Number.isNaN(num(l.qty)))) return 'lines';
    const client = db.clients.find(c => c.id === doc.clientId);
    if (!client) return 'client';
    const invoice = doc.kind !== 'quote';
    if (invoice) {
      if (!s.name || !s.nif || !s.address) return 'company';
      if (!client.nif || !client.address) return 'clientdata';
    }
    const prefix = doc.kind === 'quote' ? (s.quotePrefix || 'P') : doc.kind === 'rect' ? (s.rectPrefix || 'R') : (s.invPrefix || 'F');
    const year = date.slice(0, 4);
    if (invoice && db.docs.some(d => d.number && d.number.startsWith(prefix + year + '-') && d.date > date)) return 'date';
    doc.number = nextNumber(db.docs, prefix, year);
    doc.date = date;
    doc.issuer = { name: s.name, nif: s.nif, address: s.address, phone: s.phone, email: s.email, iban: s.iban, reg: s.reg };
    doc.client = { name: client.name, nif: client.nif, address: client.address };
    doc.status = doc.kind === 'quote' ? 'sent' : doc.kind === 'rect' ? 'issued' : 'due';
    return null;
  }
  function quarter(db, year, q) {
    const inQ = iso => iso && +iso.slice(0, 4) === year && Math.ceil(+iso.slice(5, 7) / 3) === q;
    let base = 0, vat = 0, irpf = 0, exBase = 0, exVat = 0;
    for (const d of db.docs) if (d.kind !== 'quote' && d.number && inQ(d.date)) {
      const t = totals(d); base += t.base; vat += t.vat; irpf += t.irpf;
    }
    for (const e of db.expenses) if (inQ(e.date)) {
      const r = num(e.vat) || 0, b = round((e.total || 0) / (1 + r / 100));
      exBase += b; exVat += (e.total || 0) - b;
    }
    return { base, vat, irpf, exBase, exVat, vatDue: vat - exVat, profit: base - exBase };
  }
  const csvCell = v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(num(s))) s = "'" + s; // evita fórmules a Excel
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');
  const empty = () => ({
    v: 1, rev: 0, clients: [], jobs: [], docs: [], items: [], expenses: [], reminders: [],
    settings: { lang: 'ca', name: '', nif: '', address: '', phone: '', email: '', iban: '', reg: '',
      invPrefix: 'F', quotePrefix: 'P', rectPrefix: 'R', vat: 21, rate: 3500, validity: 30,
      terms: '', lastBackup: '' }
  });
  // Valida una còpia de seguretat abans de substituir res.
  function parseBackup(text) {
    const o = JSON.parse(text);
    if (!o || o.app !== 'lampista' || !o.db || o.db.v !== 1) throw new Error('format');
    const db = empty();
    for (const k of ['clients', 'jobs', 'docs', 'items', 'expenses', 'reminders']) {
      if (!Array.isArray(o.db[k]) || o.db[k].some(x => !x || typeof x.id !== 'string')) throw new Error('format');
      db[k] = o.db[k];
    }
    if (db.docs.some(d => !Array.isArray(d.lines)) || db.jobs.some(j => !Array.isArray(j.photos))) throw new Error('format');
    Object.assign(db.settings, o.db.settings);
    const photos = Object.entries(o.photos || {}).filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/'));
    return { db, photos };
  }
  const api = { num, cents, eur, lineBase, totals, today, addDays, addMonths, fdate, nextNumber, issue, quarter, csv, empty, parseBackup };
  if (typeof module !== 'undefined') module.exports = api; else g.Core = api;
})(globalThis);
