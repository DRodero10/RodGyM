# RodGyM

App web (mobile-first) para:

- **Controlar los días que vas al gimnasio**: calendario mensual con lo planificado frente a lo hecho.
- **Tu rutina, a tu manera**: créala a mano o deja que el planificador te genere una según tus días, tu objetivo (fuerza, músculo, perder grasa…), tu nivel y tu material.
- **Registrar el peso que levantas**: peso y repeticiones por serie, historial y récords por ejercicio.

Se publica con **GitHub Pages** y **tus datos se guardan solo en tu dispositivo** (sin cuentas ni servidor).

> Estado: **Fase 0 (base) hecha**; las pantallas son placeholders.
> El plan completo está en [`docs/PLAN.md`](docs/PLAN.md).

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
