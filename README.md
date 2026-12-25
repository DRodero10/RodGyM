# RodGyM

👉 **Pruébala aquí: <https://drodero10.github.io/RodGyM/>**

App web (mobile-first) para:

- **Controlar los días que vas al gimnasio**: calendario mensual con lo planificado frente a lo hecho.
- **Tu rutina, a tu manera**: créala a mano o deja que el planificador te genere una según tus días, tu objetivo (fuerza, músculo, perder grasa…), tu nivel y tu material.
- **Registrar el peso que levantas**: peso y repeticiones por serie, historial y récords por ejercicio.

Se publica con **GitHub Pages** y **tus datos se guardan solo en tu dispositivo** (sin cuentas ni servidor).

> Estado: **Fases 0–3 hechas** (base, rutina manual, calendario y registro del día). Pendiente: planificador automático, progreso y copias de seguridad.
> El plan completo está en [`docs/PLAN.md`](docs/PLAN.md).

## Pasar tu rutina con una IA

¿Tienes tu rutina en unas notas, una foto o un PDF? Pídele a una IA (ChatGPT, Claude, Gemini…) que la convierta al formato de RodGyM y pásala a la app con **Rutina → Importar rutina**.
Guía y prompt listo para copiar: [`docs/IMPORTAR-RUTINA.md`](docs/IMPORTAR-RUTINA.md). Rutinas de ejemplo para importar: [`rutinas/`](rutinas/).

## Desarrollo

Requiere Node 22.

```bash
npm install      # instalar dependencias
npm run dev      # servidor de desarrollo (http://localhost:5173/RodGyM/)
npm test         # tests (Vitest)
npm run build    # comprobación de tipos + build de producción en dist/
npm run preview  # servir el build en local
```

Se publica en GitHub Pages con GitHub Actions al hacer push a `main` (activa Pages con "GitHub Actions" como origen).
