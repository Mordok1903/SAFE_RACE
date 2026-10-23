# Arquitectura de Safe Race
Actualizado: 22 de octubre de 2026.

## Flujo
```text
NEO-6M -> UART -> ESP32-S3 -> Wi-Fi/hotspot -> HTTPS Edge device-positions
                                                    |
Navegador local -> Next.js + Supabase Auth ----------> Supabase/PostgreSQL
                                                    |
Worker en PC -> motor de alertas -> RPC atómica -----+
                                                    |
Mapa y paneles <- Realtime + instantáneas ------------+
```

La PC no tiene que estar en la misma red del accesorio. Ambos acceden al mismo proyecto Supabase con Internet. El receptor funciona sin Next.js; la evaluación automática aún requiere el worker encendido en la PC.

## Límites de confianza
La web usa sesión Auth y políticas de lectura. Todas sus escrituras de negocio pasan por funciones RPC que vuelven a comprobar usuario, organización, rol y estado. Los helpers no se exponen como operaciones privilegiadas arbitrarias.
La credencial de cada accesorio es aleatoria y revocable. El servidor guarda su SHA-256, identifica la inscripción desde ese hash y deriva el evento. El firmware no decide event_id/registration_id ni contiene la clave de servicio.
La Edge Function usa la clave de servicio únicamente para rpc_ingest_device. Rechaza campos administrativos, cuerpos mayores a 8 KiB, fechas/formas inválidas y credenciales incorrectas.
El API local /api/devices/positions reutiliza exactamente el handler para diagnósticos; el firmware entregado utiliza la función pública HTTPS.

## Consistencia
Las operaciones serializan por fila del evento y luego de la inscripción, evitando cupos concurrentes y cierres parciales. Las muestras tienen UUID; repetir el envío conserva una posición. Los SOS mantienen recibos de idempotencia. La base vuelve a comprobar estado al guardar GPS o alertas.
Las versiones de ruta se insertan completas y se activan dentro de una transacción. Los fallos no desactivan la ruta anterior.
El evaluador procesa ventanas de muestras paginadas, utiliza la hora de captura y recepción y descarta muestras demasiado antiguas para tratarlas como actuales. La inserción de alerta confirma si realmente creó una nueva.

## Calidad
hAcc de UBX se conserva en metros cuando es válido; HDOP de NMEA se conserva sin unidad. Sin incertidumbre métrica no se calculan desvío/detención. La liveness del GPS puede utilizar un fix de hardware con satélites y HDOP adecuados.
El mapa muestra fecha completa, fuente y calidad; su censo incluye corredores sin posición. Al reconectar recupera una instantánea filtrada por evento.

## Operación
No hay despliegue remoto automático, recepción celular ni almacenamiento persistente en el accesorio. No se ha validado autonomía de batería ni resistencia ambiental. El firmware compila para ESP32-S3, pero debe probarse en la placa real.
