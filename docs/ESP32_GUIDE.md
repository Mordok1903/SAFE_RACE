# ESP32-S3 + NEO-6M · Firmware Safe Race 2.0.0
Actualización preparada el 22 de octubre de 2026.

## Qué cambia
Las redes y la vinculación pueden guardarse desde Dispositivos por USB. Se conservan en Preferences/NVS del accesorio y no se envían a Supabase. Se admiten hasta cinco redes personales de 2,4 GHz. Para cambios desde el celular se activa explícitamente un panel Wi-Fi local protegido durante diez minutos. La prueba de compilación no demuestra esos dos recorridos físicos; hay que validarlos en la placa antes del campo.

## Cargar una sola vez
1. Conserva la carpeta firmware/SafeRaceGPS completa: SafeRaceGPS.ino, Provisioning.h y config.h. El archivo privado config.h existente no se sobrescribe con esta entrega. Si preparas otra placa, copia config.example.h como config.h; las redes y el token pueden quedarse con sus ejemplos y configurarse luego por USB.
2. Abre SafeRaceGPS.ino en Arduino IDE. Selecciona ESP32S3 Dev Module y el puerto que ya funcionó con tu placa. Conserva sus opciones USB. No cambies pines o particiones innecesariamente.
3. Instala TinyGPSPlus si falta. El firmware usa las bibliotecas Wi-Fi, HTTP, TLS, Preferences, WebServer y cJSON de Arduino ESP32. Compilado con Arduino ESP32 3.2.0.
4. Sube el programa. No se ha grabado la placa automáticamente.
5. Cierra el Monitor Serie y abre Safe Race en Chrome o Edge de escritorio, sobre localhost o HTTPS. El navegador integrado puede no ofrecer Web Serial.
6. En Dispositivos pulsa Conectar accesorio por USB, elige su puerto y espera. La primera lectura puede demorarse si hay un intento HTTPS en curso.
7. Configura redes y guarda la vinculación. No hace falta otra carga del programa para cambiar de router o hotspot. El firmware da prioridad a lo guardado en NVS sobre los valores de respaldo de config.h.

## Configuración desde la PC
1. Escribe el nombre exacto de la red; no recortes espacios ni añadas caracteres.
2. Escribe una clave personal de 8 a 63 bytes; SSID de 1 a 31 bytes. Los caracteres con tilde pueden ocupar más de un byte.
3. Agrega otras redes si necesitas respaldo; máximo cinco. Una clave vacía mantiene la existente solo para el mismo nombre de una red guardada.
4. Pulsa Guardar redes en el accesorio y espera la confirmación de almacenamiento.
5. Pulsa Actualizar estado para comprobar asociación e IP. Luego comprueba Última comunicación en la lista de accesorios.
6. Para un corredor o evento nuevo genera una credencial del accesorio, abre Vincular una credencial y pulsa Guardar vinculación en el accesorio. Cambiar solo Wi-Fi no requiere renovar una credencial vigente.

## Configuración desde el celular
1. Antes de salir, conecta por USB y pulsa Desde el celular > Activar configuración para celular > Mostrar clave y QR de acceso.
2. Guarda privadamente el nombre SafeRace y su clave local. Se mantiene en la placa después de reiniciar.
3. En campo, con la placa ya encendida, mantén BOOT al menos tres segundos y suelta. Si hay una petición de red en curso, puede tardar en atender el botón; vuelve a intentar si no aparece la red temporal. No mantengas BOOT al encender.
4. Únete desde el celular a la red temporal y acepta permanecer aunque no tenga Internet.
5. Abre http://192.168.4.1, ingresa SSID y clave de tu router/hotspot y pulsa Guardar red y volver a conectar.
6. El panel agrega o actualiza esa red y conserva las otras; se cierra tras guardar o a los diez minutos. Vuelve a Internet y comprueba la recepción en Safe Race.
7. Durante la configuración local se pausa la transmisión de posiciones. No actives el panel en carrera sin coordinarlo con el equipo.
8. Si el mismo teléfono da Internet por hotspot, puede no permitir unirse a la vez al accesorio. Usa otro teléfono para configurar o prepara las redes por USB.

## Redes
PC y ESP32 pueden usar la misma red, redes diferentes o hotspot con Internet. Ambos deben poder acceder a Supabase remoto. El GPS recibe satélites y no aporta Internet. El formulario no admite redes de 5 GHz solamente, portales cautivos ni cuentas institucionales. El panel local del accesorio no publica la web de la PC: los demás teléfonos necesitan una dirección HTTPS accesible para entrar a la aplicación.

## Conexiones del prototipo que ya produjo datos
Conectar con alimentación desconectada.
| GPS | ESP32-S3 |
|---|---|
| VCC | 3V3 de la configuración que ya produjo NMEA válido |
| GND | GND |
| TX | GPIO16 |
| RX | GPIO17 |

TX y RX se cruzan. La conexión RX del GPS permite solicitar UBX-NAV-POSLLH para hAcc. Las placas fotografiadas son módulos de terceros; la estabilidad de alimentación se comprueba físicamente. No conectes señales UART de 5 V a los GPIO. La prueba por LiPo/TP4056, regulación, autonomía y encapsulado sigue pendiente.

## Orden operativo
Crear evento y ruta real, publicar, solicitar inscripción, aprobar y mostrar QR, asignar accesorio y configurar su conexión. Registrar check-in, poner evento En curso y confirmar partida. Antes de la salida, las muestras se reciben como comunicación del accesorio sin insertar posiciones de carrera.

En Mapa en vivo comprueba origen ESP32, fecha y calidad. Al llegar o retirarse, registrar la operación, atender alertas y confirmar cierre seguro. Una credencial revocada no se recupera al reiniciar; hay que guardar otra vigente para la inscripción correcta.

## Calidad y reintentos
- Antena con cara cerámica hacia cielo abierto. No esperar precisión estable bajo techo o junto a paredes.
- HDOP no tiene unidades: no se convierte arbitrariamente a metros. La incertidumbre procede de hAcc UBX si el mensaje tiene checksum válido, es reciente y coincide con la posición NMEA.
- Sin hAcc se conserva la coordenada con incertidumbre no informada. El motor no calcula desvío/detención con metros inventados.
- La UART tiene un lector dedicado. Cola RAM de doce muestras, UUID idempotente, reintentos con espera creciente y descarte de muestras con más de 60 segundos en cola; no es almacenamiento permanente.
- TLS valida certificados y requiere sincronización de hora. No se usa setInsecure.
- El SOS se solicita desde la web y funciona sin posición, pero requiere conexión al servidor. No se agregó un botón físico SOS.

## Validación pendiente en el accesorio
Cargar firmware2.0.0, configurar por USB, reiniciar y comprobar persistencia, activar el portal desde BOOT y guardar una red desde un teléfono, verificar reconexión y recepción por hotspot. Después realizar recorrido, SOS acordado, llegada/retiro y cierre seguro. Compilar y pasar pruebas de software no sustituye estas comprobaciones.


