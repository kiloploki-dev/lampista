// Google Drive (carpeta privada de l'app). Tot el que puja va xifrat.
window.Drive = (() => {
  const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  const clientId = () => location.protocol === 'file:' ? '' : window.CONFIG?.googleClientId || '';
  const token = () => { try { const t = JSON.parse(sessionStorage.getItem('gtoken')); return t && t.until > Date.now() ? t.value : null; } catch { return null; } };
  function signIn() {
    const state = crypto.randomUUID();
    sessionStorage.setItem('gstate', state);
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: clientId(), redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ''),
      response_type: 'token', scope: 'https://www.googleapis.com/auth/drive.appdata', state }));
  }
  // Recull el permís quan Google torna a l'app. Retorna true si n'hi havia.
  function takeToken() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (!p.has('state')) return false;
    const good = p.get('state') === sessionStorage.getItem('gstate') && p.get('access_token');
    sessionStorage.removeItem('gstate');
    if (good) sessionStorage.setItem('gtoken', JSON.stringify({ value: p.get('access_token'), until: Date.now() + (+p.get('expires_in') || 3600) * 1000 - 60000 }));
    history.replaceState(null, '', location.pathname + '#settings');
    return !!good;
  }
  async function call(url, opt = {}) {
    const r = await fetch(url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + token() } });
    if (r.status === 401) { sessionStorage.removeItem('gtoken'); throw new Error('auth'); }
    if (!r.ok) throw new Error('drive ' + r.status);
    return r;
  }
  async function list() {
    // «empty»: fitxers que van quedar buits perquè la pujada es va tallar.
    const out = new Map(); out.empty = new Set(); let page = '';
    do {
      const j = await (await call(API + '?' + new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name,size)', pageSize: '1000', ...(page ? { pageToken: page } : {}) }))).json();
      for (const f of j.files) { out.set(f.name, f.id); if (f.size === '0') out.empty.add(f.name); }
      page = j.nextPageToken;
    } while (page);
    return out;
  }
  const read = async id => (await call(API + '/' + id + '?alt=media')).text();
  async function write(name, text, id) {
    if (!id) id = (await (await call(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: ['appDataFolder'] }) })).json()).id;
    await call(UP + '/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'text/plain' }, body: text });
  }
  const remove = id => call(API + '/' + id, { method: 'DELETE' });
  return { clientId, token, signIn, takeToken, list, read, write, remove };
})();
