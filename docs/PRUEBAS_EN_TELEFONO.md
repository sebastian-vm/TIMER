# Pruebas en el teléfono

Estas funciones dependen del hardware y no se pueden comprobar en las pruebas automáticas. Hazlas con el APK instalado.

## M2 Pantalla activa
- [ ] Pon el bloqueo automático del teléfono en 30 segundos.
- [ ] Inicia una rutina de 2 minutos y no toques nada: la pantalla debe seguir encendida.
- [ ] Pausa y espera 1 minuto: sigue encendida.
- [ ] Termina la rutina y sal: ahora sí debe apagarse a los 30 s.

## M5 Conteo en voz alta
- [ ] Ajustes → "Probar conteo": se escucha "5, 4, 3, 2, 1" en español.
- [ ] En una rutina, el conteo empieza faltando 5 s en el trabajo y en el descanso.
- [ ] Cambia el valor a 3 y verifica que empiece en 3. Con 0 no cuenta.
- [ ] Apaga "Contar también en los descansos": solo cuenta en preparación y trabajo.
- [ ] Un perfil con conteo propio usa su valor, no el de Ajustes.
- [ ] Con música sonando, la voz se escucha y la música baja de volumen un momento.

## M3 Comandos de voz
- [ ] Activa los comandos en Ajustes y acepta el permiso de micrófono.
- [ ] En la pantalla del reloj aparece "Escuchando…".
- [ ] "Detente" pausa. "Dale play" reanuda. "Stop" termina y muestra el resumen.
- [ ] Repite con música de fondo a volumen normal de gimnasio.
- [ ] Niega el permiso de micrófono: la app avisa y los botones siguen funcionando.
- Nota: en algunos Android el sistema emite un pitido corto cada vez que el micrófono se reactiva. Es del servicio de voz de Google, no de TIMER.

## Segundo plano
- [ ] Con una rutina corriendo, sal a la pantalla de inicio: llegan avisos en cada cambio de fase.
- [ ] Vuelve a la app: el reloj marca el tiempo correcto.

## Respaldo
- [ ] Crear respaldo → guárdalo en Drive o envíatelo.
- [ ] Borra un perfil, restaura con "Agregar a mis datos": vuelve el perfil.
