# Gatodoku

Juego web de lógica inspirado en los puzles de territorios con gatos.

## Jugar

La forma más sencilla es abrir `index.html` con un navegador moderno. Para que la instalación como aplicación y el modo sin conexión funcionen plenamente, sirve la carpeta por HTTP:

```powershell
python -m http.server 8000
```

Después visita `http://localhost:8000`.

## Reglas

- Coloca exactamente un gato en cada fila.
- Coloca exactamente un gato en cada columna.
- Coloca exactamente un gato en cada territorio de color.
- Dos gatos no pueden tocarse en diagonal.

El juego genera tableros con solución única, guarda el progreso en el navegador e incluye marcas, pistas, deshacer, cronómetro, sonido, una lista local de mejores tiempos con tres iniciales y niveles de 6×6 a 8×8.

## Archivos

- `index.html`: estructura de la interfaz.
- `styles.css`: diseño adaptable para móvil y escritorio.
- `app.js`: generador y lógica completa del juego.
- `manifest.webmanifest` y `sw.js`: instalación y modo sin conexión.
- `assets/cozy-cats-bg.png`: ilustración original generada para este proyecto.
