(async () => {
'use strict';
const C = Core, $ = s => document.querySelector(s);
let db, ui = { q: '', tab: 'invoice', year: new Date().getFullYear(), qt: Math.ceil((new Date().getMonth() + 1) / 3) };

const t = k => (I18N[k] || [k, k])[db?.settings.lang === 'es' ? 1 : 0];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Sempre text, mai HTML: les dades de l'usuari no s'interpreten.
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  let value;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'value' && tag !== 'option') { value = v; continue; }
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false));
  if (value !== undefined) e.value = value;
  return e;
}
// Icones pròpies (traç), sense fonts ni fitxers externs.
const ICON = 'icons/192.png';
const ICONS = {
  agenda: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', clients: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 15c2.500.6 4 2.6 4 6',
  jobs: 'M14.5 6.5a4.500 4.500 0 00-6 5.500L3 17.500 6.500 21l5.500-5.500a4.500 4.500 0 005.500-6L14.500 12 12 9.500z', docs: 'M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7',
  more: 'M4 6h16M4 12h16M4 18h16', quote: 'M6 2h9l4 4v16H6zM12.500 10v7M9 13.500h7', invoice: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  person: 'M10 11a4 4 0 100-8 4 4 0 000 8zM3 21c0-4 3-6 7-6 1.500 0 3 .3 4 1M18 14v6M15 17h6', items: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  expenses: 'M3 6h16v14H3zM3 10h18v6H3M16 13h1', reminders: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', summary: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  check: 'M5 13l5 5L20 7', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6', warn: 'M12 3l10 18H2zM12 10v4M12 17v.5', empty: 'M3 13l3-8h12l3 8v7H3zM3 13h5l1 3h6l1-3h5',
  drop: 'M12 2C8 8 5 11.500 5 15a7 7 0 0014 0c0-3.500-3-7-7-13zM13 9l-3 6h4l-3 5'
};
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', ICONS[name] || ICONS.docs);
  svg.append(path); return svg;
}
// Dibuix de cada tipus de feina: flama, floc de neu, gota o clau.
const KIND_ART = {
  gas: [['soft', 'M25 4c1.500 9 12.500 13.500 12.500 25.500a13.500 13.500 0 01-27 0c0-6.500 3.200-10 6.500-13 .2 4 1.800 6 4 7C19.500 16 21 9 25 4z'], ['dot', 'M24.500 25c3 4.200 6 6.500 6 10.500a6.500 6.500 0 01-13 0c0-4 4-6.300 7-10.500z']],
  clima: [['cold', 'M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M24 12l-5-4M24 12l5-4M24 36l-5 4M24 36l5 4M13.600 18l-6.100-.6M13.600 18l-2.100-5.800M34.400 30l6.100.6M34.400 30l2.100 5.800M34.400 18l6.100-.6M34.400 18l2.100-5.800M13.600 30l-6.100.6M13.600 30l-2.100 5.800']],
  aigua: [['soft', 'M24 4C17.500 13.500 10 21 10 30a14 14 0 0028 0C38 21 30.500 13.500 24 4z'], ['glint', 'M16.500 30a7.500 7.500 0 006.500 7.500']]
};
const lead = (content, cls) => h('span', { class: 'lead ' + (cls || '') }, content);
const initials = n => (String(n).match(/(?<![\p{L}\p{N}])\p{L}/gu) || ['?']).slice(-2).join('').toUpperCase();
// Icones dels accessos ràpids, a dos tons: cada capa és [classe, traç].
const ART = {
  jobs: [['soft', 'M29.5 7a11 11 0 00-10.3 14.8L7.6 33.4a4.6 4.6 0 006.5 6.5l11.6-11.6A11 11 0 0040 14.6l-6.6 6.6-6.1-1.5-1.5-6.1L32.4 7a11 11 0 00-2.9 0z'], ['dot', 'M10.9 34.4a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z'], ['shine', 'M38 30l1.6 4.4L44 36l-4.4 1.6L38 42l-1.6-4.4L32 36l4.4-1.6z']],
  quote: [['soft', 'M13 5h15l11 11v23a4 4 0 01-4 4H13a4 4 0 01-4-4V9a4 4 0 014-4z'], ['fold', 'M28 5l11 11h-8a3 3 0 01-3-3z'], ['ink', 'M16 20h9M16 27h6'], ['dot', 'M33.5 24.2a3.4 3.4 0 014.8 4.8L27.6 39.7l-6.2 1.4 1.4-6.2z']],
  invoice: [['soft', 'M13 5h22a4 4 0 014 4v34l-5-3.5-5 3.5-5-3.5-5 3.5-5-3.5-5 3.5V9a4 4 0 014-4z'], ['ink', 'M30 16.500a7.500 7.500 0 100 13M16 21h11M16 26h9'], ['ink', 'M16 34h16']],
  person: [['soft', 'M20 7a8.500 8.500 0 110 17 8.500 8.500 0 010-17zM5 42c0-9 6.7-14 15-14s15 5 15 14z'], ['dot', 'M36 13a8.500 8.500 0 110 17 8.500 8.500 0 010-17z'], ['cut', 'M36 17.500v8M32 21.500h8']]
};
function art(name) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('aria-hidden', 'true');
  for (const [cls, d] of ART[name] || KIND_ART[name]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); svg.append(p); }
  return svg;
}
const tile = (name, label, fn) => h('button', { type: 'button', class: 'tile t-' + name, onclick: fn }, h('i', {}, art(name)), label);
const btn = (label, fn, cls) => h('button', { type: 'button', class: cls, onclick: fn }, label);
const delBtn = fn => h('button', { type: 'button', class: 'danger', 'aria-label': t('del'), title: t('del'), onclick: fn }, '✕');
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
const byId = (list, id) => db[list].find(x => x.id === id);
const cname = id => byId('clients', id)?.name || '—';
// L'avís va dins del diàleg obert: si no, quedaria tapat a sota.
const toastEl = $('#toast');
function toast(msg, label, fn) {
  ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(toastEl);
  toastEl.replaceChildren(h('span', {}, msg), ...(fn ? [btn(label, fn)] : []));
  toastEl.hidden = false; clearTimeout(toastEl.t);
  if (!fn) toastEl.t = setTimeout(() => { toastEl.hidden = true; showUpdate(); }, 5000);
}
let updateReady = false;
const showUpdate = () => { if (updateReady && !locked) toast(t('newVersion'), t('reload'), () => location.reload()); };
function openDialog(title, ...kids) {
  const dlg = h('dialog', { 'aria-label': title }, h('h2', {}, title), ...kids);
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeDialog(dlg); });
  document.body.append(dlg); dlg.showModal(); return dlg;
}
function closeDialog(dlg) { if (dlg.contains(toastEl)) document.body.append(toastEl); if (dlg.open) dlg.close(); dlg.remove(); }
const closeDialogs = () => document.querySelectorAll('dialog').forEach(closeDialog);

// Un desat darrere l'altre: dos alhora es trepitjarien.
let queue = Promise.resolve();
const inOrder = fn => queue = queue.then(fn, fn);
const save = () => { const target = db; return inOrder(() => saveNow(target)); };
async function saveNow(target) {
  // Les dades s'han recarregat mentre esperava: el canvi era sobre una versió vella.
  if (target !== db) { toast(t('stale')); render(); return false; }
  try {
    C.stamp(await Store.load(), db, Date.now());
    if (await Store.save(db)) return true;
    db = await Store.load(); toast(t('stale'));
  } catch (e) { console.error(e); db = (await Store.load().catch(() => null)) || db; toast(t('saveErr')); }
  render(); return false;
}

// Formulari en diàleg. fields: [clau, etiqueta, tipus, opcions]
function form(title, fields, values, onSave, onDelete) {
  const inputs = {}; let dlg, busy = false;
  const rows = fields.map(([k, label, type = 'text', opt = {}]) => {
    let el;
    if (type === 'select') el = h('select', {}, opt.options.map(([v, l]) => h('option', { value: v }, l)));
    else if (type === 'area') el = h('textarea', { rows: '3' });
    else el = h('input', { type: type === 'num' ? 'text' : type, inputmode: type === 'num' ? 'decimal' : null, autocomplete: 'off' });
    if (type !== 'checkbox') el.value = values[k] ?? ''; else el.checked = !!values[k];
    el.required = !!opt.required; el.name = k; inputs[k] = [el, type];
    return h('label', { class: type === 'checkbox' ? 'check' : null }, label, el);
  });
  const close = () => closeDialog(dlg), name = k => fields.find(f => f[0] === k)[1];
  dlg = openDialog(title, h('form', { onsubmit: async e => {
    e.preventDefault();
    if (busy) return;
    const out = {};
    for (const [k, [el, type]] of Object.entries(inputs)) {
      out[k] = type === 'checkbox' ? el.checked : el.value.trim();
      if (type === 'num' && out[k] && (Number.isNaN(C.num(out[k])) || (k === 'vat' && !pctOk(out[k])))) { el.focus(); return toast(name(k) + ': ' + t('badNum')); }
      if (el.required && !out[k]) { el.focus(); return toast(name(k) + ': ' + t('req')); }
    }
    // Dos tocs seguits a «Desa» no han de crear el registre dues vegades.
    busy = true;
    try { if (await onSave(out) !== false) close(); }
    catch (err) { console.error(err); toast(t('saveErr')); }
    finally { busy = false; }
  } }, rows, h('div', { class: 'actions' },
    h('button', { type: 'submit', class: 'primary' }, t('save')), btn(t('cancel'), close),
    onDelete && btn(t('del'), async () => { if (confirm(t('confirmDel')) && await onDelete() !== false) close(); }, 'danger'))));
  return dlg;
}
const pctOk = v => { const n = C.num(v); return n >= 0 && n <= 100; };
// Avisa sense bloquejar: hi ha clients estrangers amb altres identificadors.
const checkIds = (nif, iban) => { if (nif && !C.nifOk(nif)) toast(t('nifWarn')); else if (iban && !C.ibanOk(iban)) toast(t('ibanWarn')); };
async function upsert(list, obj, patch) {
  if (obj.id) Object.assign(byId(list, obj.id), patch); else db[list].push({ ...obj, ...patch, id: uid() });
  const ok = await save(); if (ok) render(); return ok;
}
async function remove(list, id) { db[list] = db[list].filter(x => x.id !== id); const ok = await save(); if (ok) render(); return ok; }
const clientOptions = () => [['', '—'], ...[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name])];

const editClient = (c = {}, after) => form(t('client'), [['name', t('name'), 'text', { required: true }], ['nif', t('nif')], ['address', t('address'), 'area'], ['phone', t('phone'), 'tel'], ['email', t('email'), 'email'], ['notes', t('notes'), 'area']], c,
  async v => { const ok = await upsert('clients', c, v); if (ok && after) after(); if (ok) setTimeout(checkIds, 0, v.nif); return ok; },
  c.id && (() => {
    if (db.jobs.some(j => j.clientId === c.id) || db.docs.some(d => d.clientId === c.id)) { toast(t('used')); return false; }
    db.reminders = db.reminders.filter(r => r.clientId !== c.id);
    location.hash = '#clients'; return remove('clients', c.id);
  }));
const jobStates = () => ['pending', 'doing', 'done'].map(s => [s, t(s)]);
const editJob = (j = { date: C.today(), status: 'pending', lines: [], photos: [] }) => form(t('job'),
  [['title', t('title'), 'text', { required: true }], ['clientId', t('client'), 'select', { options: clientOptions(), required: true }], ['date', t('date'), 'date'], ['time', t('time'), 'time'], ['address', t('address')], ['status', t('status'), 'select', { options: jobStates() }], ['notes', t('notes'), 'area']], j,
  async v => { const id = j.id || uid(); if (j.id) Object.assign(byId('jobs', id), v); else db.jobs.push({ ...j, ...v, id });
    const ok = await save(); if (ok) go('#jobs/' + id); return ok; },
  j.id && (async () => {
    const photos = j.photos, ok = await remove('jobs', j.id);
    if (ok) { for (const p of photos) await Store.delPhoto(p); go('#jobs'); }
    return ok;
  }));
const editItem = (i = { vat: db.settings.vat, unit: 'u' }) => form(t('items'),
  [['name', t('desc'), 'text', { required: true }], ['unit', t('unit')], ['price', t('price'), 'num', { required: true }], ['vat', t('vat'), 'num']],
  { ...i, price: i.id ? String(i.price / 100).replace('.', ',') : '' },
  v => upsert('items', i.id ? i : {}, { ...v, price: C.cents(v.price), vat: C.num(v.vat) || 0 }), i.id && (() => remove('items', i.id)));
const editReminder = (r = { date: C.addMonths(C.today(), 12), every: '12' }) => form(t('reminders'),
  [['title', t('title'), 'text', { required: true }], ['clientId', t('client'), 'select', { options: clientOptions() }], ['date', t('date'), 'date', { required: true }], ['every', t('repeat'), 'num'], ['notes', t('notes'), 'area']], r,
  v => upsert('reminders', r.id ? r : {}, v), r.id && (() => remove('reminders', r.id)));

async function setLogo(file) {
  const src = await shrink(file, 500);
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  db.settings.logo = { data: src, w: img.width, h: img.height };
  if (await save()) render();
}

// Fotos: es redueixen abans de desar.
function shrink(file, size = 1400) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, size / Math.max(img.width, img.height)), c = h('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast(t('badImg')); ko(new Error('image')); };
    img.src = url;
  });
}
const fileButton = (label, fn, accept = 'image/*', multiple = false) => h('label', { class: 'button' }, label,
  h('input', { type: 'file', accept, multiple, class: 'file', onchange: async e => {
    const files = [...e.target.files]; e.target.value = '';
    for (const f of files) try { await fn(f); } catch (err) { console.error(err); if (err.message !== 'image') toast(t('saveErr')); }
  } }));
function photoView(id, onDelete) {
  const img = h('img', { alt: t('photo') });
  Store.getPhoto(id).then(d => { if (d) img.src = d; }).catch(console.error);
  return h('figure', {}, h('button', { type: 'button', class: 'zoom', 'aria-label': t('seePhoto'), onclick: () => img.src && showPhoto(img.src) }, img), onDelete && delBtn(onDelete));
}
function showPhoto(src) {
  const dlg = openDialog(t('photo'), h('img', { src, alt: t('photo'), class: 'full' }), h('div', { class: 'actions' },
    btn(t('close'), () => closeDialog(dlg), 'primary'), btn(t('download'), () => saveBlob('foto-' + C.today() + '.jpg', dataBlob(src)))));
}
const dataBlob = src => { const [head, body] = src.split(','); return new Blob([Uint8Array.from(atob(body), c => c.charCodeAt(0))], { type: head.slice(5).split(';')[0] }); };
const editExpense = (e = { date: C.today(), vat: 21 }) => {
  let pendingPhoto = null;
  form(t('expenses'), [['date', t('date'), 'date', { required: true }], ['supplier', t('supplier')], ['concept', t('concept'), 'text', { required: true }], ['total', t('totalVat'), 'num', { required: true }], ['vat', t('vat'), 'num']],
    { ...e, total: e.id ? String(e.total / 100).replace('.', ',') : '' },
    async v => {
      const photo = pendingPhoto && uid();
      if (photo) await Store.putPhoto(photo, pendingPhoto);
      const ok = await upsert('expenses', e.id ? e : {}, { ...v, total: C.cents(v.total), vat: C.num(v.vat) || 0, ...(photo ? { photo } : {}) });
      if (photo && !ok) await Store.delPhoto(photo);
      return ok;
    },
    e.id && (async () => { const ok = await remove('expenses', e.id); if (ok && e.photo) await Store.delPhoto(e.photo); return ok; }));
  if (e.id) $('dialog form .actions').before(h('div', {}, e.photo && photoView(e.photo),
    fileButton(t('receipt'), async f => {
      const id = uid(); await Store.putPhoto(id, await shrink(f));
      const old = e.photo; byId('expenses', e.id).photo = id;
      if (await save()) { if (old) await Store.delPhoto(old); closeDialogs(); editExpense(byId('expenses', e.id)); }
    })));
  else {
    const box = h('div', {});
    box.append(fileButton(t('receipt'), async f => {
      pendingPhoto = await shrink(f);
      box.querySelector('img')?.remove(); box.prepend(h('img', { src: pendingPhoto, alt: t('receipt'), class: 'thumb' }));
    }));
    $('dialog form .actions').before(box);
  }
};

// Editor de línies (albarà i documents).
function linesEditor(owner, locked, onChange) {
  const box = h('div', { class: 'lines' });
  const sum = h('div', { class: 'totals' });
  const paint = () => {
    const tt = C.totals(owner);
    sum.replaceChildren(...[[t('base'), tt.base], ...tt.vats.map(v => ['IVA ' + v.rate + '%', v.tax]), ...(tt.irpf ? [['IRPF', -tt.irpf]] : []), [t('total'), tt.total]]
      .map(([l, v]) => h('div', {}, h('span', {}, l), h('b', {}, C.eur(v)))));
  };
  const commit = async () => { paint(); if (await save()) onChange?.(); };
  const field = (l, key, label, num) => h('label', { class: 'f-' + key }, label,
    h(key === 'desc' ? 'textarea' : 'input', { rows: key === 'desc' ? '2' : null, name: key, disabled: locked, inputmode: num ? 'decimal' : null,
      value: key === 'price' ? String((l.price || 0) / 100).replace('.', ',') : String(l[key] ?? ''),
      onchange: e => {
        const v = e.target.value.trim();
        if (num && v && (Number.isNaN(C.num(v)) || (['vat', 'disc'].includes(key) && !pctOk(v)))) { toast(t('badNum')); e.target.value = key === 'price' ? String((l.price || 0) / 100).replace('.', ',') : l[key] ?? ''; return; }
        l[key] = key === 'price' ? C.cents(v) : key === 'vat' ? C.num(v) || 0 : v;
        if (key === 'price') e.target.value = String(l.price / 100).replace('.', ',');
        commit();
      } }));
  const draw = () => {
    box.replaceChildren(...owner.lines.map((l, i) => h('div', { class: 'line' },
      field(l, 'desc', t('desc')), field(l, 'qty', t('qty'), true), field(l, 'price', t('price'), true), field(l, 'vat', t('vat'), true), field(l, 'disc', t('disc'), true),
      !locked && delBtn(() => { owner.lines.splice(i, 1); draw(); commit(); }))));
    paint();
  };
  const add = l => { owner.lines.push(l); draw(); commit(); };
  draw();
  const root = h('div', {}, box, !locked && h('div', { class: 'actions' },
    btn('+ ' + t('addLine'), () => add({ desc: '', qty: '1', price: 0, vat: db.settings.vat })),
    btn('+ ' + t('labour'), () => add({ desc: t('labour'), qty: '1', price: db.settings.rate, vat: db.settings.vat })),
    db.items.length > 0 && h('select', { 'aria-label': t('fromList'), onchange: e => {
      const i = byId('items', e.target.value); e.target.value = '';
      if (i) add({ desc: i.name, qty: '1', price: i.price, vat: i.vat });
    } }, h('option', { value: '' }, t('fromList')), db.items.map(i => h('option', { value: i.id }, i.name + ' · ' + C.eur(i.price))))), sum);
  root.repaint = paint; return root;
}

function signaturePad(done) {
  const cv = h('canvas', { width: '600', height: '260', class: 'pad', 'aria-label': t('sign') });
  const x = cv.getContext('2d');
  const wipe = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 260); dirty = false; };
  let down = false, dirty = false; x.lineWidth = 3; x.lineCap = 'round';
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 260 / r.height]; };
  cv.onpointerdown = e => { down = true; cv.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo(...pos(e)); };
  cv.onpointermove = e => { if (down) { x.lineTo(...pos(e)); x.stroke(); dirty = true; } };
  cv.onpointerup = cv.onpointercancel = () => down = false;
  const close = () => closeDialog(dlg);
  const dlg = openDialog(t('sign'), cv, h('div', { class: 'actions' },
    btn(t('save'), () => { if (!dirty) return; done({ data: cv.toDataURL('image/jpeg', 0.8), w: 600, h: 260 }); close(); }, 'primary'),
    btn(t('clear'), wipe), btn(t('cancel'), close)));
  wipe();
}

const download = (name, data, type) => saveBlob(name, new Blob([data], { type }));
function saveBlob(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function pdfOf(d) {
  const s = db.settings;
  const view = d.number ? d : { ...d, date: d.date || C.today(), issuer: s, client: byId('clients', d.clientId) || {} };
  const L = { title: t(d.kind), heading: t(d.kind), draft: t('draft'), date: t('date'), opDate: t('opDate'), valid: t('validUntil'), due: t('dueDate'), stamp: t('s_paid').toUpperCase(), payLink: t('payLink'), rectifies: '', client: t('client'), from: t('from'), payTitle: t('payTitle'), terms: t('notes'), signName: t('signName'), signHere: t('signHere'), desc: t('desc'), qty: t('qty'), price: t('price').replace(' €', ''), vat: 'IVA', amount: t('total'), disc: t('disc').replace(' %', ''), base: t('base'), total: t('total'), isp: t('isp'), reason: t('reason'), pay: 'IBAN', accept: t(d.signature ? 'accepted' : 'toAccept') };
  if (d.kind === 'rect') L.rectifies = 'Rectifica la factura';
  const css = getComputedStyle(document.body), theme = { a: css.getPropertyValue('--a').trim(), b: css.getPropertyValue('--b').trim() };
  const bytes = Pdf.document({ ...view, theme, issuer: { ...view.issuer, logo: s.logo, payLink: s.payLink } }, C.totals(view), L, C);
  return new File([bytes], (d.number || t('draft')) + '.pdf', { type: 'application/pdf' });
}
const sharePdf = async d => {
  const f = pdfOf(d);
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') download(f.name, f, f.type); } }
  else download(f.name, f, f.type);
};

const newDoc = (kind, extra = {}) => ({ id: uid(), kind, clientId: '', date: C.today(), lines: [], notes: db.settings.terms, status: 'draft', irpf: '', isp: false,
  ...(kind === 'quote' ? { validUntil: C.addDays(C.today(), +db.settings.validity || 30) } : {}), ...extra });
const copyLines = (lines, sign = 1) => lines.map(l => ({ ...l, qty: sign < 0 ? String(-C.num(l.qty)) : l.qty }));
let adding = false;
async function addDoc(d) {
  if (adding) return; adding = true;
  try { db.docs.push(d); if (await save()) go('#docs/' + d.id); } finally { adding = false; }
}

const badge = s => h('span', { class: 'badge ' + s }, t(['pending', 'doing', 'done', 'draft'].includes(s) ? s : 's_' + s));
const row = (title, sub, right, href, fn, pre) => h(href ? 'a' : 'button', { class: 'row', href, type: href ? null : 'button', onclick: fn },
  pre, h('span', { class: 'txt' }, h('b', {}, title), h('small', {}, sub)), h('span', { class: 'end' }, right));
const list = rows => rows.length ? h('div', { class: 'list' }, rows) : h('p', { class: 'empty' }, icon('empty'), t('none'));
// Llistes llargues per trams: amb milers de documents, dibuixar-ho tot triga segons.
function longList(items, toRow, size = 60) {
  if (items.length <= size) return list(items.map(toRow));
  const box = h('div', { class: 'list' }), more = btn('', () => add()); let shown = 0;
  const add = () => {
    box.append(...items.slice(shown, shown += size).map(toRow));
    more.textContent = t('showMore') + ' (' + (items.length - shown) + ')';
    if (shown >= items.length) more.remove();
  };
  add(); return h('div', {}, box, more);
}
const header = (title, ...actions) => h('header', {}, h('span', { class: 'hicon' }, icon(current)), h('h1', {}, title), h('div', { class: 'actions' }, actions));
const callLink = c => c?.phone && h('a', { class: 'button', href: 'tel:' + c.phone.replace(/[^\d+]/g, '') }, t('call'));
const contact = c => c && h('div', { class: 'actions' },
  callLink(c),
  c.phone && h('a', { class: 'button', target: '_blank', rel: 'noopener', href: 'https://wa.me/' + c.phone.replace(/\D/g, '').replace(/^00/, '').replace(/^([6789]\d{8})$/, '34$1') }, 'WhatsApp'),
  c.address && mapLink(c.address));
const mapLink = a => h('a', { class: 'button', target: '_blank', rel: 'noopener', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a) }, t('map'));
function searchList(items, text, toRow) {
  const out = h('div');
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const paint = q => out.replaceChildren(longList(items.filter(i => norm(text(i)).includes(norm(q))), toRow));
  paint('');
  return [h('input', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), oninput: e => paint(e.target.value) }), out];
}
const kindArt = j => { const k = C.jobKind(j); return h('i', { class: 'kind k-' + k }, art(k === 'altres' ? 'jobs' : k)); };
const relDay = iso => iso === C.today() ? t('todayS') : iso === C.addDays(C.today(), 1) ? t('tomorrow') : C.fdate(iso);
const jobRow = j => row(j.title, [[relDay(j.date), j.time].filter(Boolean).join(' '), cname(j.clientId)].filter(Boolean).join(' · '), badge(j.status), '#jobs/' + j.id, null, kindArt(j));
// La gota del logotip s'omple amb el que ja s'ha cobrat.
let dropId = 0;
function drop(pct) {
  const NS = 'http://www.w3.org/2000/svg', el = (tag, at, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); e.append(...kids); return e; };
  const id = 'gota' + ++dropId, shape = 'M60 6C44 32 14 58 14 92a46 46 0 0092 0C106 58 76 32 60 6z', wave = 'M-120 0q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V150H-120z';
  const water = el('g', { class: 'water' }, el('path', { d: wave, class: 'w2' }), el('path', { d: wave, class: 'w1' }));
  water.style.setProperty('--y', (138 - Math.min(100, Math.max(0, pct)) * 1.22).toFixed(1) + 'px');
  return el('svg', { viewBox: '0 0 120 146', class: 'drop', 'aria-hidden': 'true' }, el('clipPath', { id }, el('path', { d: shape })), el('path', { d: shape, class: 'glass' }), el('g', { 'clip-path': 'url(#' + id + ')' }, water), el('path', { d: shape, class: 'edge' }), el('path', { d: 'M30 92a30 30 0 0022 29', class: 'shine' }));
}
// Festa curta en cobrar o acabar una feina. Amb «redueix el moviment», només el missatge.
function celebrate(msg) {
  toast(msg);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tick = icon('check'), box = h('div', { class: 'party', 'aria-hidden': 'true' }, h('b', {}, tick));
  for (let i = 0; i < 28; i++) {
    const s = h('i'), a = i / 28 * Math.PI * 2, far = 110 + (i * 53) % 130;
    s.style.setProperty('--x', Math.round(Math.cos(a) * far) + 'px'); s.style.setProperty('--y', Math.round(Math.sin(a) * far) + 'px'); s.style.setProperty('--d', (i * 37) % 160 + 'ms');
    s.className = 'p' + i % 4; box.append(s);
  }
  document.body.append(box); setTimeout(() => box.remove(), 1700);
}
async function finishJob(j) { const live = byId('jobs', j.id); live.status = 'done'; delete live.timer; if (await save()) { render(); celebrate(t('jobDone')); } }
// L'import puja fins al valor en obrir la pantalla.
function countUp(el, cents) {
  if (!entering || cents < 100 || matchMedia('(prefers-reduced-motion: reduce)').matches) return el;
  const from = performance.now(), run = now => { const p = Math.min(1, (now - from) / 700); el.textContent = C.eur(Math.round(cents * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(run); };
  requestAnimationFrame(run); return el;
}
let entering = true, current = 'home';
const COLORS = ['granat', 'petroli', 'blau', 'verd', 'morat', 'taronja', 'gris'];
// Qui tenia triat «clar» o «fosc» conserva el blau petroli.
const colorOf = s => COLORS.includes(s.color) ? s.color : ['light', 'dark'].includes(s.theme) ? 'petroli' : 'granat';
const stateOf = d => C.state(d, C.today(), db.settings.payDays);
const docRow = d => { const name = d.client?.name || cname(d.clientId); return row(name || t('draft'), [d.number || t('draft'), C.fdate(d.date)].join(' · '), [C.eur(C.totals(d).total), badge(stateOf(d))], '#docs/' + d.id, null, lead(initials(name || '?'), 'person')); };
// Llista de documents amb filtres per estat i la suma del que es veu.
const FILTERS = { all: () => true, draft: d => d.status === 'draft', due: d => d.status === 'due', overdue: d => stateOf(d) === 'overdue', paid: d => d.status === 'paid' };
function docList(docs, quotes) {
  const f = !quotes && FILTERS[ui.filter] ? ui.filter : 'all', shown = docs.filter(FILTERS[f]);
  const sum = shown.reduce((s, d) => s + (f === 'due' || f === 'overdue' ? C.pending(d) : d.status === 'rectified' ? 0 : C.totals(d).total), 0);
  return [quotes ? null : h('div', { class: 'chips' }, Object.keys(FILTERS).map(k => btn(t('f_' + k) + ' · ' + docs.filter(FILTERS[k]).length, () => { ui.filter = k; render(); }, f === k ? 'on' : ''))),
    h('div', { class: 'sum' }, h('span', {}, t('f_' + f)), h('b', {}, C.eur(sum))),
    searchList(shown, d => [d.number, d.client?.name || cname(d.clientId)].join(' '), docRow)];
}
// Recordatori de cobrament amb el missatge ja escrit.
function dunning(d) {
  const c = byId('clients', d.clientId) || d.client || {};
  const text = t('dunText').replace('{n}', d.number).replace('{d}', C.fdate(d.date)).replace('{a}', C.eur(C.pending(d))).replace('{v}', C.fdate(C.dueOf(d, db.settings.payDays))) + (db.settings.iban ? ' IBAN: ' + db.settings.iban : '') + (db.settings.payLink ? ' ' + db.settings.payLink : '') + ' ' + (db.settings.name || '');
  const phone = (c.phone || '').replace(/\D/g, '').replace(/^00/, '').replace(/^([6789]\d{8})$/, '34$1');
  return h('div', { class: 'actions' },
    h('a', { class: 'button', target: '_blank', rel: 'noopener', href: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text) }, t('remindWa')),
    c.email ? h('a', { class: 'button', href: 'mailto:' + encodeURIComponent(c.email).replace('%40', '@') + '?subject=' + encodeURIComponent(t('invoice') + ' ' + d.number) + '&body=' + encodeURIComponent(text) }, t('remindMail')) : null);
}
const remRow = r => h('div', { class: 'rem' }, row(r.title, C.fdate(r.date) + ' · ' + cname(r.clientId), r.date <= C.today() ? h('span', { class: 'badge due' }, '!') : '', null, () => editReminder(r), lead(icon('reminders'))),
  h('div', { class: 'actions' }, btn(t('doneRem'), () => {
    const every = Math.round(C.num(r.every));
    if (every > 0) { do r.date = C.addMonths(r.date, every); while (r.date <= C.today()); save().then(() => render()); }
    else if (confirm(t('confirmDel'))) remove('reminders', r.id);
  }), btn(t('calendar'), () => {
    const esc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
    const d = r.date.replace(/-/g, '');
    download('avis.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//alberclima//CA', 'BEGIN:VEVENT', 'UID:' + r.id + '@lampista', 'DTSTAMP:' + d + 'T000000Z', 'DTSTART;VALUE=DATE:' + d,
      'SUMMARY:' + esc(r.title + ' - ' + cname(r.clientId)), 'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(r.title), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
  })));

function exportBackup() {
  form(t('export'), [['p1', t('newPass'), 'password', { required: true }], ['p2', t('repeatPass'), 'password', { required: true }]], {}, async v => {
    if (v.p1.length < 8) { toast(t('shortPass')); return false; }
    if (v.p1 !== v.p2) { toast(t('noMatch')); return false; }
    if (!await joinDevice()) return false;
    const photos = await Store.allPhotos();
    download('copia-alberclima-' + C.today() + '.json', await C.seal(JSON.stringify({ app: 'lampista', device, db, photos }), v.p1), 'application/json');
    db.settings.lastBackup = C.today(); if (await save()) render();
  });
  $('dialog h2').after(h('p', { class: 'hint' }, t('passHint')));
}
async function restoreBackup(text) {
  let data;
  try { data = C.parseBackup(text); } catch { return toast(t('badFile')); }
  const finish = async () => { db = await Store.load(); render(); toast(t('imported')); };
  const close = () => closeDialog(dlg);
  const guard = fn => async () => { try { await fn(); } catch (e) { console.error(e); db = await Store.load(); render(); toast(t(e.message === 'stale' ? 'stale' : 'saveErr')); } };
  const dlg = openDialog(t('import'), h('p', { class: 'hint' }, t('mergeHint')), h('div', { class: 'actions' },
    btn(t('mergeData'), guard(async () => { close(); for (const [k, v] of data.photos) await Store.putPhoto(k, v); await applyMerge(data.db); await joinDevice(); await finish(); }), 'primary'),
    btn(t('replaceData'), guard(async () => {
      if (!confirm(t('confirmImport'))) return; close();
      // Aquest aparell pren el lloc del que va fer la còpia, i en continua la sèrie.
      const from = data.device || data.db.devices[0];
      data.db.devices = data.db.devices.map(x => x === from ? device : x).filter((x, i, a) => a.indexOf(x) === i);
      await inOrder(() => Store.restore(data.db, data.photos)); await finish();
    }), 'danger'),
    btn(t('cancel'), close)));
}
// L'aparell s'apunta a la llista que reparteix les lletres de sèrie.
const joinDevice = async () => { if (db.devices.includes(device)) return true; db.devices.push(device); return save(); };
const applyMerge = other => inOrder(async () => {
  const merged = C.merge(await Store.load(), other);
  if (!await Store.save(merged)) throw new Error('stale');
  db = await Store.load();
  for (const id of Object.keys(db.deleted)) await Store.delPhoto(id);
  const dup = C.duplicates(db);
  render();
  if (dup.length) alert(t('dupWarn') + ' ' + dup.join(', '));
});

// Sincronització amb Google Drive: baixa, combina i puja.
let device = '', syncing = false;
async function syncNow() {
  if (syncing) return;
  if (!Drive.clientId()) return toast(t('noDrive'));
  const pass = await Store.getLocal('syncPass');
  if (!pass) return form(t('sync'), [['p1', t('newPass'), 'password', { required: true }], ['p2', t('repeatPass'), 'password', { required: true }]], {}, async v => {
    if (v.p1.length < 8) { toast(t('shortPass')); return false; }
    if (v.p1 !== v.p2) { toast(t('noMatch')); return false; }
    await Store.setLocal('syncPass', v.p1); setTimeout(syncNow);
  });
  if (!navigator.onLine) return toast(t('offline'));
  if (!Drive.token()) { await Store.setLocal('syncPending', true); return Drive.signIn(); }
  syncing = true; toast(t('syncing'));
  try {
    const files = await Drive.list(), mainId = files.get('lampista.sync');
    if (mainId && !files.empty.has('lampista.sync')) {
      let remote;
      try { remote = C.parseBackup(await C.unseal(await Drive.read(mainId), pass)).db; }
      catch (e) { if (/drive|auth|fetch/i.test(e.message)) throw e; await Store.setLocal('syncPass', null); toast(t('badPass')); return; }
      await applyMerge(remote);
    }
    if (!await joinDevice()) return;
    const wanted = [...db.jobs.flatMap(j => j.photos), ...db.expenses.map(e => e.photo).filter(Boolean)];
    for (const id of wanted) {
      const name = 'photo-' + id, local = await Store.getPhoto(id);
      if (local && (!files.has(name) || files.empty.has(name))) await Drive.write(name, await C.seal(local, pass), files.get(name));
      else if (!local && files.has(name) && !files.empty.has(name)) await Store.putPhoto(id, await C.unseal(await Drive.read(files.get(name)), pass));
    }
    for (const [name, id] of files) if (name.startsWith('photo-') && db.deleted[name.slice(6)]) await Drive.remove(id);
    await Drive.write('lampista.sync', await C.seal(JSON.stringify({ app: 'lampista', db }), pass), mainId);
    await Store.setLocal('lastSync', new Date().toLocaleString());
    lastSync = await Store.getLocal('lastSync'); render(); toast(t('synced'));
  } catch (e) {
    console.error(e);
    if (e.message === 'auth') { await Store.setLocal('syncPending', true); Drive.signIn(); }
    else toast(t('syncErr'));
  } finally { syncing = false; }
}
let lastSync = '';
const letter = () => C.deviceLetter(db.devices, device);

// Cobraments, anticips i comptador d'hores.
const paymentForm = d => form(t('addPayment'), [['amount', t('amount'), 'num', { required: true }], ['date', t('date'), 'date', { required: true }], ['method', t('method'), 'select', { options: ['cash', 'bizum', 'transfer', 'card'].map(m => [m, t(m)]) }]],
  { amount: (C.pending(d) / 100).toFixed(2).replace('.', ','), date: C.today(), method: 'transfer' }, async v => {
    const amount = C.cents(v.amount);
    if (amount <= 0 || amount > C.pending(d)) { toast(t('badNum')); return false; }
    const live = byId('docs', d.id);
    live.payments = [...(live.payments || []), { id: uid(), amount, date: v.date, method: v.method }];
    if (C.pending(live) <= 0) live.status = 'paid';
    if (await save()) { render(); if (live.status === 'paid') celebrate(t('gotPaid')); }
  });
const advanceForm = q => form(t('advance'), [['pct', t('advancePct'), 'num', { required: true }]], { pct: '30' }, v => {
  const pct = C.num(v.pct);
  if (!(pct > 0 && pct < 100)) { toast(t('badNum')); return false; }
  addDoc(newDoc('invoice', { clientId: q.clientId, isp: q.isp, irpf: q.irpf, advanceOf: q.id, lines: C.advanceLines(q, pct, t('advanceLine') + ' ' + pct + '% · ' + q.number) }));
});
// La factura final descompta els anticips ja facturats.
const finalLines = q => [...copyLines(q.lines), ...db.docs.filter(x => x.advanceOf === q.id && x.number && x.status !== 'rectified')
  .flatMap(a => a.lines.map(l => ({ ...l, desc: t('deduct') + ' ' + a.number, qty: String(-C.num(l.qty)) })))];
async function toggleTimer(j) {
  if (!j.timer) j.timer = Date.now();
  else {
    const hours = Math.max(0.25, Math.ceil((Date.now() - j.timer) / 900000) / 4);
    j.lines.push({ desc: t('labour'), qty: String(hours).replace('.', ','), price: db.settings.rate, vat: db.settings.vat });
    delete j.timer; if (j.status === 'pending') j.status = 'doing';
  }
  if (await save()) render();
}
async function importBackup(file) {
  const text = await file.text();
  if (!C.isSealed(text)) return restoreBackup(text);
  form(t('import'), [['p', t('pass'), 'password', { required: true }]], {}, async v => {
    let plain;
    try { plain = await C.unseal(text, v.p); } catch { toast(t('badPass')); return false; }
    await restoreBackup(plain);
  });
}

// PIN: tapa l'app a la pantalla. No xifra les dades guardades.
let pin = null, locked = false, hiddenAt = 0, afterUnlock = null;
const pinField = (k, label) => [k, label, 'password', { required: true }];
const validPin = p => /^\d{4,8}$/.test(p);
async function tryPin(value) {
  pin = await Store.getPin();
  if (!pin) return true;
  const wait = Math.ceil((pin.until - Date.now()) / 1000);
  if (wait > 0) { toast(t('wait') + ' ' + wait + ' s'); return false; }
  const good = await C.pinOk(value, pin);
  pin.fails = good ? 0 : pin.fails + 1;
  pin.until = !good && pin.fails >= 5 ? Date.now() + 30000 : 0;
  await Store.setPin(pin);
  if (!good) toast(t('badPin'));
  return good;
}
function lock() {
  if (!pin) return;
  locked = true;
  closeDialogs(); toastEl.hidden = true;
  const input = h('input', { type: 'password', name: 'pin', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'PIN', maxlength: '8' });
  let busy = false;
  $('#nav').replaceChildren(); $('#nav').hidden = true;
  $('#main').replaceChildren(h('form', { class: 'hero lock', onsubmit: async e => {
    e.preventDefault(); if (busy) return; busy = true;
    if (await tryPin(input.value)) { locked = false; $('#nav').hidden = false; db = await Store.load(); render(true); showUpdate(); afterUnlock?.(); afterUnlock = null; }
    else { input.value = ''; input.focus(); }
    busy = false;
  } }, h('img', { src: ICON, alt: '', class: 'lockicon' }), h('h1', {}, 'AlberClima'), h('p', {}, t('enterPin')), input, h('button', { type: 'submit', class: 'primary' }, t('unlock'))));
  input.focus();
}
function setPin() {
  const had = !!pin;
  form(t(had ? 'changePin' : 'addPin'), [...(had ? [pinField('old', t('oldPin'))] : []), pinField('p1', t('newPin')), pinField('p2', t('repeatPin'))], {}, async v => {
    if (had && !await tryPin(v.old)) return false;
    if (!validPin(v.p1)) { toast(t('pinRule')); return false; }
    if (v.p1 !== v.p2) { toast(t('noMatch')); return false; }
    pin = await C.pinRecord(v.p1); await Store.setPin(pin); render(); toast(t('pinSaved'));
  });
  $('dialog h2').after(h('p', { class: 'hint' }, t('pinHint')));
}
const removePin = () => form(t('removePin'), [pinField('old', t('oldPin'))], {}, async v => {
  if (!await tryPin(v.old)) return false;
  pin = null; await Store.setPin(null); render();
});

const views = {
  home() {
    const today = C.today(), active = db.jobs.filter(j => j.status !== 'done').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const late = active.filter(j => j.date && j.date < today), next = active.filter(j => !j.date || j.date >= today).slice(0, 8);
    const due = db.docs.filter(d => d.kind === 'invoice' && d.status === 'due');
    const rem = db.reminders.filter(r => r.date <= C.addDays(today, 30)).sort((a, b) => a.date.localeCompare(b.date));
    const stale = (db.clients.length || db.docs.length) && (!db.settings.lastBackup || C.addDays(db.settings.lastBackup, 7) <= today);
    // Panell: facturat (base) i despeses dels últims sis mesos, cobrament de l'any i clients.
    const sales = db.docs.filter(d => C.isSale(d) && d.number), year = today.slice(0, 4);
    const months = [5, 4, 3, 2, 1, 0].map(i => {
      const key = C.addMonths(today.slice(0, 8) + '01', -i).slice(0, 7);
      return { key, sum: sales.filter(d => d.date.startsWith(key)).reduce((s, d) => s + C.totals(d).base, 0), exp: db.expenses.filter(e => e.date.startsWith(key)).reduce((s, e) => s + C.netOf(e), 0) };
    });
    const max = Math.max(1, ...months.flatMap(m => [m.sum, m.exp]));
    const month = key => new Date(key + '-15T12:00').toLocaleDateString(db.settings.lang + '-ES', { month: 'short' }).replace(/^de |\.$/g, '');
    const css = (el, props) => { for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v); return el; };
    const bar = v => css(h('i'), { height: Math.max(0, v / max * 100) + '%' });
    const invoices = db.docs.filter(d => d.kind === 'invoice' && d.number && d.status !== 'rectified' && d.date.startsWith(year));
    const billed = invoices.reduce((s, d) => s + C.totals(d).total, 0), open_ = invoices.reduce((s, d) => s + C.pending(d), 0);
    const pct = billed ? Math.round((billed - open_) / billed * 100) : 0;
    const by = new Map();
    for (const d of sales) if (d.date.startsWith(year)) by.set(d.clientId, (by.get(d.clientId) || 0) + C.totals(d).base);
    const top = [...by].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), all = [...by].reduce((s, x) => s + Math.max(0, x[1]), 0);
    const tones = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];
    let at = 0;
    const slices = top.map((x, i) => { const from = at; at += x[1] / all * 100; return tones[i] + ' ' + from + '% ' + at + '%'; });
    if (at < 100) slices.push('var(--line) ' + at + '% 100%');
    const monday = C.addDays(today, -((new Date(today + 'T12:00').getDay() + 6) % 7));
    const week = [0, 1, 2, 3, 4, 5, 6].map(i => C.addDays(monday, i));
    const card = (cls, title, ...kids) => h('section', { class: 'card ' + cls }, h('h2', {}, title), ...kids);
    const stat = (href, value, label, name) => h('a', { href }, h('i', {}, icon(name)), h('b', {}, value), h('span', {}, label));
    const first = next[0], owed = due.reduce((s, d) => s + C.pending(d), 0), over = due.filter(d => stateOf(d) === 'overdue').reduce((s, d) => s + C.pending(d), 0);
    const quick = h('div', { class: 'quick' },
      tile('jobs', t('job'), () => editJob()), tile('quote', t('quote'), () => addDoc(newDoc('quote'))),
      tile('invoice', t('invoice'), () => addDoc(newDoc('invoice'))), tile('person', t('client'), () => editClient()));
    return [
      !db.settings.nif && !db.docs.length ? [h('h2', {}, t('start')), h('div', { class: 'list steps' },
        row('1. ' + t('start1'), t('start1s'), '›', '#settings', null, lead(icon('settings'))),
        row('2. ' + t('start2'), t('start2s'), db.clients.length ? '✓' : '›', null, () => editClient(), lead(icon('person'))),
        row('3. ' + t('start3'), t('start3s'), db.jobs.length ? '✓' : '›', null, () => editJob(), lead(icon('jobs'))))] : null,
      h('div', { class: 'dash' },
        h('section', { class: first ? 'hero' : 'hero solo' },
          h('div', { class: 'herotop' }, h('img', { src: ICON, alt: '' }),
            h('div', {}, h('small', {}, new Date().toLocaleDateString(db.settings.lang + '-ES', { weekday: 'long', day: 'numeric', month: 'long' })),
              h('h1', {}, db.settings.name || 'AlberClima'))),
          Drive.clientId() ? h('button', { type: 'button', class: 'syncbtn', onclick: syncNow }, t('syncNow')) : null,
          h('div', { class: 'heroRow' },
            h('div', {}, h('small', {}, t('unpaidInv')), countUp(h('div', { class: 'big' }, C.eur(owed)), owed),
              over ? h('a', { class: 'late', href: '#docs', onclick: () => { ui.tab = 'invoice'; ui.filter = 'overdue'; } }, t('f_overdue') + ': ' + C.eur(over)) : null),
            h('div', { class: 'gota', title: t('collected') + ' ' + year }, drop(pct), h('span', {}, h('b', {}, pct + '%'), ' ' + t('collected'))))),
        first ? h('section', { class: 'nextjob k-' + C.jobKind(first) },
          h('div', { class: 'bigart' }, art(C.jobKind(first) === 'altres' ? 'jobs' : C.jobKind(first))),
          h('a', { href: '#jobs/' + first.id }, h('small', {}, t('nextJob')), h('strong', {}, [relDay(first.date), first.time].filter(Boolean).join(', ')), h('b', {}, first.title), h('span', {}, cname(first.clientId)), h('span', {}, first.address || byId('clients', first.clientId)?.address || '')),
          h('div', { class: 'actions' }, callLink(byId('clients', first.clientId)), (first.address || byId('clients', first.clientId)?.address) && mapLink(first.address || byId('clients', first.clientId).address), btn(t('finish'), () => finishJob(first), 'primary'))) : null,
        quick,
        card('week', t('agenda'),
          h('div', { class: 'days' }, week.map(d => h('a', { href: '#agenda', class: (d === today ? 'now' : '') + (active.some(j => j.date === d) ? ' busy' : '') }, h('small', {}, new Date(d + 'T12:00').toLocaleDateString(db.settings.lang + '-ES', { weekday: 'narrow' })), h('b', {}, String(+d.slice(8)))))),
          next.length > 1 ? list(next.slice(1, 4).map(jobRow)) : !first ? list([]) : null),
        h('div', { class: 'stats' },
          stat('#clients', String(db.clients.length), t('clients'), 'clients'),
          stat('#jobs', String(active.length), t('openJobs'), 'jobs'),
          stat('#summary', C.eur(months[5].sum), t('monthSales'), 'summary'),
          stat('#expenses', C.eur(months[5].exp), t('monthExpenses'), 'expenses')),
        card('revenue', t('sales6'),
          h('p', { class: 'key' }, h('span', {}, h('i'), t('sales')), h('span', {}, h('i'), t('spent'))),
          h('div', { class: 'chart' }, months.map(m => h('div', { title: C.eur(m.sum) + ' / ' + C.eur(m.exp) }, h('span', {}, m.sum ? Math.round(m.sum / 100) + ' €' : ''), h('div', {}, bar(m.sum), bar(m.exp)), month(m.key))))),
        card('share', t('byClient') + ' ' + year,
          top.length ? h('div', { class: 'shareRow' },
            css(h('div', { class: 'donut' }, h('span', {}, C.eur(all))), { background: 'conic-gradient(' + slices.join(',') + ')' }),
            h('div', { class: 'ranks' }, top.map(([id, v], i) => h('a', { href: '#clients/' + id }, h('span', {}, cname(id) || '—'), h('b', {}, C.eur(v)), css(h('i'), { width: v / top[0][1] * 100 + '%', background: tones[i] }))))) : list([]))),
      stale ? h('div', { class: 'warn' }, icon('warn'), h('span', {}, t('backupWarn')), btn(t('export'), exportBackup)) : null,
      !db.settings.nif && db.docs.length ? h('a', { class: 'warn', href: '#settings' }, icon('settings'), h('span', {}, t('e_company'))) : null,
      late.length ? [h('h2', {}, t('late')), longList(late, jobRow, 20)] : null,
      h('h2', {}, t('unpaidInv')), longList(due, docRow, 20),
      h('h2', {}, t('nextRem')), list(rem.map(remRow))];
  },
  clients(id) {
    const c = id && byId('clients', id);
    if (c) return [header(c.name, btn(t('edit'), () => editClient(c))), h('p', { class: 'pre' }, [c.nif, c.address, c.phone, c.email, c.notes].filter(Boolean).join('\n')), contact(c),
      h('div', { class: 'sum' }, h('span', {}, t('unpaidInv')), h('b', {}, C.eur(db.docs.filter(d => d.clientId === id && d.kind === 'invoice' && d.status === 'due').reduce((s, d) => s + C.pending(d), 0)))),
      h('h2', {}, t('jobs')), longList(db.jobs.filter(j => j.clientId === id), jobRow),
      h('h2', {}, t('docs')), longList(db.docs.filter(d => d.clientId === id), docRow)];
    return [header(t('clients'), btn('+ ' + t('new'), () => editClient(), 'primary')),
      searchList([...db.clients].sort((a, b) => a.name.localeCompare(b.name)), c => [c.name, c.phone, c.address, c.nif].join(' '), c => row(c.name, c.address || '', c.phone || '', '#clients/' + c.id, null, lead(initials(c.name), 'person')))];
  },
  jobs(id) {
    const j = id && byId('jobs', id);
    if (!j) return [header(t('jobs'), btn('+ ' + t('new'), () => editJob(), 'primary')),
      searchList([...db.jobs].sort((a, b) => b.date.localeCompare(a.date)), j => [j.title, cname(j.clientId), j.address, j.notes].join(' '), jobRow)];
    const c = byId('clients', j.clientId);
    return [header(j.title, btn(t('edit'), () => editJob(j)), j.status !== 'done' && btn(t('finish'), () => finishJob(j), 'primary')),
      h('p', { class: 'jobline' }, kindArt(j), h('span', {}, badge(j.status), ' ', [C.fdate(j.date), j.time, cname(j.clientId), j.address].filter(Boolean).join(' · '))), j.notes ? h('p', { class: 'pre' }, j.notes) : null,
      contact(c), j.address ? h('div', { class: 'actions' }, mapLink(j.address)) : null,
      h('div', { class: 'actions' }, btn(j.timer ? t('timerStop') + ' · ' + new Date(j.timer).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : t('timerStart'), () => toggleTimer(j), j.timer ? 'primary' : '')),
      h('h2', {}, t('work')), linesEditor(j, false),
      h('div', { class: 'actions' },
        btn(t('toInvoice'), () => {
          const prev = db.docs.find(x => x.jobId === j.id && x.kind === 'invoice' && x.status !== 'rectified');
          if (prev) return go('#docs/' + prev.id);
          addDoc(newDoc('invoice', { clientId: j.clientId, lines: copyLines(j.lines), opDate: j.date, jobId: j.id }));
        }, 'primary'),
        btn('+ ' + t('quote'), () => addDoc(newDoc('quote', { clientId: j.clientId, lines: copyLines(j.lines), jobId: j.id })))),
      h('h2', {}, t('photos')), h('div', { class: 'photos' }, j.photos.map(p => photoView(p, async () => {
        if (!confirm(t('confirmDel'))) return;
        j.photos = j.photos.filter(x => x !== p); if (await save()) { await Store.delPhoto(p); render(); }
      }))),
      fileButton(t('addPhoto'), async f => { const pid = uid(); await Store.putPhoto(pid, await shrink(f)); byId('jobs', j.id).photos.push(pid); if (await save()) render(); else await Store.delPhoto(pid); }, 'image/*', true)];
  },
  docs(id) {
    const d = id && byId('docs', id);
    if (!d) {
      const other = ui.tab !== 'invoice';
      return [header(t('docs'), btn('+ ' + t(ui.tab), () => addDoc(newDoc(ui.tab)), 'primary')),
        h('div', { class: 'tabs' }, ['invoice', 'quote', 'delivery'].map(k => btn(t({ invoice: 'invoices', quote: 'quotes', delivery: 'deliveries' }[k]), () => { ui.tab = k; render(); }, ui.tab === k ? 'on' : ''))),
        docList(db.docs.filter(d => (ui.tab === 'invoice' ? C.isSale(d) : d.kind === ui.tab)).reverse(), other)];
    }
    const locked = !!d.number, set = (k, v) => { d[k] = v; save().then(ok => ok && render()); };
    // Els camps no redibuixen la pantalla: es perdria el focus i el toc al botó següent.
    const lines = linesEditor(d, locked), put = (k, v) => { d[k] = v; lines.repaint(); save(); };
    const input = (k, label, type) => h('label', {}, label, h('input', { type, name: k, value: d[k] || '', disabled: locked, inputmode: k === 'irpf' ? 'decimal' : null, onchange: e => {
      if (k === 'irpf' && e.target.value.trim() && !pctOk(e.target.value)) { toast(t('badNum')); e.target.value = d.irpf || ''; return; }
      put(k, e.target.value.trim());
    } }));
    const actions = [btn(t('pdf'), () => { const f = pdfOf(d); download(f.name, f, f.type); }), btn(t('share'), () => sharePdf(d))];
    if (!locked) actions.unshift(btn(t('issue'), async () => {
      const missing = C.missingAdvances(d, db);
      if (!confirm((missing.length ? t('missingAdv') + ' ' + missing.join(', ') + '.\n\n' : '') + t('confirmIssue'))) return;
      const err = C.issue(d, db, C.today(), letter());
      if (err) return toast(t('e_' + err));
      if (await save()) render();
    }, 'primary'));
    if (d.kind === 'quote' && locked && d.status !== 'invoiced') actions.push(
      btn(t('accept'), () => set('status', 'accepted')), btn(t('reject'), () => set('status', 'rejected')),
      btn(t('toInvoice'), () => {
        const prev = db.docs.find(x => x.quoteId === d.id && x.status !== 'rectified');
        if (prev) return go('#docs/' + prev.id);
        addDoc(newDoc('invoice', { clientId: d.clientId, lines: finalLines(d), isp: d.isp, irpf: d.irpf, quoteId: d.id }));
      }, 'primary'), btn(t('advance'), () => advanceForm(d)));
    if (d.kind === 'delivery' && locked && d.status !== 'invoiced') actions.push(btn(t('toInvoice'), () => {
      const prev = db.docs.find(x => x.quoteId === d.id && x.status !== 'rectified');
      if (prev) return go('#docs/' + prev.id);
      addDoc(newDoc('invoice', { clientId: d.clientId, lines: copyLines(d.lines), isp: d.isp, irpf: d.irpf, quoteId: d.id, opDate: d.date }));
    }, 'primary'));
    if (d.kind === 'invoice' && locked && d.status !== 'rectified') actions.push(btn(d.repeat ? t('repeatStop') + ' · ' + C.fdate(d.repeat.next) : t('repeatInv'), () => {
      if (d.repeat) { delete d.repeat; return save().then(() => render()); }
      form(t('repeatInv'), [['every', t('everyMonths'), 'num', { required: true }]], { every: '1' }, async v => {
        const every = Math.round(C.num(v.every));
        if (!(every > 0 && every <= 24)) { toast(t('badNum')); return false; }
        const live = byId('docs', d.id);
        live.repeat = { every, next: C.addMonths(C.today(), every), day: +C.today().slice(8) };
        if (await save()) render();
      });
    }));
    if (d.kind === 'invoice' && locked && d.status !== 'rectified') actions.push(
      d.status === 'due' ? [btn(t('addPayment'), () => paymentForm(d), 'primary'), btn(t('paid'), () => { d.payments = [...(d.payments || []), { id: uid(), amount: C.pending(d), date: C.today(), method: 'transfer' }]; d.status = 'paid'; save().then(ok => { if (ok) { render(); celebrate(t('gotPaid')); } }); })]
        : btn(t('unpaid'), () => { if (!confirm(t('confirmUnpaid'))) return; d.payments = []; set('status', 'due'); }),
      btn(t('rectify'), () => {
        const prev = db.docs.find(x => x.rectifiesId === d.id);
        if (prev) return go('#docs/' + prev.id);
        form(t('rect'), [['reason', t('reason'), 'area', { required: true }]], {}, v => {
          addDoc(newDoc('rect', { clientId: d.clientId, lines: copyLines(d.lines, -1), isp: d.isp, irpf: d.irpf, rectifies: d.number + ' (' + C.fdate(d.date) + ')', rectifiesId: d.id, rectReason: v.reason }));
        });
      }));
    actions.push(btn(t('duplicate'), () => addDoc(newDoc(d.kind === 'rect' ? 'invoice' : d.kind, { clientId: d.clientId, lines: copyLines(d.lines, d.kind === 'rect' ? -1 : 1), isp: d.isp, irpf: d.irpf }))));
    if (!locked) actions.push(btn(t('del'), async () => { if (confirm(t('confirmDel'))) { location.hash = '#docs'; await remove('docs', d.id); } }, 'danger'));
    const foot = h('div', { class: 'actions' }, d.kind === 'quote' && locked && d.status !== 'invoiced' && !d.signature ? btn(t('sign'), () => signaturePad(sig => { const live = byId('docs', d.id); live.signature = sig; live.signedAt = C.today(); if (live.status === 'sent') live.status = 'accepted'; save().then(() => render()); })) : null,actions), total = C.totals(d).total;
    const share = d.status === 'paid' ? 100 : total > 0 ? Math.min(100, Math.floor((total - C.pending(d)) / total * 100)) : 0;
    return [header(t(d.kind) + ' ' + (d.number || '· ' + t('draft'))), !locked ? h('p', {}, badge('draft')) : h('section', { class: 'docsum' }, h('div', {}, badge(stateOf(d)), h('strong', {}, C.eur(C.totals(d).total)), h('b', {}, d.client.name),
        h('span', {}, C.fdate(d.date) + (d.kind === 'invoice' && d.status === 'due' ? ' · ' + t('dueDate') + ' ' + C.fdate(C.dueOf(d, db.settings.payDays)) : ''))),
        d.kind === 'invoice' && d.status !== 'rectified' ? h('div', { class: 'gota' }, drop(share), h('span', {}, h('b', {}, share + '%'), ' ' + t('collected'))) : null),
      locked ? foot : null,
      locked && d.kind === 'invoice' && d.status === 'due' ? dunning(d) : null,
      !locked ? h('div', { class: 'grid' }, h('label', {}, t('client'), h('select', { name: 'clientId', onchange: e => put('clientId', e.target.value) }, clientOptions().map(([v, l]) => h('option', { value: v, selected: v === d.clientId }, l)))),
        btn('+ ' + t('client'), () => editClient({}, () => { const live = byId('docs', d.id); if (live) live.clientId = db.clients.at(-1).id; save().then(() => render()); })),
        d.kind === 'quote' ? input('validUntil', t('validUntil'), 'date') : [input('opDate', t('opDate'), 'date'), d.kind === 'invoice' ? input('dueDate', t('dueDate'), 'date') : null],
        input('irpf', t('irpf'), 'text'),
        h('label', { class: 'check' }, t('isp'), h('input', { type: 'checkbox', checked: d.isp, onchange: e => put('isp', e.target.checked) }))) : null,
      locked ? null : h('p', { class: 'hint' }, t('taxHint')),
      lines,
      d.payments?.length ? [h('h2', {}, t('payments') + ' · ' + t('left') + ' ' + C.eur(C.pending(d))), h('div', { class: 'list' }, d.payments.map(p =>
        row(C.eur(p.amount), C.fdate(p.date) + ' · ' + t(p.method), '✕', null, () => { if (confirm(t('confirmDel'))) { d.payments = d.payments.filter(x => x.id !== p.id); set('status', 'due'); } }, lead(icon('expenses')))))] : null,
      h('label', {}, t('notes'), h('textarea', { rows: '3', value: d.notes || '', disabled: locked, onchange: e => put('notes', e.target.value) })),
      d.signature ? h('p', {}, '✓ ' + t('signed') + ' ' + C.fdate(d.signedAt)) : null,
      locked ? null : foot];
  },
  agenda() {
    const open = db.jobs.filter(j => j.status !== 'done').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const days = [...new Set(open.map(j => j.date))];
    return [header(t('agenda'), btn('+ ' + t('job'), () => editJob(), 'primary')),
      days.length ? days.map(d => [h('h2', {}, d ? new Date(d + 'T12:00').toLocaleDateString(db.settings.lang + '-ES', { weekday: 'long', day: 'numeric', month: 'long' }) : '—'), list(open.filter(j => j.date === d).map(jobRow))]) : list([])];
  },
  items: () => [header(t('items'), btn('+ ' + t('new'), () => editItem(), 'primary')),
    searchList([...db.items].sort((a, b) => a.name.localeCompare(b.name)), i => i.name, i => row(i.name, i.unit + ' · IVA ' + i.vat + '%', C.eur(i.price), null, () => editItem(i), lead(icon('items'))))],
  expenses: () => [header(t('expenses'), btn('+ ' + t('new'), () => editExpense(), 'primary')),
    searchList([...db.expenses].sort((a, b) => b.date.localeCompare(a.date)), e => e.concept + ' ' + (e.supplier || ''), e => row(e.concept, C.fdate(e.date) + ' · ' + (e.supplier || ''), [C.eur(e.total), e.photo ? ' 📎' : ''], null, () => editExpense(e), lead(icon('expenses'))))],
  reminders: () => [header(t('reminders'), btn('+ ' + t('new'), () => editReminder(), 'primary')), list([...db.reminders].sort((a, b) => a.date.localeCompare(b.date)).map(remRow))],
  summary() {
    const q = C.quarter(db, ui.year, ui.qt);
    const sel = (key, opts) => h('select', { 'aria-label': key, onchange: e => { ui[key] = +e.target.value; render(); } }, opts.map(([v, l]) => h('option', { value: v, selected: v === ui[key] }, l)));
    const inQ = d => d && +d.slice(0, 4) === ui.year && Math.ceil(+d.slice(5, 7) / 3) === ui.qt;
    const n = c => (c / 100).toFixed(2).replace('.', ',');
    return [header(t('summary')), h('div', { class: 'actions' }, sel('year', [0, 1, 2, 3, 4, 5].map(i => { const y = new Date().getFullYear() - i; return [y, y]; })), sel('qt', [1, 2, 3, 4].map(i => [i, t('quarter') + ' ' + i]))),
      h('div', { class: 'totals wide' }, [['sales', q.base], ['vatOut', q.vat], ['irpfW', q.irpf], ['spent', q.exBase], ['vatIn', q.exVat], ['vatDue', q.vatDue], ['profit', q.profit]].map(([k, v]) => h('div', {}, h('span', {}, t(k)), h('b', {}, C.eur(v))))),
      q.rates.length ? [h('h2', {}, t('byRate')), h('div', { class: 'totals wide' }, q.rates.map(r => h('div', {}, h('span', {}, 'IVA ' + r.rate + '% · ' + t('base') + ' ' + C.eur(r.base)), h('b', {}, C.eur(r.tax)))))] : null,
      h('p', { class: 'hint' }, t('estimate')),
      btn(t('csv'), () => {
        const rows = [['Tipus', 'Numero', 'Data', 'Nom', 'NIF', 'Concepte', 'Base', 'IVA', 'IRPF', 'Total', 'Pendent', 'Detall IVA']];
        for (const d of db.docs) if (C.isSale(d) && d.number && inQ(d.date)) { const x = C.totals(d); rows.push(['Factura', d.number, C.fdate(d.date), d.client.name, d.client.nif, d.lines.map(l => l.desc).join(' / '), n(x.base), n(x.vat), n(x.irpf), n(x.total), n(d.status === 'rectified' || d.kind === 'rect' ? 0 : C.pending(d)), x.vats.map(r => r.rate + '%: ' + n(r.base) + ' + ' + n(r.tax)).join(' | ')]); }
        for (const e of db.expenses) if (inQ(e.date)) { const b = C.netOf(e); rows.push(['Despesa', '', C.fdate(e.date), e.supplier, '', e.concept, n(b), n(e.total - b), '', n(e.total), '', e.vat + '%: ' + n(b) + ' + ' + n(e.total - b)]); }
        download(`alberclima-${ui.year}-T${ui.qt}.csv`, C.csv(rows), 'text/csv;charset=utf-8');
      }, 'primary')];
  },
  more: () => [header(t('more')), list(['agenda', 'items', 'expenses', 'reminders', 'summary', 'settings'].map(k => row(t(k), '', '›', '#' + k, null, lead(icon(k)))))],
  settings() {
    const s = db.settings;
    const field = (k, label, type = 'text') => h('label', {}, label, h(type === 'area' ? 'textarea' : 'input', {
      name: k, type: type === 'area' ? null : 'text', inputmode: type === 'num' ? 'decimal' : null,
      value: k === 'rate' ? String(s.rate / 100).replace('.', ',') : String(s[k] ?? ''),
      onchange: e => {
        let v = e.target.value.trim();
        if (type === 'num') { if (!(C.num(v) >= 0) || (k === 'vat' && !pctOk(v))) { toast(t('badNum')); e.target.value = k === 'rate' ? String(s.rate / 100).replace('.', ',') : s[k]; return; } v = k === 'rate' ? C.cents(v) : C.num(v); }
        if (k.endsWith('Prefix')) v = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        s[k] = v;
        if (new Set([s.invPrefix || 'F', s.quotePrefix || 'P', s.rectPrefix || 'R', 'A']).size < 4) { s.invPrefix = 'F'; s.quotePrefix = 'P'; s.rectPrefix = 'R'; toast(t('samePrefix')); render(); }
        if (k === 'nif') checkIds(v); if (k === 'iban') checkIds('', v);
        save();
      } }));
    return [header(t('settings')),
      h('label', {}, t('theme'), h('select', { name: 'theme', onchange: e => { s.theme = e.target.value; save().then(() => render()); } }, ['dark', 'light'].map(v => h('option', { value: v, selected: v === (s.theme === 'light' ? 'light' : 'dark') }, t(v))))),
      h('p', { class: 'label' }, t('color')),
      h('div', { class: 'swatches', role: 'group', 'aria-label': t('color') }, COLORS.map(c => h('button', { type: 'button', class: 'swatch' + (colorOf(s) === c ? ' on' : ''), 'data-color': c, title: t('col_' + c), 'aria-label': t('col_' + c), 'aria-pressed': String(colorOf(s) === c), onclick: () => { s.color = c; save().then(() => render()); } }, colorOf(s) === c ? '✓' : ''))),
      h('label', {}, t('language'), h('select', { name: 'lang', onchange: e => { s.lang = e.target.value; save().then(() => render()); } }, [['ca', 'Català'], ['es', 'Castellano']].map(([v, l]) => h('option', { value: v, selected: v === s.lang }, l)))),
      Drive.clientId() ? [h('h2', {}, t('sync')), h('p', { class: 'hint' }, t('syncHint') + (lastSync ? ' ' + t('lastSync') + ': ' + lastSync : '') + (db.devices.length > 1 && letter() ? ' · ' + t('series') + ' ' + letter() : '')),
      h('div', { class: 'actions' }, btn(t('syncNow'), syncNow, 'primary'))] : null,
      h('h2', {}, t('logo')), s.logo ? h('img', { class: 'logo', src: s.logo.data, alt: '' }) : null,
      h('div', { class: 'actions' }, fileButton(t('pickLogo'), setLogo), s.logo ? btn(t('del'), () => { s.logo = null; save().then(() => render()); }, 'danger') : null),
      h('h2', {}, t('company')), field('name', t('name')), field('nif', t('nif')), field('address', t('address'), 'area'), field('phone', t('phone')), field('email', t('email')), field('iban', t('iban')), field('reg', t('reg')),
      h('h2', {}, t('docs')), field('rate', t('rate'), 'num'), field('vat', t('defVat'), 'num'), field('validity', t('validity'), 'num'), field('payDays', t('payDays'), 'num'), field('payLink', t('payLink')), field('invPrefix', t('invPrefix')), field('quotePrefix', t('quotePrefix')), field('rectPrefix', t('rectPrefix')), field('terms', t('terms'), 'area'),
      h('h2', {}, t('security')), h('p', { class: 'hint' }, t('pinHint')),
      h('div', { class: 'actions' }, pin ? [btn(t('lockNow'), lock, 'primary'), btn(t('changePin'), setPin), btn(t('removePin'), removePin, 'danger')] : btn(t('addPin'), setPin, 'primary')),
      h('h2', {}, t('backup')), h('p', { class: 'hint' }, t('backupWarn') + ' ' + t('oneDevice')),
      h('div', { class: 'actions' }, btn(t('export'), exportBackup, 'primary'), fileButton(t('import'), importBackup, '.json,application/json'))];
  }
};

// enter: s'hi arriba de nou, i llavors hi ha animació; en desar, no.
function render(enter) {
  enter = enter === true;
  if (locked) return;
  const [name, id] = location.hash.slice(1).split('/');
  const view = Object.hasOwn(views, name) ? name : 'home';
  document.documentElement.lang = db.settings.lang;
  document.body.classList.toggle('light', db.settings.theme === 'light');
  document.body.classList.toggle('dk', db.settings.theme !== 'light');
  document.body.dataset.color = colorOf(db.settings);
  document.body.classList.toggle('home', view === 'home');
  const tone = getComputedStyle(document.body).getPropertyValue('--a').trim();
  $('meta[name=theme-color]').content = tone; document.documentElement.style.background = tone;
  const top = ['home', 'clients', 'jobs', 'docs'].includes(view) ? view : 'more';
  // La barra es conserva entre pantalles perquè l'indicador llisqui d'un botó a l'altre.
  const nav = $('#nav'), tabs = ['home', 'clients', 'jobs', 'docs', 'more'];
  if (nav.dataset.lang !== db.settings.lang || !nav.children.length) {
    nav.dataset.lang = db.settings.lang;
    nav.replaceChildren(h('div', { class: 'brand' }, h('img', { src: ICON, alt: '' }), 'AlberClima'), h('span', { class: 'pill', 'aria-hidden': 'true' }), ...tabs.map(k => h('a', { href: '#' + k }, h('i', {}, icon(k)), t(k))));
  }
  nav.style.setProperty('--i', tabs.indexOf(top));
  nav.querySelectorAll('a').forEach((a, i) => { const on = tabs[i] === top; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  current = view; entering = enter;
  $('#main').replaceChildren(h('div', { class: enter ? 'enter' : null }, views[view](id)));
  entering = false;
  document.title = (view === 'home' ? '' : $('#main h1').textContent + ' · ') + 'AlberClima';
}

try {
  db = await Store.load();
  if (!db) { db = C.empty(); if (/^es\b/i.test(navigator.language)) db.settings.lang = 'es'; await Store.save(db); db = await Store.load(); }
  pin = await Store.getPin();
  device = await Store.getLocal('device');
  if (!device) { device = uid(); await Store.setLocal('device', device); }
  lastSync = await Store.getLocal('lastSync') || '';
} catch (e) {
  $('#main').textContent = 'No es poden desar dades en aquest navegador (mode privat?). / No se pueden guardar datos en este navegador (¿modo privado?).';
  return;
}
addEventListener('hashchange', () => { closeDialogs(); render(true); $('#main').focus({ preventScroll: true }); scrollTo(0, 0); });
// Torna a demanar el PIN després de 5 minuts fora de l'app.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) hiddenAt = Date.now();
  else try {
    if (hiddenAt && Date.now() - hiddenAt > 300000) { lock(); if (!locked) { pin = await Store.getPin(); lock(); } }
    // Una altra pestanya pot haver desat: agafa-ho abans que l'usuari toqui res.
    if (!locked && !$('dialog')) await inOrder(async () => { const now = await Store.load(); if (now.rev !== db.rev) { db = now; render(); } });
  } catch (e) { console.error(e); }
});
addEventListener('app-update', () => { updateReady = true; if (!$('dialog')) showUpdate(); });
for (const ev of ['error', 'unhandledrejection']) addEventListener(ev, () => { if (!locked) toast(t('oops')); });
const back = Drive.takeToken();
const made = C.recurring(db, C.today());
if (made) save().then(ok => { if (ok && !locked) { render(); toast(t('madeDrafts').replace('{n}', made)); } });
const resume = async () => { if (await Store.getLocal('syncPending')) { await Store.setLocal('syncPending', null); if (back) syncNow(); else toast(t('syncErr')); } };
if (pin) { afterUnlock = resume; lock(); } else { render(true); resume(); }
navigator.storage?.persist?.();
if (window.updateReady) dispatchEvent(new Event('app-update'));
})();
