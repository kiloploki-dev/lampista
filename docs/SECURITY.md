# Seguretat
- Dades a IndexedDB, sense servidor ni analítica. CSP `default-src 'self'`.
- El text de l'usuari s'insereix sempre com a text, mai com a HTML.
- Els documents emesos no es poden editar ni esborrar des de l'app (no és un registre infalsificable: qui té l'aparell pot manipular les dades).
- Les còpies no van xifrades i contenen dades personals de clients: cal guardar-les en lloc protegit.
- L'app no té contrasenya: depèn del bloqueig de l'aparell.
