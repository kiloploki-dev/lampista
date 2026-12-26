// Prova l'app sencera en un navegador de veritat. Cal Playwright: node test/e2e.js
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let patch = ''; // simula una versió nova publicada
const server = http.createServer((q, r) => {
  const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  r.end(f.endsWith('sw.js') ? fs.readFileSync(f, 'utf8').replace(/lampista-\w+/, m => m + patch) : fs.readFileSync(f));
});
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FALLA ' + name + '\n' + e.stack); } };
(async () => {
  await new Promise(ok => server.listen(0, ok));
  const url = 'http://localhost:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  const open = async (locale = 'es-ES') => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 780 }, locale, acceptDownloads: true });
    const p = await ctx.newPage(); watch(p); await p.goto(url); await p.waitForSelector('nav a'); return p;
  };
  const watch = p => { p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('dialog', d => { p.lastDialog = d.message(); d.accept(); }); };
  const data = p => p.evaluate(() => Store.load());
  const visit = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(60); };
  const fill = async (p, values) => { for (const [k, v] of Object.entries(values)) { const el = p.locator(`dialog [name=${k}]`); await (await el.evaluate(e => e.tagName) === 'SELECT' ? el.selectOption({ label: v }) : el.fill(v)); } };
  const press = (p, name, scope = '') => p.locator(scope + ' button', { hasText: name }).first().click();
  const saveForm = async p => { await p.click('dialog button[type=submit]'); await p.waitForSelector('dialog', { state: 'detached' }); };
  const toastSeen = async (p, text) => {
    await p.locator('#toast', { hasText: text }).waitFor();
    assert.ok(await p.evaluate(() => { const r = document.querySelector('#toast').getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top?.closest('#toast'); }), 'l’avís queda tapat');
  };
  const p = await open();

  await step('primer ús en castellà, amb els primers passos', async () => {
    assert.equal((await data(p)).settings.lang, 'es'); await p.getByText('Primeros pasos').waitFor();
    const ca = await open('ca-ES'); assert.equal((await data(ca)).settings.lang, 'ca'); await ca.context().close();
  });
  await step('dades de l’empresa i avís de NIF dolent', async () => {
    await visit(p, '#settings');
    for (const [k, v] of Object.entries({ name: 'Alberto Núñez', address: 'C/ Major 1', iban: 'ES9121000418450200051332', payLink: 'https://paga.example/1', nif: '12345678A' })) await p.fill(`#main [name=${k}]`, v);
    await p.locator('#main [name=nif]').blur(); await toastSeen(p, 'NIF');
    await p.fill('#main [name=nif]', '12345678Z'); await p.locator('#main [name=nif]').blur();
    await p.fill('#main [name=vat]', '-5'); await p.locator('#main [name=vat]').blur(); assert.equal(await p.inputValue('#main [name=vat]'), '21');
    await p.waitForTimeout(200); assert.equal((await data(p)).settings.nif, '12345678Z');
  });
  await step('client: doble toc no el duplica i el text no s’interpreta com a HTML', async () => {
    await visit(p, '#clients'); await press(p, 'Nuevo', 'header');
    await fill(p, { name: '<img src=x onerror=alert(1)> Núria', nif: 'B58818501', address: 'C/ Aragó 2', phone: '600 000 001', email: 'nuria@example.com' });
    await p.evaluate(() => { const b = document.querySelector('dialog button[type=submit]'); b.click(); b.click(); });
    await p.waitForSelector('dialog', { state: 'detached' });
    assert.equal((await data(p)).clients.length, 1); assert.equal(await p.locator('#main img').count(), 0);
  });
  await step('feina amb línies, preu «1.500», foto i pas a factura', async () => {
    await visit(p, '#jobs'); await press(p, 'Nuevo', 'header'); await fill(p, { title: 'Caldera' });
    await p.locator('dialog [name=clientId]').selectOption({ index: 1 }); await saveForm(p);
    await press(p, 'Añadir línea'); await p.fill('[name=desc]', 'Caldera de condensación'); await p.fill('[name=price]', '1.500'); await p.locator('[name=price]').blur();
    await p.locator('.totals', { hasText: '1.815,00 €' }).waitFor();
    await p.fill('[name=vat]', '210'); await p.locator('[name=vat]').blur(); assert.equal(await p.inputValue('[name=vat]'), '21');
    await p.setInputFiles('#main input[type=file]', [1, 2].map(n => ({ name: n + '.png', mimeType: 'image/png', buffer: PNG })));
    await p.locator('.photos figure').nth(1).waitFor(); await p.click('.photos .zoom'); await p.waitForSelector('dialog .full'); await p.keyboard.press('Escape'); await p.waitForSelector('dialog', { state: 'detached' });
    await p.setInputFiles('#main input[type=file]', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no') }); await toastSeen(p, 'imagen');
    errors.splice(0); // l'error de la imatge trencada és el que es prova
    await press(p, 'Pasar a factura'); await p.waitForURL(/#docs\//);
  });
  await step('esborrany: escriure i tocar «Emitir» funciona a la primera', async () => {
    await p.fill('[name=irpf]', '15'); await p.locator('#main textarea').last().fill('Gracias'); await press(p, 'Emitir');
    await p.getByRole('heading', { name: /F\d{4}-0001/ }).waitFor();
    const d = (await data(p)).docs[0]; assert.equal(d.irpf, '15'); assert.equal(d.notes, 'Gracias'); assert.equal(d.status, 'due');
    assert.equal(await p.locator('.lines input:not([disabled])').count(), 0);
  });
  await step('PDF amb número, total i enllaç de pagament', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), press(p, 'Descargar PDF')]);
    const s = fs.readFileSync(await dl.path(), 'latin1'); assert.match(dl.suggestedFilename(), /^F\d{4}-0001\.pdf$/);
    assert.ok(s.startsWith('%PDF') && s.includes('1.590,00') && s.includes('paga.example/1'));
  });
  await step('cobrament: import massa gran avisa per sobre del diàleg; parcial i total', async () => {
    await press(p, 'Añadir cobro'); await fill(p, { amount: '99999' }); await p.click('dialog button[type=submit]'); await toastSeen(p, 'números');
    await fill(p, { amount: '590' }); await saveForm(p); await p.getByText('1.000,00 €').first().waitFor();
    await press(p, 'Marcar cobrada'); await p.getByText('Volver a pendiente').waitFor(); await p.waitForSelector('.party'); await toastSeen(p, 'cobrada');
    assert.equal((await data(p)).docs[0].payments.length, 2);
  });
  await step('rectificar i tornar a facturar', async () => {
    await press(p, 'Rectificar'); await fill(p, { reason: 'Error' }); await saveForm(p); await p.waitForTimeout(100); await press(p, 'Emitir');
    await p.getByRole('heading', { name: /R\d{4}-0001/ }).waitFor();
    const d = await data(p); assert.equal(d.docs[0].status, 'rectified'); const q = await p.evaluate(async () => Core.quarter(await Store.load(), new Date().getFullYear(), Math.ceil((new Date().getMonth() + 1) / 3))); assert.equal(q.base, 0);
  });
  await step('despesa nova amb tiquet i sense IVA al panell', async () => {
    await visit(p, '#expenses'); await press(p, 'Nuevo', 'header'); await fill(p, { concept: 'Tubo', total: '121' });
    await p.setInputFiles('dialog input[type=file]', { name: 't.png', mimeType: 'image/png', buffer: PNG }); await p.waitForSelector('dialog .thumb'); await saveForm(p);
    const e = (await data(p)).expenses[0]; assert.ok(await p.evaluate(id => Store.getPhoto(id), e.photo));
    await visit(p, '#home'); await p.locator('.stats a', { hasText: 'Gastos este mes' }).filter({ hasText: '100,00 €' }).waitFor();
  });
  await step('portada: la gota marca el que s’ha cobrat i «Terminar» acaba la feina', async () => {
    await p.locator('.hero .gota', { hasText: '0% cobrado' }).waitFor(); await p.locator('.nextjob.k-gas', { hasText: 'Hoy' }).waitFor();
    await press(p, 'Terminar', '.nextjob'); await p.waitForSelector('.nextjob', { state: 'detached' }); await p.waitForSelector('.party', { state: 'detached' });
    assert.equal((await data(p)).jobs[0].status, 'done');
    await p.emulateMedia({ reducedMotion: 'reduce' }); await visit(p, '#jobs'); assert.equal(await p.evaluate(() => document.getAnimations().length), 0); await p.emulateMedia({ reducedMotion: 'no-preference' });
  });
  let backup;
  await step('còpia xifrada, contrasenya dolenta i restauració en un altre aparell', async () => {
    await visit(p, '#settings'); await press(p, 'Hacer copia'); await fill(p, { p1: 'corta', p2: 'corta' }); await p.click('dialog button[type=submit]'); await toastSeen(p, '8 caracteres');
    await fill(p, { p1: 'contraseña-1', p2: 'contraseña-1' }); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog button[type=submit]')]);
    backup = fs.readFileSync(await dl.path()); assert.ok(!backup.includes('Caldera')); await p.waitForSelector('dialog', { state: 'detached' });
    const b = await open(); await visit(b, '#settings'); const file = { name: 'c.json', mimeType: 'application/json', buffer: backup };
    await b.locator('#main input[type=file]').last().setInputFiles(file); await fill(b, { p: 'mal' }); await b.click('dialog button[type=submit]'); await toastSeen(b, 'incorrecta');
    await fill(b, { p: 'contraseña-1' }); await b.click('dialog button[type=submit]'); await press(b, 'Combinar', 'dialog'); await toastSeen(b, 'restaurada');
    const x = await data(b); assert.equal(x.docs.length, 2); assert.equal(x.devices.length, 2); assert.equal(Object.keys(await b.evaluate(() => Store.allPhotos())).length, 3);
    // El segon aparell factura amb una sèrie pròpia: cap número repetit.
    await visit(b, '#docs/' + x.docs[0].id); await press(b, 'Duplicar'); await b.waitForTimeout(150); await press(b, 'Emitir'); await b.getByRole('heading', { name: /FB\d{4}-0001/ }).waitFor();
    // Substituir-ho tot, en canvi, continua la sèrie de l'aparell original.
    await visit(b, '#settings'); await b.locator('#main input[type=file]').last().setInputFiles(file); await fill(b, { p: 'contraseña-1' }); await b.click('dialog button[type=submit]'); await press(b, 'Sustituir', 'dialog'); await toastSeen(b, 'restaurada');
    await visit(b, '#docs/' + x.docs[0].id); await press(b, 'Duplicar'); await b.waitForTimeout(150); await press(b, 'Emitir'); await b.getByRole('heading', { name: /F\d{4}-0002/ }).waitFor();
    await b.locator('nav a').last().click(); await visit(b, '#settings'); await b.locator('#main input[type=file]').last().setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await toastSeen(b, 'no es una copia');
    await b.context().close();
  });
  await step('dues pestanyes: cap canvi es perd en silenci', async () => {
    const q = await p.context().newPage(); watch(q); await q.goto(url + '#settings'); await q.waitForSelector('#main [name=phone]');
    await q.fill('#main [name=phone]', '611'); await q.locator('#main [name=phone]').blur(); await q.waitForTimeout(200);
    await visit(p, '#settings'); await p.fill('#main [name=email]', 'a@b.c'); await p.locator('#main [name=email]').blur(); await toastSeen(p, 'otra pestaña');
    assert.equal(await p.inputValue('#main [name=phone]'), '611'); await q.close();
  });
  await step('sense connexió s’obre i desa', async () => {
    await p.evaluate(() => navigator.serviceWorker.ready); await p.context().setOffline(true); await p.reload(); await p.waitForSelector('nav a');
    await visit(p, '#clients'); await press(p, 'Nuevo', 'header'); await fill(p, { name: 'Sin red' }); await saveForm(p);
    await p.reload(); await p.waitForSelector('nav a'); assert.equal((await data(p)).clients.length, 2); await p.context().setOffline(false);
  });
  await step('versió nova: avisa i es pot actualitzar', async () => {
    patch = 'nova'; await p.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
    await toastSeen(p, 'versión nueva'); await press(p, 'Actualizar', '#toast'); await p.waitForSelector('nav a');
  });
  await step('PIN: bloqueja, rebutja i obre', async () => {
    await visit(p, '#settings'); await press(p, 'Poner un PIN'); await fill(p, { p1: '1234', p2: '1234' }); await saveForm(p); await toastSeen(p, 'PIN guardado');
    await p.reload(); await p.waitForSelector('.lock'); assert.equal(await p.locator('nav a').count(), 0); await visit(p, '#clients'); assert.equal(await p.locator('.lock').count(), 1);
    await p.fill('[name=pin]', '9999'); await p.keyboard.press('Enter'); await toastSeen(p, 'incorrecto'); await p.fill('[name=pin]', '1234'); await p.keyboard.press('Enter'); await p.waitForSelector('nav a');
  });
  await step('adreça desconeguda no trenca res', async () => { await visit(p, '#docs/no-existeix'); await p.locator('h1').waitFor(); await visit(p, '#constructor'); await p.waitForSelector('.dash'); });
  await step('cap error a la consola', async () => assert.deepEqual(errors, []));
  await browser.close(); server.close(); console.log(failed ? failed + ' proves han fallat' : 'Tot correcte'); process.exitCode = failed ? 1 : 0;
})();
