# Mantenimiento

## Rutina de cambios
1. Crea una rama desde `main` (`git checkout -b desarrollo/nombre-del-cambio`).
2. Haz el cambio y corre `npm test`, `npm run typecheck` y `npx eslint .`.
3. Sube la rama: GitHub corre las pruebas y genera un APK de prueba.
4. Abre un pull request hacia `main` y fusiona cuando esté en verde.

## Cambiar la base de datos
- Nunca edites una migración ya publicada. Agrega una nueva al final de `MIGRATIONS` en `src/data/migrations.ts` (por ejemplo `ALTER TABLE profiles ADD COLUMN notas TEXT`).
- La app la aplica sola al abrir. Agrega una prueba en `__tests__/data.test.ts`.
- Si cambian los campos, actualiza el esquema del respaldo en `src/data/backup.ts`. Los respaldos de versiones anteriores deben seguir importándose.

## Cambiar textos, colores o rangos
- Rangos y mensajes de validación: `src/domain/validation.ts`.
- Colores: `src/theme/colors.ts`. La prueba de contraste falla si un color nuevo no se lee bien.
- Palabras de los comandos de voz: `src/domain/voiceCommands.ts` (y sus pruebas).

## Actualizar Expo / dependencias
- Una vez por versión de Expo (unas tres al año): `npx expo install expo@latest` y luego `npx expo install --fix`.
- Lee la guía de actualización de esa versión en docs.expo.dev, corre las pruebas y prueba en el teléfono.
- Instala dependencias siempre con `npx expo install <paquete>` para obtener versiones compatibles.

## Problemas frecuentes
| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| "No funciona en Expo Go" | Usa módulos nativos | Instala el APK o una development build |
| Los comandos de voz no responden | Permiso negado o sin servicio de voz de Google | Ajustes del teléfono → Apps → TIMER → Micrófono; instala/actualiza la app de Google |
| No hay voz en el conteo | Falta la voz en español del sistema | Ajustes del teléfono → Texto a voz → descarga Español |
| No llegan avisos en segundo plano | Notificaciones desactivadas | Ajustes del teléfono → Apps → TIMER → Notificaciones |
