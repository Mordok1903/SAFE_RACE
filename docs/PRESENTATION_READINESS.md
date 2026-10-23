# Preparación de Safe Race para la exposición y prueba de campo
Trabajo del 22 al 23 de octubre de 2026. Cambios locales; sin publicación en GitHub.

## Entregables
- Interfaz uniforme en español, navegación por evento y ayudas hacia el manual.
- Estados, fuente de ubicación, antigüedad e incertidumbre diferenciados. Las cifras proceden del servidor y los errores no se presentan como listas vacías.
- Credencial QR individual dentro de Inscripciones y del panel del corredor.
- Confirmación en partida, rechazo, retiro, llegada, cierre seguro, revocación y cambios críticos del estado del evento.
- Configuración USB en Dispositivos con Web Serial, validación de redes y lectura de confirmaciones del accesorio.
- Firmware 2.0.0: hasta cinco redes y vinculación en NVS; panel temporal protegido para celular, activado por USB o BOOT después del encendido.
- Recepción de accesorios actualizada automáticamente sin perder la conexión USB; botón independiente de Actualizar estado.
- Manual web /manual, fuente src/content/manual.json, copia Markdown docs/MANUAL_USUARIO.md y PDF de 30 páginas y 28 secciones.
- INICIAR_SAFE_RACE.bat y docs/INICIO_LOCAL.md para web compilada y evaluador.
- docs/LIMPIAR_PRUEBAS_ANTERIORES.sql con vista previa predeterminada y confirmación explícita. No se ejecutó el borrado.

## Comprobaciones confirmadas
| Comprobación | Evidencia |
|---|---|
| Vitest | 116 pruebas, 7 archivos, todas pasan. Última ejecución: 23 de octubre, 00:42, hora de Perú. |
| ESLint | Código de salida 0, sin errores ni advertencias de código. |
| TypeScript | tsc --noEmit: 0; comprobación incluida también en la compilación final. |
| Next.js | Compilación --webpack en la carpeta real: 0. Incluye todas las rutas del aplicativo y /manual. |
| Firmware ESP32-S3 | Compilación Arduino ESP32 3.2.0: 0; programa 1 142 958 bytes (87 %), variables globales 46 452 bytes (14 %). No se grabó la placa. |
| PDF | Texto y páginas renderizados, revisados y ajustados para evitar párrafos huérfanos y tablas cortadas. Índice y marcadores internos. |
| Seguridad de la entrega | .env.local y config.h privados conservados; sin cambios de RLS, claves ni migraciones remotas. |

La advertencia de Vitest sobre un posible cambio futuro del cargador de configuración no impide la ejecución; las 116 pruebas pasan.

## Revisión de pantallas
La evidencia de navegación se registra en presentation-ui-results.json, junto a este informe. Se revisaron las vistas con el propietario y se inició sesión con un corredor de prueba autorizado sin registrar partidas, llegadas, retiros, nuevas credenciales ni solicitudes SOS sobre los datos del usuario. Las acciones de negocio conservan las validaciones de la base verificadas en la revisión anterior. Se comprobó la lista, el detalle, el QR integrado, el historial y la pantalla de seguimiento/SOS del corredor. La recarga mantuvo ruta y sesión. No se solicitó ubicación del navegador, porque esta inscripción transmite mediante ESP32. Esta revisión visual no equivale a ejecutar físicamente toda una carrera.

## Inicio de presentación
Se utiliza Next en modo de presentación ya compilado, limitado a localhost. El modo de desarrollo previo conservó módulos antiguos después de la edición; el usuario detuvo ese proceso y se preparó un arranque limpio. En esta PC localhost resuelve primero a ::1; se usa hostname localhost para conservar la sesión y evitar abrir el servidor a la red local.

La revisión automática rechazó escuchar en 0.0.0.0 por exposición a la red. Se utilizó la alternativa de acceso exclusivamente local; no se modificó el firewall.

## Lo que falta comprobar físicamente
1. Cargar SafeRaceGPS.ino, versión 2.0.0, en la placa que todavía informó 1.0.1 durante esta revisión.
2. Configurar una red por USB, reiniciar y comprobar que persiste y llega una comunicación nueva.
3. Guardar la clave del panel local, activarlo con BOOT y cambiar una red desde un teléfono.
4. Comprobar reconexión, receptor HTTPS y GPS con vista al cielo, usando el hotspot previsto.
5. Realizar el guion completo con personas: partida explícita, recorrido, SOS acordado, atención, llegada/retiro y cierre seguro.
6. Comprobar alimentación por batería, estabilidad, autonomía y fijación de la antena si se pretende usarla de forma portátil.

El mapa mostró una última posición antigua con incertidumbre alta. No se inventó una mejora de precisión. El ensayo al aire libre sigue siendo necesario.

## Evaluación continua de alertas
El lanzador inicia el evaluador y guarda su registro. Debe comprobarse una evaluación reciente antes de salir. No se inicia una segunda instancia automáticamente durante esta revisión porque podría existir un evaluador iniciado desde otra terminal. El funcionamiento del mapa no demuestra que el evaluador continuo esté activo.

## Acceso de los compañeros
ESP32 y PC pueden usar redes distintas, la misma red o hotspot con Internet porque el accesorio envía directamente a Supabase remoto. La web local no se publica por esa razón. Para que los compañeros entren desde sus teléfonos al aplicativo se necesita una dirección HTTPS accesible y sus URL de autenticación; eso no se publicó en este trabajo. El panel local del accesorio sí permite configurar Wi-Fi desde un celular sin publicar la web de la PC.

## Limpieza opcional
Se limita a los identificadores y nombres verificados de Maratón Demo 10K y Prueba GPS Safe Race. Borra únicamente esos eventos y sus dependencias. Conserva usuarios, perfiles, organizaciones y membresías. Después de eliminar esas inscripciones, sus antiguas credenciales de accesorios dejan de servir y hay que generar otra para la carrera nueva. Las redes NVS de la placa permanecen. El archivo es código entregado al usuario, no una limpieza ya ejecutada.

