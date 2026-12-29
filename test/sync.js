// Prova la sincronització entre dos aparells amb un Google simulat: node test/sync.js
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  r.end(f.endsWith('config.js') ? "window.CONFIG = { googleClientId: 'prova.apps.googleusercontent.com' };" : fs.readFileSync(f));
});
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
// Un compte de Google de mentida, compartit pels aparells.
const drive = new Map(), asked = []; let deny = false, expired = false, broken = false, cut = false, ids = 0;
const google = async route => {
  const u = new URL(route.request().url());
  asked.push(u.searchParams);
  const back = { state: u.searchParams.get('state'), ...(deny ? { error: 'access_denied' } : { access_token: 'permis', expires_in: '3600' }) };
  // Una redirecció de servidor amb «#» com la de Google.
  await route.fulfill({ status: 302, headers: { location: u.searchParams.get('redirect_uri') + '#' + new URLSearchParams(back) } });
};
const api = async route => {
  const q = route.request(), u = new URL(q.url()), id = u.pathname.split('/files/')[1], cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const reply = (status, body = '') => route.fulfill({ status, headers: cors, body });
  if (q.method() === 'OPTIONS') return reply(204);
  if (expired) { expired = false; return reply(401); }
  if (broken || (cut && q.method() === 'PATCH')) return reply(500);
  assert.equal(q.headers().authorization, 'Bearer permis');
  if (q.method() === 'GET' && !id) return reply(200, JSON.stringify({ files: [...drive].map(([id, f]) => ({ id, name: f.name, size: String(f.text.length) })) }));
  if (q.method() === 'GET') return reply(200, drive.get(id).text);
  if (q.method() === 'POST') { const j = q.postDataJSON(), n = 'f' + ++ids; assert.deepEqual(j.parents, ['appDataFolder']); drive.set(n, { name: j.name, text: '' }); return reply(200, JSON.stringify({ id: n })); }
  if (q.method() === 'PATCH') { drive.get(id).text = q.postData(); return reply(200, '{}'); }
  if (q.method() === 'DELETE') { drive.delete(id); return reply(204); }
};
let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FALLA ' + name + '\n' + e.stack); } };
(async () => {
  await new Promise(ok => server.listen(0, ok));
  const url = 'http://localhost:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  const open = async viewport => {
    const ctx = await browser.newContext({ viewport, locale: 'es-ES' });
    await ctx.route('https://accounts.google.com/**', google); await ctx.route('https://www.googleapis.com/**', api);
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(url); await p.waitForSelector('nav a'); return p;
  };
  const data = p => p.evaluate(() => Store.load());
  const visit = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(60); };
  const toast = (p, text) => p.locator('#toast', { hasText: text }).waitFor();
  const client = async (p, name) => { await visit(p, '#clients'); await p.locator('header button', { hasText: 'Nuevo' }).first().click(); await p.fill('dialog [name=name]', name); await p.click('dialog button[type=submit]'); await p.waitForSelector('dialog', { state: 'detached' }); };
  const sync = async (p, pass) => {
    await p.evaluate(() => { document.querySelector('#toast').textContent = ''; }); await visit(p, '#settings'); await p.locator('#main button', { hasText: 'Sincronizar' }).click();
    if (pass) { await p.fill('dialog [name=p1]', pass); await p.fill('dialog [name=p2]', pass); await p.click('dialog button[type=submit]'); }
  };
  const names = async p => (await data(p)).clients.map(c => c.name).sort();
  const done = p => toast(p, 'Sincronizado');
  const phone = await open({ width: 375, height: 780 }), pc = await open({ width: 1280, height: 800 });

  await step('el mòbil demana permís només per a la carpeta privada i puja les dades xifrades', async () => {
    await client(phone, 'Caldera Pérez'); await phone.evaluate(async b64 => { const d = await Store.load(); d.jobs.push({ id: 'j1', clientId: d.clients[0].id, title: 'Foto', status: 'todo', date: Core.today(), lines: [], photos: ['ph1'], updatedAt: Date.now() }); await Store.save(d); await Store.putPhoto('ph1', 'data:image/png;base64,' + b64); }, PNG.toString('base64'));
    await phone.reload(); await phone.waitForSelector('nav a');
    await sync(phone, 'contraseña-1'); await done(phone);
    assert.equal(asked.length, 1); assert.equal(asked[0].get('scope'), 'https://www.googleapis.com/auth/drive.appdata'); assert.equal(asked[0].get('redirect_uri'), url);
    assert.ok(!phone.url().includes('access_token')); assert.equal(drive.size, 2); assert.ok(![...drive.values()].some(f => f.text.includes('Caldera') || f.text.includes('image/png')));
  });
  await step('l’ordinador amb una altra contrasenya no toca res', async () => {
    const before = JSON.stringify([...drive]); await sync(pc, 'otra-clave-9'); await toast(pc, 'incorrecta'); assert.equal(JSON.stringify([...drive]), before); assert.deepEqual(await names(pc), []);
  });
  await step('l’ordinador rep les dades i la foto', async () => {
    await sync(pc, 'contraseña-1'); await done(pc); assert.deepEqual(await names(pc), ['Caldera Pérez']);
    assert.match(await pc.evaluate(() => Store.getPhoto('ph1')), /^data:image\/png/); assert.equal((await data(pc)).devices.length, 2);
  });
  await step('canvis als dos costats: no se’n perd cap', async () => {
    await client(phone, 'Del móvil'); await client(pc, 'Del PC');
    await sync(phone); await done(phone); await sync(pc); await done(pc); await sync(phone); await done(phone);
    const all = ['Caldera Pérez', 'Del PC', 'Del móvil'].sort(); assert.deepEqual(await names(phone), all); assert.deepEqual(await names(pc), all); assert.equal(asked.length, 2);
  });
  await step('permís caducat: el torna a demanar i acaba', async () => { const n = asked.length; expired = true; await sync(phone); await done(phone); assert.equal(asked.length, n + 1); });
  await step('Drive falla: avisa i no perd dades', async () => { broken = true; const n = await names(pc); await sync(pc); await toast(pc, /no|error/i); broken = false; assert.deepEqual(await names(pc), n); await sync(pc); await done(pc); });
  await step('permís denegat: l’app continua i es pot tornar a provar', async () => {
    deny = true; await pc.evaluate(() => sessionStorage.removeItem('gtoken')); await sync(pc); await pc.waitForURL(/#settings$/); await pc.waitForSelector('nav a'); await toast(pc, 'No se ha podido sincronizar');
    deny = false; await sync(pc); await done(pc);
  });
  await step('pujada tallada a mitges: la següent sincronització se’n recupera', async () => {
    drive.clear(); cut = true; await sync(phone); await toast(phone, 'No se ha podido'); cut = false;
    await sync(phone); await done(phone); await sync(pc); await done(pc); assert.equal(drive.size, 2); assert.ok([...drive.values()].every(f => f.text));
  });
  await step('cap error', async () => assert.deepEqual(errors, []));
  await browser.close(); server.close(); console.log(failed ? failed + ' proves han fallat' : 'Tot correcte'); process.exitCode = failed ? 1 : 0;
})();
