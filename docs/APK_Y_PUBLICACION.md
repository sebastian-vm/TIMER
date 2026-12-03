# Generar el APK y publicar

Hay tres caminos. El primero no necesita instalar nada.

## Opción A: APK de prueba desde GitHub (recomendada para empezar)

Cada vez que se sube código a `main` o a una rama `desarrollo/...`, GitHub Actions corre las pruebas y compila un APK.

**Desde el celular:** abre `https://github.com/sebastian-vm/TIMER/releases/tag/apk-prueba` y toca **TIMER.apk**. Ábrelo y acepta "Instalar apps de origen desconocido" si lo pide. Siempre tiene el APK de la última compilación.

**Desde el computador:** pestaña **Actions** → "APK de prueba (Android)" → última ejecución en verde → descarga **timer-apk** en "Artifacts" (viene en .zip).

También puedes lanzarlo a mano con el botón **Run workflow**.

> Este APK va firmado con una clave de prueba: sirve para instalar y probar, no para Google Play.

## Opción B: EAS Build (servicio de Expo)

Necesita una cuenta gratuita en expo.dev.

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure        # la primera vez: vincula el proyecto
npx eas-cli@latest build -p android --profile preview      # APK para instalar directo
npx eas-cli@latest build -p android --profile production   # AAB para Google Play
```

Al terminar, EAS muestra un enlace y un código QR para descargar el archivo. EAS guarda y administra la clave de firma (no la pierdas: sin ella no se pueden publicar actualizaciones).

## Opción C: compilar en tu computador

Requiere Android Studio (SDK de Android y JDK 17).

```bash
npm ci
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

## Publicar en Google Play

1. Cuenta de desarrollador de Google Play (pago único de 25 USD).
2. Genera el AAB con la opción B (`--profile production`).
3. En Play Console: crea la app, sube el AAB a "Prueba interna", completa la ficha (descripción, capturas, icono), la clasificación de contenido y la **política de privacidad** (la app usa el micrófono: explica que solo escucha comandos y no graba).
4. Declara en "Seguridad de los datos" que no se recopilan datos.
5. Pasa de prueba interna a producción.

`npx eas-cli@latest submit -p android` puede subir el AAB automáticamente.

## Publicar en iOS (App Store)

1. Cuenta Apple Developer (99 USD al año). No hace falta tener Mac si usas EAS.
2. `npx eas-cli@latest build -p ios --profile production` (EAS crea certificados y perfiles).
3. `npx eas-cli@latest submit -p ios` sube la compilación a App Store Connect.
4. Pruébala con TestFlight, completa la ficha y envíala a revisión. Los textos de permisos de micrófono y reconocimiento de voz ya están en `app.json`.

## Antes de cada versión

- Sube `version` en `app.json` (por ejemplo 1.0.0 → 1.1.0). Con EAS, el número de compilación se incrementa solo.
- Corre `npm test`, `npm run typecheck` y `npx eslint .`.
- Haz la lista de [pruebas en el teléfono](PRUEBAS_EN_TELEFONO.md).
