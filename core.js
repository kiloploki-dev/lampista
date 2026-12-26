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
  // En un preu, «1.500» són mil cinc-cents: ningú no escriu tres decimals en euros.
  const cents = v => { const n = num(typeof v === 'string' && /^\s*-?[1-9]\d{0,2}\.\d{3}\s*€?\s*$/.test(v) ? v.replace('.', '') : v); return Number.isNaN(n) ? 0 : round(n * 100); };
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
  // day: dia original del mes, perquè 31/1 → 28/2 → 31/3 no es quedi al 28.
  const addMonths = (iso, n, day) => {
    const [y, m, dd] = iso.split('-').map(Number), d = day || dd;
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
  const isSale = d => d.kind === 'invoice' || d.kind === 'rect';
  // Completa les dades desades per versions anteriors amb els camps nous.
  const upgrade = db => db && Object.assign(db, { ...empty(), ...db, settings: { ...empty().settings, ...db.settings } });
  function issue(doc, db, date, letter = '') {
    const s = db.settings;
    if (doc.number) return 'already';
    if (!doc.lines.length || doc.lines.some(l => !String(l.desc || '').trim() || Number.isNaN(num(l.qty)))) return 'lines';
    const client = db.clients.find(c => c.id === doc.clientId);
    if (!client) return 'client';
    const invoice = isSale(doc);
    if (invoice) {
      if (!s.name || !s.nif || !s.address) return 'company';
      if (!client.nif || !client.address) return 'clientdata';
    }
    const prefix = doc.kind === 'quote' ? (s.quotePrefix || 'P') : doc.kind === 'rect' ? (s.rectPrefix || 'R') : doc.kind === 'delivery' ? 'A' : (s.invPrefix || 'F');
    const head = prefix + letter;
    const year = date.slice(0, 4);
    if (doc.advanceOf && db.docs.some(d => d.id === doc.advanceOf && d.status === 'invoiced')) return 'advance';
    if (invoice && db.docs.some(d => d.number && d.number.startsWith(head + year + '-') && d.date > date)) return 'date';
    doc.number = nextNumber(db.docs, head, year);
    if (doc.kind === 'invoice' && (!doc.dueDate || doc.dueDate < date)) doc.dueDate = addDays(date, Number.isFinite(+s.payDays) ? +s.payDays : 15);
    doc.date = date;
    doc.issuer = { name: s.name, nif: s.nif, address: s.address, phone: s.phone, email: s.email, iban: s.iban, reg: s.reg };
    doc.client = { name: client.name, nif: client.nif, address: client.address };
    doc.status = doc.kind === 'quote' ? 'sent' : doc.kind === 'invoice' ? 'due' : 'issued';
    const link = id => id && db.docs.find(d => d.id === id);
    const source = link(doc.quoteId), wrong = link(doc.rectifiesId);
    if (source) source.status = 'invoiced';
    if (wrong) {
      wrong.status = 'rectified';
      // Anul·lada la factura, el pressupost o albarà es pot tornar a facturar.
      const again = link(wrong.quoteId);
      if (again) again.status = again.kind === 'quote' ? 'accepted' : 'issued';
    }
    return null;
  }
  // Anticips ja emesos del pressupost que aquesta factura no descompta.
  const missingAdvances = (doc, db) => !doc.quoteId ? [] : db.docs.filter(a => a.advanceOf === doc.quoteId && a.number && a.status !== 'rectified' && !doc.lines.some(l => String(l.desc).includes(a.number))).map(a => a.number);
  // Import sense IVA d'una despesa.
  const netOf = e => round((e.total || 0) / (1 + (num(e.vat) || 0) / 100));
  function quarter(db, year, q) {
    const inQ = iso => iso && +iso.slice(0, 4) === year && Math.ceil(+iso.slice(5, 7) / 3) === q;
    let base = 0, vat = 0, irpf = 0, exBase = 0, exVat = 0; const by = {};
    for (const d of db.docs) if (isSale(d) && d.number && inQ(d.date)) {
      const t = totals(d); base += t.base; vat += t.vat; irpf += t.irpf;
      for (const v of t.vats) { const r = by[v.rate] = by[v.rate] || { rate: v.rate, base: 0, tax: 0 }; r.base += v.base; r.tax += v.tax; }
    }
    for (const e of db.expenses) if (inQ(e.date)) {
      const b = netOf(e);
      exBase += b; exVat += (e.total || 0) - b;
    }
    return { rates: Object.values(by).sort((a, b) => b.rate - a.rate), base, vat, irpf, exBase, exVat, vatDue: vat - exVat, profit: base - exBase };
  }
  // Factures repetides: crea l'esborrany quan toca. L'identificador és fix perquè dos aparells no el dupliquin.
  function recurring(db, today) {
    let made = 0;
    for (const src of [...db.docs]) {
      const r = src.repeat;
      if (!r || !(r.every > 0) || src.status === 'rectified') continue;
      while (r.next <= today) {
        const id = 'rec-' + src.id + '-' + r.next;
        if (!db.docs.some(d => d.id === id) && !(db.deleted || {})[id]) {
          db.docs.push({ id, kind: 'invoice', clientId: src.clientId, date: today, lines: src.lines.map(l => ({ ...l })), notes: src.notes, status: 'draft', irpf: src.irpf, isp: src.isp });
          made++;
        }
        r.next = addMonths(r.next, r.every, r.day);
      }
    }
    return made;
  }
  const dueOf = (d, days) => d.dueDate || addDays(d.date, Number.isFinite(+days) ? +days : 15);
  // Estat que es mostra: una factura per cobrar passada de termini és «overdue».
  const state = (d, today, days) => d.kind === 'invoice' && d.status === 'due' && dueOf(d, days) < today ? 'overdue' : d.status;
  // Tipus de feina segons el text, per triar-ne el dibuix. L'ordre importa: «bomba de calor» és clima.
  const KINDS = [['clima', /\b(aires?|clima\w*|splits?|fred|frio|refriger\w*|bomba de calor|aerot\w*)\b/], ['gas', /\b(gas|calder\w*|termos?|escalfador\w*|calenta\w*|calef\w*|radiador\w*|cremador\w*|quemador\w*)\b/],
    ['aigua', /\b(aigua|agua|fuga\w*|fuit\w*|aixet\w*|grif\w*|banys?|banos?|cuina|cocina|desagu\w*|cisternas?|wc|vater|canonad\w*|tuberia\w*|embus\w*|atasc\w*|desemb\w*|lavabo\w*|dutxa|ducha|plats|fregader\w*|aiguera|goter\w*|humitat\w*|humedad\w*)\b/]];
  const jobKind = j => { const s = String(j.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return (KINDS.find(k => k[1].test(s)) || ['altres'])[0]; };
  const paidSum = d => (d.payments || []).reduce((s, p) => s + p.amount, 0);
  const pending = d => d.status === 'paid' ? 0 : totals(d).total - paidSum(d);
  // Línies d'una factura d'anticip: un percentatge de la base de cada tipus d'IVA.
  const advanceLines = (quote, pct, label) => totals(quote).vats.map(v => ({ desc: label, qty: '1', price: round(v.base * pct / 100), vat: v.rate }));
  // --- Sincronització ---
  const LISTS = ['clients', 'jobs', 'docs', 'items', 'expenses', 'reminders'];
  const LOCAL = ['lastBackup'];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // Marca què ha canviat respecte de l'última versió desada i apunta el que s'ha esborrat.
  function stamp(prev, next, now) {
    if (!prev) return;
    next.deleted = next.deleted || {}; next.settingsAt = next.settingsAt || {};
    for (const k of LISTS) {
      const old = new Map(prev[k].map(x => [x.id, x]));
      for (const x of next[k]) {
        const o = old.get(x.id); old.delete(x.id);
        if (!o) { x.updated = now; continue; }
        if (same(o, x)) continue;
        x.updated = now;
        for (const id of o.photos || []) if (!(x.photos || []).includes(id)) next.deleted[id] = now;
        for (const p of o.payments || []) if (!(x.payments || []).some(q => q.id === p.id)) next.deleted[p.id] = now;
        if (typeof o.photo === 'string' && o.photo !== x.photo) next.deleted[o.photo] = now;
      }
      for (const [id, o] of old) {
        next.deleted[id] = now;
        for (const p of [...(o.photos || []), ...(o.photo ? [o.photo] : [])]) next.deleted[p] = now;
      }
    }
    for (const k of Object.keys(next.settings)) if (!LOCAL.includes(k) && !same(prev.settings[k], next.settings[k])) next.settingsAt[k] = now;
  }
  // L'ordre decideix la lletra de sèrie: ha de sortir igual es combini en un aparell o en l'altre.
  function joinDevices(a, b) {
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return [...new Set([...a.slice(0, i), ...[...a.slice(i), ...b.slice(i)].sort()])];
  }
  // Combina dues còpies: guanya el canvi més recent de cada element.
  function merge(mine, theirs) {
    const out = empty();
    out.rev = mine.rev;
    for (const src of [mine, theirs]) for (const [id, at] of Object.entries(src.deleted || {})) out.deleted[id] = Math.max(at, out.deleted[id] || 0);
    const gone = id => id in out.deleted;
    for (const k of LISTS) {
      const map = new Map((mine[k] || []).map(x => [x.id, x]));
      for (const b of theirs[k] || []) {
        const a = map.get(b.id);
        if (!a) { map.set(b.id, b); continue; }
        // Un document emès sempre guanya a l'esborrany.
        const win = !!a.number !== !!b.number ? (a.number ? a : b) : (b.updated || 0) > (a.updated || 0) ? b : a;
        const m = { ...win };
        if (k === 'jobs') m.photos = [...new Set([...(a.photos || []), ...(b.photos || [])])];
        if (k === 'docs') {
          const pays = new Map([...(a.payments || []), ...(b.payments || [])].map(p => [p.id, p]));
          if (pays.size) m.payments = [...pays.values()];
          if (!m.signature && (a.signature || b.signature)) { const s = a.signature ? a : b; m.signature = s.signature; m.signedAt = s.signedAt; }
          if (a.status === 'rectified' || b.status === 'rectified') m.status = 'rectified';
        }
        map.set(b.id, m);
      }
      out[k] = [...map.values()].filter(x => !gone(x.id) || x.number).map(x => {
        const c = { ...x };
        if (c.photos) c.photos = c.photos.filter(p => !gone(p));
        if (c.payments) {
          c.payments = c.payments.filter(p => !gone(p.id));
          if (c.kind === 'invoice' && c.status !== 'rectified') c.status = paidSum(c) >= totals(c).total ? 'paid' : 'due';
        }
        return c;
      });
    }
    out.settings = { ...out.settings, ...mine.settings };
    out.settingsAt = { ...(mine.settingsAt || {}) };
    for (const [k, v] of Object.entries(theirs.settings || {})) {
      const at = (theirs.settingsAt || {})[k] || 0;
      if (!LOCAL.includes(k) && at > (out.settingsAt[k] || 0)) { out.settings[k] = v; out.settingsAt[k] = at; }
    }
    out.devices = joinDevices(mine.devices || [], theirs.devices || []);
    return out;
  }
  // Cada aparell té la seva lletra de sèrie per no repetir números: '', B, C…
  const deviceLetter = (devices, id) => { const i = devices.indexOf(id); return i <= 0 ? '' : String.fromCharCode(65 + i); };
  const duplicates = db => { const seen = new Set(), dup = new Set(); for (const d of db.docs) if (d.number) (seen.has(d.number) ? dup : seen).add(d.number); return [...dup]; };
  // Lletra o dígit de control del NIF, NIE o CIF espanyol, i de l'IBAN.
  function nifOk(v) {
    const s = String(v ?? '').toUpperCase().replace(/[\s.\-]/g, '').replace(/^ES(?=.{9}$)/, '');
    if (/^[XYZ\d]\d{7}[A-Z]$/.test(s)) return 'TRWAGMYFPDXBNJZSQVHLCKE'[s.slice(0, 8).replace(/^[XYZ]/, c => 'XYZ'.indexOf(c)) % 23] === s[8];
    if (!/^[A-HJNP-SUVW]\d{7}[\dA-J]$/.test(s)) return false;
    const sum = [...s.slice(1, 8)].reduce((t, c, i) => t + (i % 2 ? +c : Math.floor(c * 2 / 10) + c * 2 % 10), 0), k = (10 - sum % 10) % 10;
    return s[8] === String(k) || s[8] === 'JABCDEFGHI'[k];
  }
  function ibanOk(v) {
    const s = String(v ?? '').toUpperCase().replace(/\s/g, '');
    if (!/^[A-Z]{2}\d{2}[A-Z\d]{11,30}$/.test(s) || (s.startsWith('ES') && s.length !== 24)) return false;
    return [...(s.slice(4) + s.slice(0, 4))].reduce((r, c) => +(r + String(parseInt(c, 36))) % 97, 0) === 1;
  }
  const csvCell = v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(num(s))) s = "'" + s; // evita fórmules a Excel
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');
  const empty = () => ({
    v: 1, rev: 0, deleted: {}, devices: [], settingsAt: {}, clients: [], jobs: [], docs: [], items: [], expenses: [], reminders: [],
    settings: { lang: 'ca', name: '', nif: '', address: '', phone: '', email: '', iban: '', reg: '',
      invPrefix: 'F', quotePrefix: 'P', rectPrefix: 'R', vat: 21, rate: 3500, validity: 30, payDays: 15,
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
    const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), linesOk = x => Array.isArray(x) && x.every(obj), iso = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
    const good = LISTS.every(k => new Set(db[k].map(x => x.id)).size === db[k].length) && obj(o.db.settings) &&
      db.jobs.every(j => Array.isArray(j.photos) && (j.lines === undefined || linesOk(j.lines))) &&
      db.docs.every(d => ['invoice', 'rect', 'quote', 'delivery'].includes(d.kind) && linesOk(d.lines) &&
        (!d.number || (typeof d.number === 'string' && iso(d.date) && obj(d.client) && (d.issuer === undefined || obj(d.issuer)))) &&
        (d.payments === undefined || (Array.isArray(d.payments) && d.payments.every(p => obj(p) && typeof p.id === 'string' && Number.isFinite(p.amount)))));
    if (!good) throw new Error('format');
    for (const j of db.jobs) j.lines = j.lines || [];
    Object.assign(db.settings, o.db.settings);
    for (const k of ['deleted', 'settingsAt']) if (o.db[k] && typeof o.db[k] === 'object') db[k] = o.db[k];
    if (Array.isArray(o.db.devices)) db.devices = o.db.devices;
    const photos = Object.entries(o.photos || {}).filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/'));
    return { db, photos, device: typeof o.device === 'string' ? o.device : '' };
  }
  // Xifrat: PBKDF2-SHA256 + AES-GCM (Web Crypto).
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const ITER = 600000;
  async function derive(secret, salt, iter) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
  }
  const aes = async (pass, salt, iter, use) => crypto.subtle.importKey('raw', await derive(pass, salt, iter), 'AES-GCM', false, [use]);
  async function seal(text, pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(pass, salt, ITER, 'encrypt'), new TextEncoder().encode(text));
    return JSON.stringify({ app: 'lampista', enc: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
  }
  const isSealed = text => { try { const o = JSON.parse(text); return o?.app === 'lampista' && o.enc === 1; } catch { return false; } };
  async function unseal(text, pass) {
    const o = JSON.parse(text);
    if (!(o.iter >= 1 && o.iter <= 5000000)) throw new Error('format');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, await aes(pass, unb64(o.salt), o.iter, 'decrypt'), unb64(o.data));
    return new TextDecoder().decode(plain);
  }
  async function pinRecord(pin, salt = crypto.getRandomValues(new Uint8Array(16))) {
    return { salt: b64(salt), hash: b64(await derive(pin, salt, ITER)), fails: 0, until: 0 };
  }
  const pinOk = async (pin, rec) => (await pinRecord(pin, unb64(rec.salt))).hash === rec.hash;
  const api = { jobKind, netOf, missingAdvances, nifOk, ibanOk, upgrade, isSale, recurring, dueOf, state, paidSum, pending, advanceLines, stamp, merge, deviceLetter, duplicates, seal, unseal, isSealed, pinRecord, pinOk, num, cents, eur, lineBase, totals, today, addDays, addMonths, fdate, nextNumber, issue, quarter, csv, empty, parseBackup };
  if (typeof module !== 'undefined') module.exports = api; else g.Core = api;
})(globalThis);
