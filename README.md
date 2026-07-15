# Sudoku Gatos (Gatodoku)

Juego de lógica con gatos disponible como aplicación web instalable y como proyecto nativo de Android Studio. El objetivo es colocar un gato en cada fila, columna y territorio sin que dos gatos se toquen en diagonal.

## Características

- Tableros con solución única y niveles de 6×6 a 8×8.
- Partidas guardadas automáticamente en el dispositivo.
- Cronómetro y lista local de mejores tiempos con tres iniciales.
- Marcas automáticas, pistas, solución, deshacer y sonido.
- Diseño adaptable para ordenadores, tabletas y móviles.
- Funcionamiento sin conexión tanto en la versión web como en Android.

## Versión web

Puedes abrir `index.html` directamente en un navegador moderno. Para utilizar plenamente la instalación PWA y el modo sin conexión, sirve la carpeta mediante HTTP:

```powershell
python -m http.server 8000
```

Después visita `http://localhost:8000`.

La versión publicada está disponible en:

```text
https://jesdeltoro.github.io/gatodoku/
```

Se puede compartir ese enlace por WhatsApp y abrirlo simultáneamente desde distintos dispositivos. Cada jugador conserva su propia partida y sus récords en el almacenamiento local de su dispositivo.

En iPhone, abre el enlace en Safari, toca **Compartir**, elige **Añadir a pantalla de inicio**, activa **Abrir como app web** y toca **Añadir**.

Los archivos principales son:

- `index.html`: estructura de la interfaz.
- `styles.css`: diseño adaptable.
- `app.js`: generador, reglas y estado del juego.
- `manifest.webmanifest` y `sw.js`: instalación y funcionamiento sin conexión.
- `assets/`: imágenes y recursos locales.

## Versión Android

El directorio `android/` contiene un proyecto Android Studio escrito en Kotlin. La actividad principal utiliza una `WebView` para cargar `index.html`, `styles.css`, `app.js` y los recursos incluidos en `app/src/main/assets`, sin depender de Internet.

Requisitos:

- Android Studio con Android SDK 36.
- Java 17 o el JDK incluido con Android Studio.
- Android 6.0 o posterior en el dispositivo.

Para abrirlo, selecciona **Open** en Android Studio y elige la carpeta `android`.

### Generar el APK de depuración

Desde una terminal situada en `android/`:

```powershell
.\gradlew.bat assembleDebug
```

El APK se generará en:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Para instalarlo manualmente, copia el APK al móvil, permite temporalmente la instalación de aplicaciones desconocidas para la aplicación desde la que lo abras y confirma la instalación.

## Reglas

1. Coloca exactamente un gato en cada fila.
2. Coloca exactamente un gato en cada columna.
3. Coloca exactamente un gato en cada territorio de color.
4. Dos gatos no pueden tocarse en diagonal.

El progreso y los mejores tiempos se guardan solamente en el dispositivo. Se eliminarán si se borran los datos de la aplicación, se desinstala Android o se limpia el almacenamiento del sitio web.
