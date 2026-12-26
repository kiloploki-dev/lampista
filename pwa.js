// Instal·lació, ús sense connexió i avís de versió nova. No entra a la versió d'un sol fitxer.
(() => {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const sw = navigator.serviceWorker;
  let had = !!sw.controller; // la primera instal·lació no és una actualització
  sw.addEventListener('controllerchange', () => { if (had) { window.updateReady = true; dispatchEvent(new Event('app-update')); } had = true; });
  sw.register('sw.js').then(reg => {
    // Una app instal·lada pot passar dies oberta sense recarregar-se.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(console.error);
})();
