# Arquitectura y base de datos

## Capas

1. **Pantallas** (`src/app`, `src/components`): muestran datos y reciben toques. No contienen reglas de negocio.
2. **Estado** (`src/store/appStore.ts`): ajustes, configuración actual, perfil cargado, rutina activa y mensajes.
3. **Dominio** (`src/domain`): funciones puras, sin React ni dependencias de plataforma. Es lo más probado.
   - `timerEngine.ts`: arma la lista de fases y calcula el estado con la hora real del sistema (`Date.now()`). Por eso el reloj no se desfasa aunque los "ticks" se retrasen o la app pase un rato en segundo plano.
   - `countdown.ts`: decide qué número decir y evita repetirlo.
   - `voiceCommands.ts`: interpreta el texto reconocido y gana el último comando dicho. Un filtro de 1,5 s evita ejecutar dos veces el mismo comando.
   - `validation.ts`: reglas y rangos (Zod), con mensajes en español.
4. **Servicios** (`src/services`, `src/hooks`): voz (expo-speech), reconocimiento (expo-speech-recognition), sonido (expo-audio), vibración (expo-haptics), pantalla activa (expo-keep-awake), notificaciones (expo-notifications), archivos (expo-file-system, expo-sharing, expo-document-picker).
5. **Datos** (`src/data`): SQLite local con migraciones numeradas y repositorios.

## Secuencia de fases

Preparación → (Ejercicio → Descanso) × ejercicios por ronda → Descanso largo → … → última serie (sin descanso al final). Las fases de 0 segundos se omiten. Si el descanso largo es 0, entre rondas se usa el descanso corto.

## Base de datos (SQLite, archivo `timer.db`)

| Tabla | Contenido | Relaciones |
| --- | --- | --- |
| `profiles` | Rutinas guardadas: nombre único, rondas, ejercicios por ronda, tiempos, lista de nombres de ejercicios (JSON, migración v2), conteo propio, favorito, fechas | — |
| `tags` | Etiquetas (nombre único) | — |
| `profile_tags` | Qué etiquetas tiene cada perfil | Muchos a muchos; se borra con el perfil |
| `workout_sessions` | Historial: fecha, perfil, rondas/series hechas, trabajo total, completado o detenido | `profile_id` queda nulo si se borra el perfil; el nombre se copia para no perder el registro |
| `settings` | Ajustes (clave/valor JSON) y última configuración usada | — |

- Los rangos se validan dos veces: en la app (Zod) y en la base (restricciones `CHECK`).
- Todas las consultas son parametrizadas (sin inyección SQL). La búsqueda escapa `%` y `_`.
- La versión del esquema se guarda en `PRAGMA user_version`. Las migraciones están en `src/data/migrations.ts`.

## Respaldo

"Crear respaldo" genera un JSON con versión de esquema (perfiles, etiquetas, historial y ajustes) y abre el menú de compartir. "Restaurar" valida todo el archivo antes de tocar la base y permite **agregar** (omite perfiles con el mismo nombre) o **reemplazar todo**. La importación corre en una transacción: si algo falla no queda a medias.

## Seguridad y privacidad

- Sin cuentas, servidores ni API keys: no hay credenciales que proteger ni datos que salgan del teléfono.
- No se piden datos personales.
- El micrófono solo se usa con los comandos de voz activos y en la pantalla del reloj. El audio no se graba. El reconocimiento lo hace el servicio de voz del sistema (Google en Android, Apple en iOS); según el teléfono puede procesarse en el dispositivo o en los servidores de ese servicio.
- Toda entrada (formularios y archivos importados) se valida antes de guardarse.
- Si en el futuro se agrega sincronización en la nube: autenticación, tokens en `expo-secure-store`, claves solo en el servidor y cifrado en tránsito.

## Pruebas automáticas

`npm test` ejecuta 49 pruebas: motor del timer (secuencia, pausa, segundo plano, fin), conteo, comandos de voz, validaciones, contraste de colores (WCAG AA) y la base de datos con SQL real (CRUD, búsqueda, filtros, relaciones, respaldo). Las pruebas de datos usan el SQLite integrado de Node (`test/nodeDb.ts`) con las mismas consultas de la app.
