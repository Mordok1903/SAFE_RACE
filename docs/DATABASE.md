# Base de datos — Safe Race
Actualizado: 22 de octubre de 2026.

## Migraciones
Base original: 001_initial_schema.sql y 002_fix_relations.sql.
Actualización autoritativa: 004_authoritative_operations.sql; accesorios: 005_devices_and_remote_ingestion.sql.
La 003 antigua queda sustituida y sus RPC se revocan. Se verifica la actualización tanto con 003 previamente aplicada como sin ella.

## Entidades
Se conservan perfiles, organizaciones, membresías, eventos, rutas/versiones, puntos, inscripciones, QR, escaneos, estados, posiciones, alertas, acciones y llegadas.
Nuevas:
- sos_requests: recibos de solicitud SOS para reintentos idempotentes.
- demo_runs: reinicios controlados de eventos demo.
- gps_devices: vínculo de accesorio con una inscripción, hash, revocación, última comunicación y calidad de fix.
- device_actions: provisión y revocación auditadas.

gps_positions agrega event_id, source, sample_id, device_id, HDOP, satélites y calidad de fix. accuracy_meters puede ser NULL. received_at se deriva en servidor. Las muestras antiguas se conservan como históricas, no como señal actual.
registrations.tracking_source elige BROWSER o ESP32; asignar un accesorio evita transmisiones simultáneas desde el navegador.
qr_scans permite inscripción NULL exclusivamente para registrar intentos inválidos sin asociar datos de otro evento.

## Acceso
RLS para lecturas según participante/organización. Las sesiones anon y authenticated no reciben INSERT/UPDATE/DELETE sobre las tablas de negocio. Las operaciones comprobadas son las RPC otorgadas expresamente al final de 004 y 005. No se permite leer hashes de dispositivos desde la web.

| Operación | Rol mínimo |
|---|---|
| Perfil propio, solicitar inscripción, SOS, GPS propio y retiro propio | Participante autenticado con estado válido |
| Organización inicial | Usuario autenticado; genera un OWNER |
| Equipo y conservación de último OWNER | OWNER |
| Crear/configurar evento, aprobar/rechazar, ruta, SAFE, provisión/revocación | OWNER / ORGANIZER |
| Check-in, partida, llegada y retiro operativo | OWNER / ORGANIZER / OPERATOR |
| Reconocer, asumir alerta libre, atender/resolver la propia | RESPONDER, además de roles superiores |
| Ingesta desde accesorio / persistir alertas detectadas / reset demo | service_role; validaciones internas adicionales |

El parámetro de responsable debe pertenecer a la misma organización. RESPONDER no reasigna alertas ajenas ni resuelve una sin asignación propia.

## Transacciones principales
rpc_request_registration bloquea el evento para cupos; rpc_registration_action reúne aprobación/código/QR o llegada/estado/historial; rpc_scan_credential comprueba intención y audita errores.
rpc_save_route cambia una versión íntegra; rpc_alert_action registra atención; rpc_send_sos permite ubicación desconocida y conserva idempotencia.
rpc_close_safe no se utiliza: el cierre es rpc_registration_action con p_action=SAFE y comprueba alertas.
rpc_reset_demo limita toda eliminación a un evento con is_demo, preserva el historial de estados y rota sus credenciales. Solo ejecuta si p_execute y p_confirm coinciden con el UUID elegido.
