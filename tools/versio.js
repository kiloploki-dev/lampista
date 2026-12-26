// VERSION de sw.js surt del contingut dels fitxers: així cap actualització no queda a mitges.
// node tools/versio.js → l'escriu · node tools/versio.js --check → falla si no està al dia
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), sw = path.join(root, 'sw.js'), text = fs.readFileSync(sw, 'utf8');
const files = [...text.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
const used = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/(?:src|href)="([^":]+)"/g)].map(m => m[1]);
const missing = used.filter(f => !files.includes(f));
if (missing.length) { console.error('Falten a FILES de sw.js: ' + missing.join(', ')); process.exit(1); }
const hash = crypto.createHash('sha256');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const next = text.replace(/const VERSION = '[^']*'/, "const VERSION = 'lampista-" + hash.digest('hex').slice(0, 12) + "'");
if (process.argv.includes('--check')) { if (next !== text) { console.error('sw.js no està al dia: executa «node tools/versio.js»'); process.exit(1); } }
else fs.writeFileSync(sw, next);
