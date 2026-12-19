# TIMER

App móvil para llevar los tiempos de una rutina de gimnasio: rondas, series, trabajo y descanso, con conteo en voz alta y control por voz. Android e iOS desde un solo código (React Native + Expo SDK 58). Funciona sin internet y sin cuentas.

<p align="center"><img src="assets/icon.png" width="160" alt="Logo de TIMER: oso perezoso con reloj"></p>

## Funciones

| Módulo | Qué hace |
| --- | --- |
| M1 Configuración | Rondas (1–99), ejercicios por ronda (1–99), tiempo ejercicio (5 s–60 min), descanso entre ejercicios y entre rondas (0–30 min), preparación (0–60 s). Lista opcional de nombres de ejercicios (se muestran y se anuncian en voz; si son menos que los ejercicios por ronda, se repiten en orden). Calcula la duración total. |
| M2 Pantalla activa | La pantalla no se apaga mientras el reloj corre o está en pausa. |
| M3 Comandos de voz | "Dale play" inicia o reanuda, "Detente" pausa, "Stop" termina. Se activa en Ajustes o con el micrófono de la pantalla del reloj. |
| M4 Perfiles | Crear, ver, editar, duplicar, marcar favorito, buscar, filtrar por etiqueta y eliminar (con confirmación). Historial de entrenamientos y respaldo en archivo. |
| M5 Conteo en voz alta | Cuenta "5, 4, 3, 2, 1" antes de terminar cada fase. El segundo de inicio se ajusta (0–10, por defecto 5) en Ajustes o por perfil. |

Además: modo claro y oscuro, navegación deslizando entre Perfiles, Timer y Ajustes, orientación vertical u horizontal, tabletas, sonido y vibración en cada cambio de fase, y avisos si la app queda en segundo plano.

## Empezar (desarrollo)

Requisitos: Node.js 22 o superior, y un teléfono Android con depuración USB o un emulador.

```bash
npm ci                 # instala dependencias
npm test               # 49 pruebas automáticas
npm run typecheck      # verificación de tipos
npx eslint .           # estilo y errores comunes
npx expo run:android   # compila e instala en el teléfono conectado (requiere Android Studio)
```

La app usa módulos nativos (reconocimiento de voz, SQLite, notificaciones), así que **no funciona en Expo Go**: se necesita una compilación propia (APK o "development build").

`npm run web` abre una vista previa en el navegador útil para revisar pantallas; ahí la voz y la vibración dependen del navegador.

## Documentación

- [Arquitectura y base de datos](docs/ARQUITECTURA.md)
- [Generar el APK y publicar en Google Play / App Store](docs/APK_Y_PUBLICACION.md)
- [Pruebas en el teléfono](docs/PRUEBAS_EN_TELEFONO.md)
- [Mantenimiento](docs/MANTENIMIENTO.md)

## Estructura

```
src/
  app/            Pantallas (Expo Router): inicio con pestañas, reloj, editor de perfil, historial
  components/     Botones, campos, diálogos, logo y las tres páginas principales
  domain/         Lógica pura: motor del timer, conteo, comandos de voz, validaciones
  data/           SQLite: migraciones, repositorios, respaldo
  services/       Voz, sonido, vibración, notificaciones, archivos de respaldo
  hooks/          useTimerRunner (reloj + efectos) y useVoiceCommands
  store/          Estado global (Zustand)
  theme/          Paleta clara/oscura
__tests__/        Pruebas automáticas
```
