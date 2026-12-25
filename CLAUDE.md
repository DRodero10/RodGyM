# RodGyM

- Plan del proyecto: `docs/PLAN.md`. Tareas grandes: habilidad `orquestar` (el líder planifica y revisa; Explore lee, programador escribe).
- Pruebas móviles: habilidades `qa-movil:preparar` / `qa-movil:probar`, con la configuración de `.qa-movil/`.
  - Preferencia del autor: probar SIEMPRE en su ordenador (Remote Control a la carpeta del proyecto, con sus emuladores Android e iOS). Si no se puede, explicar por qué y ofrecer alternativas antes de probar en otro sitio.
  - Modo automático activo: después de cada cambio en `src`, `public`, `index.html`, `vite.config.ts` o `package.json`, pasar `qa-movil:probar` en modo `cambios`.
