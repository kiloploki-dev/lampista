# AlberClima

App instal·lable (PWA) per a un autònom de lampisteria, gas i climatització: clients, feines, albarans, fotos, pressupostos signats, factures, despeses, avisos de revisió i resum d'IVA. Català i castellà. Les dades només es guarden a cada aparell.

## Posar-la en marxa
1. Cal penjar aquesta carpeta en un allotjament web estàtic amb HTTPS (hi ha opcions gratuïtes). Les dades no hi van: només el programa.
2. **Android**: obre l'adreça amb Chrome → menú → «Instal·la l'aplicació».
3. **iPhone**: obre-la amb Safari → Compartir → «Afegeix a la pantalla d'inici». Fes-la servir sempre des d'aquesta icona (Safari guarda les dades a part).
4. **Windows**: obre-la amb Edge o Chrome → icona d'instal·lar a la barra d'adreces.

Per provar-la en un ordinador: `python3 -m http.server` dins la carpeta i obre `http://localhost:8000`.

## Primer dia
Ajustos: nom, NIF, adreça, IBAN, preu per hora. Després, clients i feines.

## Important
- Fes còpia de seguretat cada setmana (Ajustos) i guarda-la fora del mòbil. Va xifrada amb contrasenya: si l’oblides, no es pot recuperar.
- A Ajustos pots posar un PIN (no xifra les dades guardades).
- Sincronització amb Google Drive (cal posar l'ID de client a `config.js`). Sense això: fes una còpia en un aparell i tria «Combina» a l'altre.
- Per fer servir dos aparells: fes una còpia al primer i tria «Combina» al segon ABANS d'emetre-hi factures. Així cada aparell rep la seva sèrie (F, FB…) i no es repeteix cap número. «Substitueix-ho tot» és per canviar de mòbil: el nou continua la sèrie del vell.
- **No compleix encara Veri\*factu** (obligatori el 6/10/2028 segons el RDL 43/2026).
- La fiscalitat (IVA reduït, IRPF, subjecte passiu, textos legals) s'ha de confirmar amb la gestoria.

## Actualitzar
1. Canvia els fitxers i executa `node tools/versio.js` (posa la versió a `sw.js`; sense això, els mòbils no reben el canvi).
2. Passa les proves.
3. Puja-ho a `main`: GitHub Pages ho publica tot sol en uns minuts. Qui té l'app oberta veu «Hi ha una versió nova → Actualitza».

Per tornar enrere: `git revert` del canvi, `node tools/versio.js` i puja-ho.

## Proves
- Càlculs i dades: `node --test test/core.test.js`
- App sencera en un navegador: `node test/e2e.js` (cal Playwright)
- Sincronització entre dos aparells amb un Google simulat: `node test/sync.js`
- Versió al dia: `node tools/versio.js --check`

GitHub les passa soles a cada proposta de canvi (`.github/workflows/proves.yml`).
