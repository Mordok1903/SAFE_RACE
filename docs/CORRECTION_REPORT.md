# Informe de correcciones — Codex
Fecha: 22 de octubre de 2026. Fuente: carpeta local SAFE_RACE; no se utilizó GitHub como estado del aplicativo.

## Resultado y alcance
Se implementaron las operaciones autoritativas, mejoras de interfaz y receptor de accesorios. Las migraciones se ensayaron con datos ficticios en PostgreSQL 17. La instalación del usuario en Supabase no se modificó. La comprobación completa requiere aplicar SQL, desplegar la función y realizar el recorrido físico.

| ID | Implementación y evidencia | Estado de aceptación |
|---|---|---|
| C01 | Herramientas existentes conservadas, tipado, pruebas nuevas y worker real | Ver resultados actuales en TEST_RESULTS |
| C02 | Revocación de escrituras directas, RLS de lectura, RPC verificadas (004) | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR en Supabase remoto; permisos probados localmente |
| C03 | API con sesión/rol o secreto; worker fuera del navegador; servicio compartido | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR en ejecución conectada |
| C04 | Desvío, detención, NO_GPS, recuperación, antigüedad e incertidumbre; pruebas deterministas | IMPLEMENTADO_Y_VERIFICADO para los casos de motor de la suite; aceptación de campo pendiente |
| C05 | SOS sin GPS, recibos idempotentes; GPS con confirmación/reintento/estado; fuente única | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR en navegador/dispositivo real |
| C06 | Censo completo, coordenadas cero, snapshot filtrado, reconexión, fechas/calidad | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR en Realtime desplegado |
| C07 | Demo sobre ruta real, servidor ENABLE_DEMO, actor y evento comprobados | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR en flujo web |
| C08 | Meta/retiro y SAFE comprobados/atómicos; UI diferenciada | IMPLEMENTADO_Y_VERIFICADO en SQL ficticio; UI remota pendiente |
| C09 | Aprobación+QR, intención de escaneo, auditoría inválidos y ruta transaccional | IMPLEMENTADO_Y_VERIFICADO en casos SQL locales; cámara física pendiente |
| C10 | Trigger de perfil en signup, formulario de perfil, confirmación y recuperación | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR con correo real ON/OFF |
| C11 | Roles efectivos en RPC y navegación; último OWNER protegido | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR para matriz completa; casos de seguridad SQL probados |
| C12 | Acciones de alerta con motivo/responsable; historial de participante e incidentes | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR en flujo web completo |
| C13 | Cupos serializados, ventana, estado y perfil; solicitud idempotente | IMPLEMENTADO_Y_VERIFICADO en concurrencia SQL local; recorrido público pendiente |
| C14 | Seed explícito sin contraseña fija; reset transaccional limitado y confirmación | IMPLEMENTADO_PENDIENTE_DE_VERIFICAR del seed en entorno destino; reset SQL probado |

## Archivos principales
- supabase/migrations/004_authoritative_operations.sql y 005_devices_and_remote_ingestion.sql.
- supabase/functions/device-positions/index.ts y _shared/device-handler.ts.
- src/lib/alerts/engine.ts, service.ts y scripts/alerts-worker.ts.
- src/app/api/devices/positions, api/alerts/evaluate, api/demo/position.
- Formularios y páginas de autenticación, perfil, equipo, evento, solicitudes, QR, escáner, ruta, mapa, incidentes, llegada/retiro, configuración, demo y dispositivos.
- firmware/SafeRaceGPS y docs/ESP32_GUIDE.md.
- tests/audit-regressions.test.ts, device-handler.test.ts, hardware-quality.test.ts y tests/db/integration.mjs.

## Decisiones
La misma URL pública HTTPS sirve para misma red, redes distintas y hotspot. No se expone la PC. La clave maestra de Supabase permanece del lado servidor; cada accesorio tiene token revocable.
El NEO-6M puede aportar hAcc mediante UBX. Sin ese dato no se inventa una precisión a partir de HDOP.
El proceso automático de alertas debe seguir activo en la PC hasta que se despliegue también un evaluador programado fuera de ella.

## Pendientes externos
SQL y función en Supabase, URL de retorno y correos de Auth, sesiones reales de los cuatro roles, permisos de cámara/GPS en teléfono HTTPS, prueba de redes, calidad UBX, alimentación y autonomía. No se declara cerrada toda la aceptación T01–T35 mientras falten estas comprobaciones.
