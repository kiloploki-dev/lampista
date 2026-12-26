# Seguretat
- Dades a IndexedDB, sense analítica. CSP: només es connecta a l'origen i a www.googleapis.com.
- Sincronització: carpeta privada de l'app a Drive (`drive.appdata`), tot xifrat. La contrasenya es guarda a cada aparell sense xifrar; el permís de Google, només durant la sessió.
- El text de l'usuari s'insereix sempre com a text, mai com a HTML.
- Els documents emesos no es poden editar ni esborrar des de l'app (no és un registre infalsificable: qui té l'aparell pot manipular les dades).
- Còpies xifrades: PBKDF2-SHA256 (600.000 iteracions) + AES-GCM. Els CSV i PDF exportats NO van xifrats.
- PIN opcional de 4 a 8 xifres, bloqueig en obrir i després de 5 minuts fora. Només tapa la pantalla: les dades d'IndexedDB no es xifren.
- Les webs del mateix origen (kiloploki-dev.github.io) poden llegir les dades.
