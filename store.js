// IndexedDB: un registre amb les dades i les fotos a part.
window.Store = (() => {
  let conn;
  const open = () => conn || (conn = new Promise((ok, ko) => {
    const r = indexedDB.open('lampista', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  }));
  const run = async (stores, mode, fn) => {
    const c = await open();
    return new Promise((ok, ko) => {
      const tx = c.transaction(stores, mode); let out;
      tx.oncomplete = () => ok(out); tx.onerror = tx.onabort = () => ko(tx.error || new Error('abort'));
      fn(tx, v => { out = v; });
    });
  };
  return {
    load: () => run(['kv'], 'readonly', (tx, set) => { tx.objectStore('kv').get('db').onsuccess = e => set(window.Core.upgrade(e.target.result)); }),
    // Rebutja si una altra pestanya ha desat mentrestant.
    save: db => run(['kv'], 'readwrite', (tx, set) => {
      const s = tx.objectStore('kv');
      s.get('db').onsuccess = e => {
        if (e.target.result && e.target.result.rev !== db.rev) return set(false);
        s.put({ ...db, rev: db.rev + 1 }, 'db'); set(true);
      };
    }).then(ok => { if (ok) db.rev++; return ok; }),
    // El PIN va a part: no entra a les còpies.
    getPin: () => run(['kv'], 'readonly', (tx, set) => { tx.objectStore('kv').get('pin').onsuccess = e => set(e.target.result); }),
    setPin: rec => run(['kv'], 'readwrite', tx => rec ? tx.objectStore('kv').put(rec, 'pin') : tx.objectStore('kv').delete('pin')),
    // Dades d'aquest aparell (no viatgen): identificador i contrasenya de sincronització.
    getLocal: key => run(['kv'], 'readonly', (tx, set) => { tx.objectStore('kv').get(key).onsuccess = e => set(e.target.result); }),
    setLocal: (key, val) => run(['kv'], 'readwrite', tx => val == null ? tx.objectStore('kv').delete(key) : tx.objectStore('kv').put(val, key)),
    putPhoto: (id, data) => run(['photos'], 'readwrite', tx => tx.objectStore('photos').put(data, id)),
    getPhoto: id => run(['photos'], 'readonly', (tx, set) => { tx.objectStore('photos').get(id).onsuccess = e => set(e.target.result); }),
    delPhoto: id => run(['photos'], 'readwrite', tx => tx.objectStore('photos').delete(id)),
    allPhotos: () => run(['photos'], 'readonly', (tx, set) => {
      const out = {}; set(out);
      tx.objectStore('photos').openCursor().onsuccess = e => { const c = e.target.result; if (c) { out[c.key] = c.value; c.continue(); } };
    }),
    restore: (db, photos) => run(['kv', 'photos'], 'readwrite', tx => {
      const s = tx.objectStore('kv'), p = tx.objectStore('photos');
      s.get('db').onsuccess = e => { s.put({ ...db, rev: (e.target.result?.rev || 0) + 1 }, 'db'); };
      p.clear(); for (const [k, v] of photos) p.put(v, k);
    })
  };
})();
