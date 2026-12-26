const test = require('node:test'), assert = require('node:assert');
const C = require('../core.js'), P = require('../pdf.js');
const db = () => { const d = C.empty(); Object.assign(d.settings, { name: 'Jordi', nif: '1', address: 'x' });
  d.clients.push({ id: 'c', name: 'A', nif: '2', address: 'y' }); return d; };
const inv = (x = {}) => ({ id: Math.random() + '', kind: 'invoice', clientId: 'c', lines: [{ desc: 'a', qty: '1', price: 1000, vat: 21 }], ...x });
test('números amb format local i brossa', () => {
  assert.equal(C.cents('1.234,56'), 123456); assert.equal(C.cents('12.5'), 1250);
  assert.equal(C.cents('1.234.567'), 123456700); assert.equal(C.cents('abc'), 0);
  assert.equal(C.cents('1,005'), 101); assert.equal(C.eur(-5), '-0,05 €'); assert.equal(C.eur(123456789), '1.234.567,89 €');
});
test('IVA per tipus, descompte, IRPF, ISP, rectificació', () => {
  const d = { irpf: 15, lines: [{ qty: '3', price: 333, vat: 21 }, { qty: '1', price: 10000, vat: 10, disc: 50 }] };
  const t = C.totals(d);
  assert.deepEqual([t.base, t.vat, t.irpf, t.total], [5999, 710, 900, 5809]);
  assert.equal(C.totals({ ...d, isp: true, irpf: 0 }).total, 5999);
  const neg = C.totals({ irpf: 15, lines: d.lines.map(l => ({ ...l, qty: '-' + l.qty })) });
  assert.equal(neg.total, -t.total);
});
test('numeració, dates i validacions', () => {
  const d = db();
  const a = inv(); d.docs.push(a); assert.equal(C.issue(a, d, '2027-03-02'), null); assert.equal(a.number, 'F2027-0001');
  assert.equal(C.issue(a, d, '2027-03-02'), 'already');
  const b = inv(); d.docs.push(b); assert.equal(C.issue(b, d, '2027-03-01'), 'date'); assert.equal(b.number, undefined);
  assert.equal(C.issue(b, d, '2028-01-01'), null); assert.equal(b.number, 'F2028-0001');
  assert.equal(C.issue(inv({ lines: [] }), d, '2028-01-01'), 'lines');
  assert.equal(C.issue(inv({ clientId: 'z' }), d, '2028-01-01'), 'client');
  d.settings.nif = ''; assert.equal(C.issue(inv(), d, '2028-02-01'), 'company');
  assert.equal(C.issue(inv({ kind: 'quote' }), d, '2028-02-01'), null);
});
test('dates límit', () => {
  assert.equal(C.addMonths('2027-01-31', 1), '2027-02-28'); assert.equal(C.addDays('2027-12-31', 1), '2028-01-01');
});
test('trimestre amb despeses', () => {
  const d = db(); const a = inv(); d.docs.push(a); C.issue(a, d, '2027-03-31');
  d.expenses.push({ id: 'e', date: '2027-01-01', total: 605, vat: 21 });
  const q = C.quarter(d, 2027, 1); assert.deepEqual([q.vat, q.exVat, q.vatDue, q.profit], [210, 105, 105, 500]);
  assert.equal(C.quarter(d, 2027, 2).base, 0);
});
test('CSV i còpies', () => {
  assert.match(C.csv([['=1+1', 'a;b', '-5,00']]), /'=1\+1;"a;b";-5,00/);
  assert.throws(() => C.parseBackup('{}')); assert.throws(() => C.parseBackup('no'));
  assert.throws(() => C.parseBackup(JSON.stringify({ app: 'lampista', db: { v: 1, clients: [null] } })));
  const ok = C.parseBackup(JSON.stringify({ app: 'lampista', db: db(), photos: { p: 'javascript:1', q: 'data:image/jpeg;base64,AA' } }));
  assert.equal(ok.db.clients.length, 1); assert.equal(ok.photos.length, 1);
});
test('PDF llarg amb accents i paraules enormes', () => {
  const d = inv({ date: '2027-01-01', lines: Array.from({ length: 80 }, () => ({ desc: 'Instal·lació d’aixetes ' + 'x'.repeat(200), qty: '1', price: 100, vat: 21 })) });
  const s = Buffer.from(P.document(d, C.totals(d), { title: 'Factura' }, C)).toString('latin1');
  assert.ok(s.startsWith('%PDF') && s.endsWith('%%EOF'));
  assert.ok(+s.match(/\/Count (\d+)/)[1] > 3);
});
test('còpia xifrada i PIN', async () => {
  const s = await C.seal('secret Núria €', 'contrasenya1');
  assert.ok(C.isSealed(s) && !s.includes('secret') && !C.isSealed('{}') && !C.isSealed('x'));
  assert.equal(await C.unseal(s, 'contrasenya1'), 'secret Núria €');
  await assert.rejects(C.unseal(s, 'contrasenya2'));
  const big = 'a'.repeat(3e6); assert.equal(await C.unseal(await C.seal(big, 'p'), 'p'), big);
  const r = await C.pinRecord('1234');
  assert.ok(await C.pinOk('1234', r) && !await C.pinOk('1235', r));
});
test('combinar dos aparells', () => {
  const base = db(); base.docs.push(inv({ id: 'f', number: 'F2027-0001', date: '2027-01-01', status: 'due' })); base.jobs.push({ id: 'j', title: 'x', photos: ['p1'], lines: [] });
  const copy = () => JSON.parse(JSON.stringify(base));
  const a = copy(), b = copy();
  a.clients.push({ id: 'n1', name: 'Mòbil' }); a.jobs[0].photos = []; a.settings.name = 'Nou nom'; C.stamp(base, a, 100);
  b.clients.push({ id: 'n2', name: 'PC' }); b.docs[0].payments = [{ id: 'q', amount: 500 }]; b.settings.phone = '9'; C.stamp(base, b, 200);
  for (const m of [C.merge(a, b), C.merge(b, a)]) {
    assert.equal(m.clients.length, 3); assert.deepEqual(m.jobs[0].photos, []);
    assert.equal(m.settings.name, 'Nou nom'); assert.equal(m.settings.phone, '9'); assert.equal(C.pending(m.docs[0]), 1210 - 500);
  }
  const before = JSON.parse(JSON.stringify(a)); a.clients = a.clients.filter(c => c.id !== 'n1'); C.stamp(before, a, 300);
  assert.ok(!C.merge(b, a).clients.some(c => c.id === 'n1'));
});
test('anticip, lletres i duplicats', () => {
  const q = { lines: [{ qty: '1', price: 10000, vat: 21 }, { qty: '1', price: 5000, vat: 10 }] };
  assert.deepEqual(C.advanceLines(q, 30, 'a').map(l => [l.price, l.vat]), [[3000, 21], [1500, 10]]);
  assert.deepEqual(['x', 'y', 'z'].map(i => C.deviceLetter(['x', 'y'], i)), ['', 'B', '']);
  const d = db(); const i = inv(); d.docs.push(i); C.issue(i, d, '2027-01-01', 'B'); assert.equal(i.number, 'FB2027-0001');
  assert.deepEqual(C.duplicates({ docs: [{ number: 'F1' }, { number: 'F1' }] }), ['F1']);
});
test('venciment i vençudes', () => {
  const d = db(); const i = inv(); d.docs.push(i); d.settings.payDays = 10; C.issue(i, d, '2027-01-01');
  assert.equal(i.dueDate, '2027-01-11');
  assert.equal(C.state(i, '2027-01-11', 10), i.status);
  assert.equal(C.state(i, '2027-01-12', 10), 'overdue');
  assert.equal(C.state({ ...i, status: 'paid' }, '2028-01-01', 10), 'paid');
});
test('albarà no compta com a venda i repetides no es dupliquen', () => {
  const d = db(); const a = inv({ kind: 'delivery' }); d.docs.push(a); C.issue(a, d, '2027-01-01');
  assert.equal(a.number, 'A2027-0001'); assert.equal(C.quarter(d, 2027, 1).base, 0);
  const f = inv({ id: 'f', repeat: { every: 1, next: '2027-02-01' } }); d.docs.push(f);
  const other = JSON.parse(JSON.stringify(d));
  assert.equal(C.recurring(d, '2027-03-05'), 2); assert.equal(C.recurring(d, '2027-03-05'), 0);
  assert.equal(C.recurring(other, '2027-03-05'), 2);
  assert.equal(C.merge(d, other).docs.length, 4);
});
test('dades d’una versió anterior es completen sense perdre res', () => {
  const old = { v: 1, rev: 7, clients: [{ id: 'c' }], jobs: [], docs: [], items: [], expenses: [], reminders: [], settings: { name: 'Puig', vat: 10 } };
  const d = C.upgrade(old);
  assert.deepEqual([d.rev, d.clients.length, d.settings.name, d.settings.vat, d.settings.payDays, d.devices, d.deleted], [7, 1, 'Puig', 10, 15, [], {}]);
  assert.equal(C.upgrade(undefined), undefined);
});
