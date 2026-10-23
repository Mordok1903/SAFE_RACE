# Resultados de pruebas
Actualizado: 23 de octubre de 2026, hora de Perú.

## Verificación vigente para la presentación
Entorno final: Windows, Node 24.19.0, Next.js 16.3.6 con Webpack y Arduino ESP32 3.2.0.

| Comprobación | Resultado |
|---|---|
| Vitest | 116 pruebas en 7 archivos: todas pasan. Última ejecución 00:42 del 23 de octubre. |
| TypeScript | Código 0; confirmado también por el build final del aplicativo original. |
| ESLint | Código 0, sin errores ni advertencias de código. |
| Compilación web | Código 0 en SAFE_RACE original, rutas generadas; versión compilada en localhost:3000. |
| Firmware 2.0.0 ESP32-S3 | Código 0; 1 142 958 bytes de programa (87 %), 46 452 bytes de variables globales (14 %). No se grabó la placa. |
| Manual | 30 páginas y 28 secciones; versión web, Markdown y PDF. Páginas renderizadas y revisadas visualmente. |
| Interfaz conectada | Panel del propietario y acceso con corredor de prueba; QR integrado, historial, seguimiento ESP32 y pantalla SOS. Sin enviar SOS ni cambios de carrera. |
| Persistencia en esta revisión | Recarga en Inscripciones del organizador y Seguimiento del corredor conserva ruta y sesión. QR abierto del organizador se recupera tras recargar. |
| PostgreSQL/RLS | Se conservan las 42 comprobaciones de la revisión previa; no se repitieron en esta ampliación. |

Los 26 casos nuevos cubren validaciones UTF-8, redes y credenciales del accesorio, protocolo USB fragmentado, correlación de respuestas, liberación del puerto, fecha en Perú y calidad GPS. Utilizan un transporte simulado: no demuestran un intercambio real con la placa.

Evidencia actual de pantallas: docs/presentation-ui-results.json. Informe de alcance: docs/PRESENTATION_READINESS.md. No se guardó la contraseña del corredor en documentación ni código.

## Estado de Supabase y del accesorio
La web conectada muestra al accesorio con firmware 1.0.1-wifi y comunicaciones ya recibidas por el proyecto remoto. Eso corrige la incertidumbre del informe histórico sobre si el receptor había llegado a funcionar. No prueba que los escenarios de red estén completos ni que toda migración esté instalada; no se deben volver a aplicar migraciones a ciegas.

No se aplicó ninguna migración remota durante esta ampliación. USB, NVS y panel de teléfono son cambios de web/firmware que no requieren una nueva migración de Supabase. La placa aún necesita recibir firmware 2.0.0 y una prueba física de USB, reinicio, portal de celular y seguimiento en campo.

Se revisaron las pantallas con datos existentes sin crear partidas, retiros, llegadas, alertas SOS ni credenciales nuevas. No se ejecutó la limpieza SQL. La cámara, correos de recuperación, cuatro roles con cuentas reales, batería/autonomía y una carrera completa siguen pendientes.

## Evidencia histórica de la revisión anterior
Los resultados de 90 pruebas y firmware anterior que siguen corresponden al 22 de octubre; el resumen vigente es el de arriba.

Fecha de trabajo: 22 de octubre de 2026. Entorno: Windows, Node 22.16.0, Arduino ESP32 3.2.0, PostgreSQL 17 en contenedor desechable.

## Ejecución confirmada
| Comprobación | Resultado |
|---|---|
| Vitest | 90 pruebas, 6 archivos, todas pasan; incluye ampliación de persistencia y sesión |
| TypeScript | tsc --noEmit: código 0 |
| ESLint | código 0 después de correcciones |
| PostgreSQL/RLS | 42 comprobaciones pasan, incluidas las cuatro ampliadas |
| Firmware ESP32-S3 | Compila: 1 091 582 bytes de programa (83%); 45 932 bytes de variables globales (14%) |
| Build Next.js del destino | PASA, Next.js 16.3.6 / Turbopack, salida 0; rutas generadas |
| Ejecución local HTTP | 14 comprobaciones anónimas pasan; páginas, redirecciones y controles de acceso |

Pruebas del motor: las 21 existentes, seis regresiones que fallaban en el código anterior y seis casos de calidad de hardware. El receptor/navegación aporta 33 casos adicionales. Son pruebas de lógica y contratos HTTP; no demuestran una conexión física al Supabase remoto.

La suite SQL usa roles anon/authenticated/service_role, RLS activado y sesiones authenticated sin rolsuper/rolbypassrls. Verifica aislamiento, bloqueos de escritura, aprobación/QR, SAFE, SOS, asignación, perfiles, rutas, accesorios, revocación, cupo concurrente y actualización después de la antigua 003. Algunas mutaciones del fixture usan postgres para preparar el escenario; no se interpretan como operaciones autorizadas de un usuario.

Evidencia estructurada: tests/vitest-results.json, tests/db/results.json y tests/runtime-results.json. El contenedor no publica puertos ni utiliza credenciales de la base remota.

## Ampliación: navegación y persistencia

Compilación final de esta ampliación: Next.js 16.3.6 / Webpack en la copia de revisión, código 0, tipos y generación de rutas completados. El build Turbopack de la tabla anterior corresponde a la verificación previa de integración del accesorio. Se conserva el servidor de desarrollo del aplicativo original.

Se agregaron 21 casos de persistencia y navegación y tres del proxy de sesión: aislamiento de borradores por cuenta/evento, caducidad, datos del servidor modificados, almacenamiento inválido, limpieza acotada, destinos internos, encabezado de retorno confiable y conservación de cookies/caché privada en renovaciones múltiples. La suite total de 90 casos termina con código 0.

En el aplicativo original se confirmó la apertura de Inscripciones, la credencial QR dentro de su tarjeta y su recuperación al recargar sin cambiar de dirección ni perder la sesión. También se verificó la recuperación de borradores en Crear evento, Configuración y Ruta, y el acercamiento del mapa; los valores temporales se descartaron sin enviar cambios al servidor. Tres solicitudes HTTP anónimas adicionales conservan exactamente el destino en la redirección al acceso. Evidencia: tests/routing-http-results.json y tests/routing-manual-results.json. TypeScript y ESLint finalizan con código 0. Detalles y límites en docs/ROUTING_AND_PERSISTENCE.md. No se forzó la expiración real de la sesión ni se probó un cierre de sesión en la cuenta del usuario.

## Reproducir SQL en un contenedor nuevo
Con Docker en ejecución y desde la carpeta del aplicativo:
```powershell
docker run -d --rm --name saferace-dev-20261022 --label saferace.test=1 -e POSTGRES_PASSWORD=local-test-only -e POSTGRES_DB=saferace_test postgres:17-alpine
npm run test:db
docker stop saferace-dev-20261022
```
Espera a que PostgreSQL esté listo antes de ejecutar la suite. Usa un contenedor nuevo cada vez: la suite crea sus propios esquemas, usuarios ficticios y una segunda base saferace_upgrade. No apuntes el contenedor de pruebas a datos que quieras conservar.

## Aceptación T01–T35
“Parcial” significa que existe evidencia local de una parte del caso; no se declara que todo el recorrido esté comprobado.

| ID | Evidencia disponible / pendiente |
|---|---|
| T01 | Tipos, lint, pruebas y compilación firmware pasan; build final indicado arriba. Instalación desde cero no repetida. |
| T02 | Retorno interno protegido y código de inscripción; recorrido público/login pendiente. |
| T03 | Perfil creado por trigger probado en SQL; confirmación ON/OFF real pendiente. |
| T04 | Código de recuperación implementado; envío y enlace de correo pendientes. |
| T05 | Organización genera exactamente un OWNER en SQL. |
| T06 | Escrituras administrativas directas y aprobación/SAFE sin rol rechazadas en SQL. |
| T07 | Lectura de otro participante y roster de otra organización rechazados en SQL. |
| T08 | Casos de operador/respondedor/organizador probados; matriz completa por interfaz pendiente. |
| T09 | Acceso anónimo devuelve 401 en HTTP local; participante y cuatro roles con sesiones reales pendientes. |
| T10 | Dos sesiones compiten por el último cupo: exactamente una solicitud aceptada. |
| T11 | Evento cerrado rechazado en SQL; ventanas adicionales pendientes de recorrido conectado. |
| T12 | Aprobar dos veces deja un solo QR activo en SQL. |
| T13 | Escaneo inválido auditado; cámara y token revocado/de otro evento pendientes de prueba completa. |
| T14 | RPC atómica implementada; reintentos SQL y concurrencia completa de escaneo según suite. |
| T15 | Censo por RPC y UI conservan corredores sin GPS; nueva inscripción en Realtime pendiente. |
| T16 | Coordenadas cero validadas en contrato; snapshot ordenado y reconexión implementados, Realtime real pendiente. |
| T17 | SOS sin GPS y deduplicación probados en SQL. Permiso GPS denegado en teléfono pendiente. |
| T18 | Reintentos idempotentes y errores del receptor probados; corte real de red del SOS pendiente. |
| T19 | Motor: ventanas de desvío cubiertas por pruebas deterministas. |
| T20 | Motor: precisión, regreso, silencio y muestras antiguas cubiertos. |
| T21 | Motor: detención con ruido y avance/velocidad cubiertos. |
| T22 | Motor: ausencia desde partida, pérdida y reenvío antiguo cubiertos. |
| T23 | Worker independiente y persistencia atómica implementados; operación prolongada con panel cerrado y evaluaciones simultáneas pendientes. |
| T24 | Errores de persistencia se propagan y no se cuentan como creación; inyección conectada pendiente. |
| T25 | Asumir/resolver con roles y notas probado en SQL; todos los controles de UI pendientes. |
| T26 | Motor respeta resoluciones en regresiones deterministas. |
| T27 | Meta repetida produce una llegada en SQL. |
| T28 | SAFE desde RACING o con alerta activa es rechazado en SQL. |
| T29 | SAFE tras llegada y resolución probado; recorrido de retiro completo pendiente. |
| T30 | Trigger y RPC derivan/comprueban asociaciones; intentos de todas las combinaciones pendientes. |
| T31 | Ruta con puntos repetidos rechazada; cambio de versión deja una activa en SQL. |
| T32 | Demo exige entorno, evento y actor; rechazo de RPC desde respondedor probado. Recorrido de escenarios pendiente. |
| T33 | Reset/previsualización SQL y seed reformulado; seed repetido real pendiente. |
| T34 | Pendiente teléfono HTTPS, cámara y GPS físicos. |
| T35 | Base rechaza muestra de accesorio después de llegada y token revocado. Sincronización de pantalla y parada física pendientes. |

## Alcance histórico de Supabase y hardware
En aquella revisión no se aplicaron migraciones remotas, no se enviaron correos ni se crearon usuarios remotos o se cargó firmware a la placa. Posteriormente la interfaz conectada mostró recepción real del accesorio con firmware 1.0.1; esa evidencia se describe en la actualización del 23 de octubre. No se han verificado físicamente todos los escenarios de red ni el firmware 2.0.0.




