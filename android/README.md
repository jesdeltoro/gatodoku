# Sudoku Gatos para Android

Proyecto Android Studio escrito en Kotlin. La actividad principal contiene una `WebView` que carga el juego desde `app/src/main/assets`, por lo que funciona sin conexión.

## Abrir en Android Studio

1. Abre Android Studio.
2. Selecciona **Open**.
3. Elige la carpeta `android`.
4. Espera a que finalice la sincronización de Gradle.

## Generar un APK de depuración

Desde Android Studio usa **Build > Build APK(s)**, o ejecuta:

```powershell
.\gradlew.bat assembleDebug
```

El APK se genera en `app/build/outputs/apk/debug/app-debug.apk`.

## Actualizar los archivos web

Copia `index.html`, `styles.css`, `app.js` y la carpeta `assets` a `app/src/main/assets`. La copia Android de `index.html` no usa Google Fonts ni el manifiesto PWA para mantener el arranque completamente local.
