# SAFE RACE — Instrucciones de corrección y aceptación para Antigravity

Fecha: 20 de octubre de 2026.

## 1. Encargo y ubicación de trabajo

Continúa el desarrollo de SAFE RACE y corrige los problemas descritos en este documento. El resultado solicitado es código implementado, migraciones de actualización, comprobaciones ejecutadas y documentación que refleje el estado real.

**Repositorio del aplicativo que debes modificar:**

```text
C:\Users\jpdav\OneDrive\Desktop\Aplicativos_antigravity\SAFE_RACE
```

**Este documento:**

```text
C:\Users\jpdav\OneDrive\Documentos\ChatGPT\SIGA_PROJECT\SAFE_RACE_INSTRUCCIONES_PARA_ANTIGRAVITY.md
```

**Evidencias complementarias:**

```text
C:\Users\jpdav\OneDrive\Documentos\ChatGPT\SIGA_PROJECT\revision_safe_race_2026-10-20\EVALUACION_SAFE_RACE.md
C:\Users\jpdav\OneDrive\Documentos\ChatGPT\SIGA_PROJECT\revision_safe_race_2026-10-20\resultados-alertas.json
```

La carpeta `revision_safe_race_2026-10-20\aplicativo` es una copia de revisión. Trabaja sobre el repositorio del aplicativo indicado arriba. Sus dependencias y su estado pueden haber cambiado desde la revisión: inspecciona el estado actual antes de editar y conserva cualquier trabajo posterior del usuario.

Lee `AGENTS.md` y las guías incluidas en la versión instalada de Next.js. Al revisar se encontraron Next.js 16.3.6, React 19, TypeScript, Supabase, Leaflet y Turf. Utiliza las APIs de las versiones efectivamente instaladas.

Este encargo abarca la corrección local y las pruebas en un entorno de desarrollo identificado. Prepara los cambios necesarios para Supabase y compruébalos en desarrollo. Identifica una base compartida antes de modificarla; conserva sus datos. La publicación, el push a GitHub y la ejecución de operaciones destructivas sobre datos reales requieren una instrucción específica del usuario.

## 2. Qué debe conseguir el producto

SAFE RACE permite conocer el estado administrativo y la última ubicación disponible de cada corredor, detectar anomalías y coordinar su verificación hasta cerrar su participación como `SAFE`.

Una alerta representa una situación que requiere revisión. El sistema debe mostrar información comprobable sobre ubicación, comunicación, solicitud de ayuda y atención, sin inferir diagnósticos médicos.

El recorrido principal debe funcionar con datos reales de desarrollo:

```text
Crear cuenta y completar perfil
→ crear organización y convertirse en OWNER
→ crear evento y ruta válida
→ publicar y compartir enlace de inscripción
→ participante solicita inscripción
→ PENDING / NOT_STARTED
→ organizador aprueba y emite código + QR
→ APPROVED / NOT_STARTED
→ check-in intencional con QR
→ REGISTERED
→ activar el evento
→ partida intencional con QR
→ STARTED → RACING
→ transmitir GPS y visualizar al corredor
→ detectar anomalías o recibir SOS
→ reconocer, asignar, atender y resolver alertas
→ registrar llegada o retiro
→ FINISHED o WITHDRAWN
→ verificar cierre administrativo
→ SAFE
```

Mantén estas decisiones:

- Una cuenta puede participar en una carrera y organizar otra. Los roles pertenecen a organizaciones; no existe un rol global excluyente de participante u organizador.
- `registration_status` y `race_status` representan conceptos distintos y deben conservarse separados.
- El QR contiene un token opaco aleatorio y revocable, sin nombres, documentos, teléfonos ni otros datos personales.
- La llegada y el cierre `SAFE` son acciones diferentes. El retiro también debe poder cerrarse administrativamente.
- El MVP utiliza GPS del navegador en primer plano. La interfaz debe explicar esta condición y reflejar si los envíos realmente llegan al servidor.
- La meta continúa siendo manual/simulada en esta etapa, identificada como tal en la interfaz y en el historial.
- El NEO-6M/ESP32 es una ampliación posterior. Deja una arquitectura compatible con otra fuente de posiciones; la implementación de firmware y la compra de hardware quedan fuera de estas correcciones.
- Conserva el stack y el trabajo aprovechable. Introduce cambios de estructura cuando resuelvan un problema concreto de seguridad, consistencia o funcionamiento.

## 3. Reglas funcionales que debe aplicar la corrección

Las siguientes reglas cierran decisiones necesarias para implementar y comprobar el MVP. Los valores nuevos de ingeniería son valores iniciales de trabajo; documéntalos y mantenlos configurables.

### 3.1. Estados e invariantes

Estados actuales de inscripción: `PENDING`, `APPROVED`, `REJECTED`.

Estados actuales de carrera: `NOT_STARTED`, `REGISTERED`, `STARTED`, `RACING`, `FINISHED`, `WITHDRAWN`, `SAFE`.

| Operación | Condición mínima | Resultado |
|---|---|---|
| Solicitar inscripción | Usuario autenticado con perfil completo, evento admisible, ventana vigente, cupo disponible | `PENDING` + `NOT_STARTED` |
| Aprobar | Actor autorizado, solicitud `PENDING`, evento que permite la operación | `APPROVED`, código único y una credencial activa, en una transacción |
| Rechazar | Actor autorizado y solicitud `PENDING` | `REJECTED`, motivo y actor registrados |
| Check-in | `APPROVED` + `NOT_STARTED`, QR activo del mismo evento | `REGISTERED`, hora y registro del escaneo |
| Partida | `APPROVED` + `REGISTERED`, evento `ACTIVE`, QR activo del mismo evento | `STARTED` y luego `RACING`, con hora e historial coherentes |
| Llegada | `RACING`, actor autorizado y evento coherente | Registro de meta + `FINISHED` + hora, atómicamente |
| Retiro | Participación aprobada pendiente de cierre; acción propia controlada o actor operativo autorizado | `WITHDRAWN`, motivo, hora y actor; sin cierre seguro automático |
| Cierre seguro | Estado previo `FINISHED` o `WITHDRAWN`, sin alertas activas, verificación explícita por OWNER/ORGANIZER | `SAFE`, hora, actor y motivo/verificación |

`STARTED` puede ser un paso transitorio dentro de la operación de partida. Evita dejar al participante atrapado entre dos solicitudes parcialmente completadas.

Para cerrar un aprobado que no se presentó o se retiró antes de salir, permite registrar `WITHDRAWN` desde `NOT_STARTED` o `REGISTERED`, con motivo explícito. Esto debe conservar el rastro del caso y pasar por la verificación de cierre correspondiente.

Las operaciones deben validar el estado anterior en servidor/base de datos. Dos pulsaciones o dos operadores concurrentes no pueden crear dobles llegadas, QR duplicados o transiciones fuera de orden. Una repetición de la misma operación debe devolver el resultado existente o un mensaje claro de «ya realizado».

El estado `SAFE` es terminal en el flujo ordinario. Un envío GPS retrasado o una evaluación concurrente no debe reabrir la participación ni crear nuevas alertas de carrera para ella.

Un evento solo debe darse por administrativamente cerrado cuando sus participaciones aprobadas tengan una disposición explícita. Implementa un resumen de pendientes; no conviertas participantes automáticamente a `SAFE` para vaciar la lista.

### 3.2. Apertura y cupos

Para conservar el flujo de publicación que ya usa la demo, permite solicitar inscripción en `PUBLISHED` y `REGISTRATION_OPEN`, siempre que la ventana y el cupo lo permitan. `DRAFT`, `READY`, `ACTIVE`, `FINISHED` y `CANCELLED` rechazan nuevas solicitudes.

- `registration_open_at` vacío significa apertura inmediata al publicar.
- `registration_close_at` vacío significa que el cierre depende del estado del evento.
- Una fecha de cierre debe ser posterior a la apertura cuando ambas existan.
- Si existe `max_participants`, cuentan las solicitudes `PENDING` y `APPROVED` que siguen ocupando plaza. Los rechazados y retirados antes de la partida liberan plaza mientras continúen abiertas las inscripciones.
- La comprobación del cupo y el INSERT deben ser una operación atómica para impedir sobreinscripción por concurrencia.
- La misma cuenta no puede tener dos inscripciones al mismo evento. Una repetición debe recuperar la existente.
- Publicar/activar requiere una ruta válida. La partida requiere evento `ACTIVE`.
- Un evento cancelado conserva información e historial; no permite partidas o inscripciones nuevas ni cierra corredores como seguros por sí solo.

### 3.3. Permisos mínimos por rol

Todos los permisos se limitan a la organización y al evento correspondientes. Una identidad ajena a la organización debe ser rechazada aunque conozca los identificadores.

| Acción | OWNER | ORGANIZER | OPERATOR | RESPONDER |
|---|---|---|---|---|
| Administrar miembros y roles de la organización | Sí | No | No | No |
| Crear/configurar/publicar eventos, rutas y reglas | Sí | Sí | No | No |
| Aprobar/rechazar solicitudes y emitir/revocar QR | Sí | Sí | No | No |
| Leer el panel operativo, mapa y datos necesarios para asistir | Sí | Sí | Sí | Sí, datos necesarios para su tarea |
| Realizar check-in y partida | Sí | Sí | Sí | No |
| Registrar llegada/retiro operativo | Sí | Sí | Sí | No |
| Reconocer alertas | Sí | Sí | Sí | Sí |
| Asignar alerta a otro miembro autorizado | Sí | Sí | Sí | No |
| Asumir una alerta sin responsable | Sí | Sí | Sí | Sí, únicamente a sí mismo |
| Iniciar atención/resolver alerta | Sí | Sí | Sí | Sí, si está asignada a sí mismo |
| Confirmar `SAFE` | Sí | Sí | No | No |
| Ejecutar herramientas de demo | Sí | Sí | No | No |

El participante puede leer y gestionar su propio perfil, consultar su inscripción/QR/historial, enviar sus posiciones y SOS, y solicitar/registrar su retiro mediante la operación limitada correspondiente. No puede aprobarse, cambiarse de evento, modificar códigos o responsables ni declararse llegado o seguro.

La aplicación debe permitir al OWNER agregar un miembro existente por un identificador controlado y asignarle uno de los roles. Comprueba que el bootstrap crea exactamente un OWNER y evita dejar una organización sin ninguno. Las cuentas de prueba para cada rol deben poder prepararse sin depender de cambios manuales ambiguos.

### 3.4. Reglas de GPS y alertas

Conserva inicialmente los valores actuales por evento salvo que el usuario ya los haya configurado: tolerancia de ruta 50 m, confirmación de desvío 60 s, detención 120 s y ausencia de GPS 300 s.

Para completar las reglas faltantes, utiliza como valores iniciales documentados: envío de posición aproximadamente cada 5 s cuando hay muestras nuevas, evaluación del servidor cada 15 s, radio de detención 10 m y separación máxima de 30 s entre muestras para considerar una secuencia continua. Los límites deben poder ajustarse sin editar el algoritmo. Añade los campos necesarios mediante una migración.

- La tolerancia se expresa en metros sobre la ruta, no en píxeles de pantalla.
- Valida coordenadas, precisión, fechas y asociación al participante. La hora `received_at` la establece el servidor; un participante no puede imponerla.
- Conserva la hora de captura del dispositivo como dato adicional. Documenta los límites de antigüedad y desfase aceptados; una posición vieja reenviada al reconectar no puede presentarse como ubicación actual ni reiniciar el temporizador de ausencia.
- Distingue una posición reciente utilizable de una posición recibida con mala precisión o inválida. Muestra el motivo de la falta de una ubicación confiable.
- Para desvío, incluye la incertidumbre: una muestra solo es claramente exterior si `distancia_a_ruta - accuracy_meters > route_tolerance_meters`. Una muestra claramente interior cumple `distancia_a_ruta + accuracy_meters <= route_tolerance_meters`. La franja restante es incierta.
- Una muestra de precisión desconocida o insuficiente no debe confirmar un desvío o una detención. No inventes una precisión para un dispositivo que no la suministra.
- `DEVIATION`: exige una secuencia continua de muestras claramente exteriores durante `deviation_time_seconds`. Una vuelta clara al corredor reinicia el temporizador; una interrupción de datos o incertidumbre que exceda la separación máxima reinicia la secuencia. No basta con conservar una única muestra exterior y esperar mientras dejan de llegar datos.
- `STATIONARY`: exige una ventana temporal con al menos tres muestras recientes utilizables, continuidad suficiente y desplazamiento dentro del radio configurado. Considera la precisión y el ruido GPS. Documenta la fórmula; demuestra con pruebas que el ruido de un corredor quieto no lo convierte en movimiento y que el avance real reinicia el período. No dependas exclusivamente de `speed_mps`, que puede ser nulo.
- `NO_GPS`: para un corredor sin primera posición, cuenta desde su partida; después, desde la última posición reciente utilizable recibida. El intervalo de evaluación debe crear la alerta al vencer el umbral aunque ningún organizador tenga abierto el panel.
- Aplica las alertas de carrera a participantes `APPROVED` en `RACING` dentro de eventos `ACTIVE`. `STARTED` debe converger a `RACING` en la operación de partida.
- Una misma anomalía no crea varias alertas activas del mismo tipo. La concurrencia debe resolverse en la base y el contador debe reflejar solo inserciones confirmadas.
- El retorno de la señal o de la ruta actualiza el diagnóstico y registra recuperación. La resolución administrativa de la alerta corresponde a una persona autorizada; no ocultes un incidente automáticamente.
- Después de una resolución, una nueva alerta exige un nuevo período completo de anomalía evaluado desde la resolución o desde una nueva secuencia. No recrees la misma alerta en cada tick con una muestra vieja.
- El SOS no depende de estos temporizadores y tiene prioridad visual sobre las anomalías automáticas.

## 4. Correcciones exigidas y criterios de aceptación

Los identificadores C01–C14 corresponden a los catorce hallazgos del diagnóstico. Los archivos citados son puntos de entrada para inspeccionar, no una lista cerrada de archivos que se pueden modificar.

### C01 — Compilación y herramientas reproducibles

**Entrada:** `src/app/race/[publicSlug]/page.tsx`, `package.json`, configuración y dependencias.

La página pública declara `params` como objeto en lugar de resolver la promesa requerida por la versión instalada. La compilación revisada falló con TS2344. El lint no pudo iniciarse por un módulo ausente: `es-abstract/2024/AddEntriesFromIterable`.

Implementa el acceso correcto a parámetros y revisa los demás usos de APIs de Next. Repara la instalación mediante el gestor y lockfile del proyecto. Si cambias dependencias, justifica el cambio y actualiza el lockfile coherentemente. Resuelve las advertencias relevantes de `middleware`/`proxy` siguiendo la documentación instalada, sin desactivar comprobaciones de tipos o lint para conseguir una salida verde.

Corrige también la identificación básica de la aplicación: título y descripción de SAFE RACE en los metadatos, idioma español y mensajes consistentes. Mantén la interfaz reconocible y concentra los cambios visuales en claridad de estados, errores y acciones.

Añade comandos explícitos para tipos, pruebas y el proceso de alertas. Usa Vitest para las pruebas de lógica ya previstas en el plan, y herramientas de integración/navegador cuando aporten cobertura necesaria.

**Aceptación:** instalación reproducible, tipos generados desde cero, página pública accesible y `npm run lint`, `npm run typecheck`, `npm run test` y `npm run build` con salida correcta. Comprueba el build predeterminado que realmente se usará; documenta cualquier comprobación adicional con otro compilador. Si Google Fonts impide un build reproducible, sirve las fuentes localmente o adopta una alternativa documentada.

### C02 — Inscripciones protegidas en la base

**Entrada:** `supabase/migrations/001_initial_schema.sql`, operaciones sobre `registrations`.

Elimina la actualización general de cualquier columna por el dueño de una inscripción. Las operaciones de negocio deben validar usuario, rol, evento, estado previo, campos modificables y timestamps de servidor.

Revisa también las políticas amplias `FOR ALL`: varias políticas permisivas se combinan y una de ellas puede anular el efecto esperado de otra más restrictiva. Comprueba las restricciones usando llamadas directas a Supabase con clientes de usuario normales.

**Aceptación:** un participante no puede asignarse `APPROVED`, `RACING`, `FINISHED` o `SAFE`, mover su inscripción a otro evento, alterar código QR, responsables o fechas administrativas. Solo funciona su operación de retiro autorizada y queda trazada. Los controles sobreviven a una llamada directa que omita la interfaz.

### C03 — API privilegiada y ejecución periódica protegidas

**Entrada:** `src/app/api/alerts/evaluate/route.ts`, middleware/proxy y nuevo proceso periódico.

Separa la función central de evaluación de sus puntos de entrada. La evaluación manual requiere sesión y permiso de OWNER/ORGANIZER del evento. La ejecución periódica utiliza una identidad o secreto de servidor independiente, con alcance validado y sin credenciales en el cliente.

Devuelve 401 para ausencia de autenticación y 403 para falta de autorización en el punto de entrada correspondiente. Valida el formato del evento, método y cuerpo; evita detalles internos o secretos en errores.

Implementa un proceso periódico ejecutable que continúe con el navegador cerrado. Para el entorno local debe existir un comando como `npm run alerts:worker`; si el despliegue usa otro mecanismo, entrega su configuración y forma de verificarlo. No alojes un bucle eterno dentro de una petición de una plataforma que no lo soporte. Evita evaluaciones simultáneas conflictivas del mismo evento.

**Aceptación:** un anónimo, un participante y un miembro de otra organización reciben rechazo; el organizador autorizado y el proceso de servidor funcionan. Con todos los paneles cerrados, el proceso sigue creando una alerta automática al vencer el umbral.

### C04 — Motor de alertas completo

**Entrada:** evaluador, configuración del evento y nuevas pruebas.

Implementa todas las reglas del apartado 3.4. Incluye persistencia del estado temporal cuando sea necesaria para que reiniciar el servidor no produzca decisiones incoherentes. Cambiar un parámetro desde la pantalla debe afectar a la evaluación real y quedar reflejado en la documentación.

**Aceptación:** las pruebas cubren desvío breve, desvío sostenido, retorno a ruta, mala precisión, interrupción de muestras, detención, movimiento, falta de primera posición, pérdida posterior de GPS, recepción de muestras antiguas, resolución y nueva anomalía. Prueba los límites temporales con reloj controlado y la concurrencia sin duplicados.

### C05 — SOS y GPS con confirmación real

**Entrada:** `src/app/app/registrations/[id]/race/page.tsx` e ingestión de posiciones/alertas.

Permite solicitar SOS aunque no exista GPS actual: usa la última posición conocida identificada con su antigüedad, o coordenadas nulas. Un SOS debe incluir inscripción/evento comprobados, motivo válido y hora del servidor. En la pantalla activa aplica a la propia participación aprobada que sigue pendiente de cierre; un `SAFE` no puede reabrirse desde esa pantalla.

El servidor determina el estado inicial y la prioridad del SOS. El participante no puede imponer `assigned_to`, responsables, fechas de reconocimiento/resolución o notas administrativas al crearlo. La política y la operación deben impedirlo también mediante llamadas directas.

Incluye confirmación explícita del motivo, un estado «enviando» y éxito únicamente después de confirmar persistencia. Si falla, muestra un mensaje accionable y una opción de reintento. Una solicitud pendiente de red debe mostrarse como pendiente; evita tratarla como recibida por la organización. Evita duplicados mediante una clave de idempotencia o un mecanismo equivalente. Si ya hay un SOS activo, muestra el existente y permite aportar información por un mecanismo controlado.

Controla errores de GPS y de almacenamiento por separado. Muestra última captura y último envío confirmado. Al terminar o retirarse, sincroniza el estado y detén los envíos de carrera; limpia siempre el observador al salir, incluso si el identificador del observador es cero. Limita la frecuencia de envíos y maneja reconexión sin ráfagas de solicitudes duplicadas.

La ingestión GPS ordinaria exige una inscripción propia `APPROVED` y `RACING` en un evento `ACTIVE`. Rechaza el intento de saltarse esa condición por una llamada directa. La simulación utiliza su operación de demo diferenciada y autorizada.

**Aceptación:** con GPS denegado se puede pedir SOS; con red caída no aparece un éxito falso; un reintento confirma una sola alerta; el organizador la ve aunque no tenga coordenadas. Una llegada/retiro/cierre detiene el seguimiento de carrera correspondiente.

### C06 — Mapa que incorpora y mantiene a todos los corredores

**Entrada:** `src/app/organizer/events/[id]/live/page.tsx`, `src/components/Map.tsx`, suscripciones y consultas.

Conserva el censo de participantes aunque todavía no tengan coordenadas. La primera posición debe añadir el marcador; las siguientes deben actualizarlo. Suscríbete a los cambios de inscripción y de estado relevantes, y recarga una instantánea al reconectar para recuperar eventos perdidos.

Filtra datos y suscripciones al evento autorizado. Distingue corredor sin primera posición, última ubicación antigua, ubicación reciente y alerta activa. El contador de corredores debe explicar qué cuenta; una persona sin marcador no puede desaparecer de la lista de control. Acepta coordenadas cero mediante comprobaciones de nulos, no por su valor booleano.

Ajusta la vista del mapa a la ruta/participantes mediante la API real del mapa cuando cambien los datos. Una posición vieja que llega tarde no debe reemplazar una más reciente. Mantén la presentación usable en móvil.

**Aceptación:** abre el panel antes de que el corredor salga o active GPS; aparece sin recargar al enviar su primera posición. Un segundo corredor, una reconexión y los cambios a FINISHED/WITHDRAWN/SAFE se reflejan correctamente. Los datos de otro evento no se mezclan.

### C07 — Modo demo ejecutable y delimitado

**Entrada:** `src/app/organizer/events/[id]/demo/page.tsx`, seed, nuevas operaciones de servidor y RLS.

La inyección actual de posiciones de otros participantes es rechazada por la política de GPS. Crea una operación específica de servidor que valide el rol y que se trate de un evento de demostración. No amplíes a todos los organizadores la escritura libre de GPS de cualquier corredor.

Implementa una marca de evento demo y una bandera habilitada en servidor. Deben comprobarse en cada operación, no solo al ocultar un enlace. Esto permite una demo con HTTPS en un entorno de prueba cuando esté habilitada expresamente. En otros entornos permanece desactivada por defecto.

Los escenarios deben utilizar la ruta activa real: avance por la ruta, salida sostenida, detención, ausencia de GPS, SOS y llegada. Usa umbrales reducidos solo en el evento demo y muéstralos claramente. Marca el origen simulado de los datos. La prueba del motor debe pasar por su lógica de producción, no por una inserción directa que finja haber detectado la anomalía.

**Aceptación:** un OWNER/ORGANIZER del evento demo puede ejecutar los escenarios; un participante, otro rol o un evento ordinario reciben rechazo. La interfaz confirma únicamente operaciones persistidas. Debe poder recorrerse la demo con datos reproducibles y sin depender de coordenadas fijas de Lima que no coincidan con la ruta elegida.

### C08 — Llegada, retiro y SAFE consistentes

**Entrada:** `src/app/organizer/events/[id]/finish/page.tsx`, resolución con retiro del mapa y operaciones de estados.

Implementa las condiciones de 3.1 en la misma transacción que el cambio. Una alerta que se crea concurrentemente con `SAFE` debe quedar resuelta por las reglas transaccionales: no puede confirmarse el cierre dejando una alerta activa incompatible.

Incluye una lista de retirados y de casos aún sin cerrar. Una acción «Atendida, se retira» debe resolver el incidente con notas y registrar el retiro de forma coherente, o informar que la operación falló por completo. No borres las evidencias del incidente.

**Aceptación:** un `FINISHED` con SOS activo no puede cerrarse; tras resolverlo y confirmar verificación pasa a SAFE con actor/hora. Un retirado recorre WITHDRAWN → SAFE. Se rechaza un salto directo RACING → SAFE y una identidad sin rol de cierre.

### C09 — Operaciones atómicas, validaciones e idempotencia

**Entrada:** aprobación/QR, escáner, guardado de rutas, meta, alertas y cierre.

Utiliza transacciones reales de base de datos para los cambios compuestos, por ejemplo mediante funciones RPC bien autorizadas. Varias solicitudes independientes desde una Server Action no constituyen una transacción.

Vincula y valida `event_id`, `registration_id`, `credential_id` y los responsables en las tablas que los duplican. Una alerta, meta o escaneo no puede asociar una inscripción de otro evento aunque el actor controle uno de los dos. Genera códigos con unicidad por evento y reintento controlado de colisiones.

El QR requiere acto intencional para check-in o partida. La cámara puede leer el mismo token muchas veces: eso no debe iniciar automáticamente la carrera. Verifica aprobación, revocación, evento, estado anterior y permiso de la acción. Guarda `credential_id`, resultado y actor de cada operación relevante. Un token inválido, revocado o de otro evento debe producir un mensaje claro.

Para rutas, exige como mínimo dos puntos distintos con coordenadas válidas y longitud no nula. Conserva la ruta anterior hasta que la nueva y sus puntos hayan quedado guardados completamente. Solo entonces cambia la versión activa. La zona de tolerancia representada en el mapa debe corresponder a metros y zoom si se muestra como una zona real; identifica una representación aproximada para no confundirla con la regla del motor.

**Aceptación:** al forzar un error intermedio se conserva el estado anterior completo; repetir aprobación/partida/meta no duplica sus efectos. Una ruta fallida mantiene la anterior activa. `alertsCreated` cuenta únicamente inserciones confirmadas.

### C10 — Autenticación, perfil y recuperación

**Entrada:** registro, login, callback, layouts, perfiles y segunda migración de relaciones.

Completa un flujo válido tanto con confirmación de correo activada como desactivada. Puedes usar un trigger seguro con metadatos validados o completar el perfil tras iniciar sesión; la decisión debe quedar implementada y documentada. El éxito del alta no puede ocultar un perfil que falta. Contempla las cuentas ya existentes sin perfil.

Recoge y valida los datos necesarios de identificación y contacto de emergencia. Permite al usuario corregir su perfil mediante una pantalla protegida. No muestres documentos o contactos en páginas públicas, tokens QR o registros de diagnóstico.

Implementa recuperación de contraseña real, puesto que el plan la declara terminada: solicitud, mensaje de envío, callback y formulario de contraseña nueva. Conserva el destino de retorno al evento al iniciar sesión o registrarse; valida que el destino sea una ruta interna autorizada.

Comprueba la creación de organización desde una cuenta nueva usando las políticas reales. El trigger y el frontend no deben intentar crear dos membresías OWNER. Verifica especialmente el `INSERT ... RETURNING`/`.select()` y su política de lectura: el bootstrap tiene que funcionar con RLS activado.

**Aceptación:** cuenta nueva → confirmación cuando corresponda → perfil completo → inscripción. También funciona la recuperación de una cuenta sin perfil y el cambio de contraseña. Crear organización deja un solo OWNER y una sesión puede usar los paneles de participante y organizador.

### C11 — Roles con efecto real

**Entrada:** funciones de membresía, políticas y operaciones de servidor, interfaz de miembros.

Aplica la matriz del apartado 3.3. Conserva funciones que eviten recursividad RLS, con `search_path` seguro, nombres de objetos calificados y privilegios mínimos. Una función `SECURITY DEFINER` debe comprobar al llamador y no aceptar como verdad un `actor_id` enviado desde el navegador. Restringe EXECUTE según el uso de cada función y deriva el actor de la identidad verificada.

**Aceptación:** una prueba por rol comprueba acciones permitidas y prohibidas; incluye otra organización y un anónimo. Ocultar un botón debe acompañarse del rechazo en la operación/base.

### C12 — Gestión y trazabilidad completas

**Entrada:** `alerts`, `alert_actions`, `participant_status_history`, panel de alertas y vistas del participante.

Implementa reconocer, asignar/asumir, iniciar atención y resolver con las autorizaciones indicadas. Las acciones se registran con actor, hora y notas; cada resolución registra fecha y motivo. El panel de mapa y la página de alertas deben usar las mismas operaciones.

Conserva la fuente real de las transiciones: `QR_CHECKIN`, `QR_START`, `FINISH_EVENT`, `ORGANIZER`, `WITHDRAWAL`, `SYSTEM` o equivalentes documentados. No confíes en un campo `_last_status_source` que el participante pueda editar o que conserve un valor viejo para la siguiente transición. Deriva la fuente desde la operación autorizada.

Añade una vista cronológica del participante con estados, fuente, actor y fechas, y una vista del historial de cada alerta. El participante consulta su propia trazabilidad; los roles operativos acceden según la organización y su tarea. La trazabilidad se registra en la misma transacción que la acción.

**Aceptación:** un recorrido completo muestra quién aprobó, hizo check-in, dio partida, atendió el incidente y cerró la participación. Las resoluciones realizadas desde ambas interfaces dejan los mismos campos completos.

### C13 — Inscripciones y ciclo del evento controlados

**Entrada:** página pública, configuración, políticas y operaciones de inscripción/evento.

Implementa las condiciones de 3.2 en la base/operación de servidor y refleja los motivos de cierre en la interfaz. Añade controles de apertura/cierre y capacidad donde hagan falta. Comprueba fechas y números también en servidor. El cierre de carrera debe señalar los pendientes administrativos.

**Aceptación:** las solicitudes fuera de plazo, sin cupo o para un evento no admisible se rechazan incluso mediante la API directa. Dos solicitudes simultáneas al último cupo no sobrepasan el límite. Una repetición recupera la inscripción existente y no informa un éxito vacío.

### C14 — Seed y reinicio de demo acotados

**Entrada:** `scripts/seed-demo.ts`, `scripts/reset-demo.ts` y datos de demo.

El reinicio actual filtra casi todas las filas con `.neq(...)` y afecta toda la base configurada. Sustitúyelo por una operación limitada a un `event_id` obligatorio, marcado como demo, en un entorno habilitado. Incluye modo de previsualización/dry-run por defecto y una opción explícita de ejecución para ese evento.

El seed debe ser repetible: recuperar por identificadores estables, reparar fixtures incompletos e informar errores reales. Crea cuentas de los roles requeridos y una ruta compatible con los escenarios. No dupliques el OWNER que crea el trigger ni uses el nombre de pila para encontrar identidades.

El reinicio debe restaurar coherentemente estados, tiempos, credenciales, alertas, posiciones, meta e historial de los datos demo seleccionados. Conserva o registra la ejecución del reinicio como una acción de demo. Mantén intactos perfiles compartidos, otras organizaciones y otros eventos.

**Aceptación:** con dos eventos demo, reiniciar el primero solo modifica el primero. Un evento ordinario o un ID ausente son rechazados. Después del reinicio puede repetirse el recorrido entero sin fechas o cierres residuales de la ejecución anterior.

## 5. Migraciones y configuración de Supabase

Inspecciona `001_initial_schema.sql` y `002_fix_relations.sql`, y comprueba qué está aplicado cuando exista acceso al entorno de desarrollo. Los archivos locales no certifican la configuración desplegada.

- Entrega migraciones nuevas incrementales desde el siguiente número libre. Una base existente debe poder actualizarse conservando datos; una instalación limpia debe poder aplicar toda la secuencia.
- No resuelvas la actualización borrando tablas, usuarios o historial. Evita modificar migraciones ya aplicadas como única forma de entregar una corrección.
- Al reforzar constraints, detecta datos incompatibles y entrega una corrección acotada o un diagnóstico concreto. No descartes registros silenciosamente.
- Conserva las relaciones con `profiles` de la segunda migración. Verifica los nombres/joins usados por PostgREST y las pantallas.
- Habilita Realtime para GPS, alertas, inscripciones y cualquier otra tabla que utilice la solución. Añade lo necesario a la publicación existente de manera idempotente; no borres y recrees `supabase_realtime`, porque puede eliminar otras suscripciones.
- Los índices de una ruta activa, un QR activo y una alerta activa del mismo tipo deben mantenerse o mejorarse. Las restricciones entre entidades deben impedir asociaciones de eventos incompatibles.
- Conserva `SUPABASE_SERVICE_ROLE_KEY` y secretos del proceso periódico únicamente en servidor. Entrega `.env.example` con nombres y valores ficticios; conserva las credenciales existentes y no las incluyas en commits, capturas o reportes.
- Incluye las variables nuevas que use la implementación real, la configuración Auth y las URL de redirección. Explica qué diferencia un entorno ordinario de uno de demo.
- HTTPS es necesario para la prueba móvil de cámara y ubicación. Entrega instrucciones reproducibles para el entorno de prueba elegido y registra qué parte se pudo comprobar realmente.

Si el acceso remoto no está disponible, completa el código y las comprobaciones locales posibles, entrega la migración exacta y una lista concreta de verificaciones pendientes en Supabase. Identifica esas verificaciones como pendientes; no las sustituyas por resultados de mocks ni des por completo el flujo conectado.

## 6. Pruebas de aceptación obligatorias

Prepara pruebas de lógica con reloj controlado, pruebas de integración de base con RLS real y una comprobación de navegador del recorrido principal. Los clientes de integración deben representar anon y usuarios autenticados normales; usar exclusivamente `service_role` ocultaría los fallos de permisos.

| ID | Escenario | Resultado exigido |
|---|---|---|
| T01 | Instalación, generación limpia de tipos y build | Comandos reales con salida correcta |
| T02 | Abrir enlace público sin sesión, autenticar e inscribirse | Retorno al evento y una sola solicitud |
| T03 | Registro con confirmación de correo ON/OFF | Perfil recuperable/completo y sesión coherente |
| T04 | Recuperar contraseña | Enlace y cambio de contraseña operativos |
| T05 | Crear organización con cuenta nueva | Un OWNER, con RLS activado |
| T06 | Participante llama UPDATE/RPC para autoaprobarse o marcar SAFE | Rechazo y datos sin cambios |
| T07 | Identidad de otra organización intenta operar/leer datos privados | Rechazo en base y servidor |
| T08 | Matriz OWNER/ORGANIZER/OPERATOR/RESPONDER | Cada acción permitida/prohibida coincide con 3.3 |
| T09 | Anónimo/participante llama evaluación privilegiada | 401/403 según corresponda; ninguna escritura |
| T10 | Dos solicitudes simultáneas al último cupo y solicitud repetida | Un cupo ocupado; sin duplicados |
| T11 | Evento cerrado/cancelado/fuera de plazo | Inscripción rechazada con explicación |
| T12 | Aprobar dos veces o fallar al emitir QR | Una aprobación/código/QR coherentes; rollback si falla |
| T13 | Token revocado/de otro evento; lectura repetida de cámara | Rechazo o repetición segura; sin partida accidental |
| T14 | Check-in y partida concurrentes/reintentados | Una transición válida con hora, actor y fuente |
| T15 | Abrir mapa antes del primer GPS y antes de un nuevo corredor | Ambos aparecen sin recargar |
| T16 | Reconexión Realtime, posición vieja y coordenadas cero | Instantánea recuperada; sin reemplazo obsoleto ni pérdida de coordenadas válidas |
| T17 | SOS sin GPS, GPS denegado o campos administrativos manipulados | SOS válido con ubicación desconocida/última conocida; campos administrativos rechazados o derivados por el servidor |
| T18 | SOS con fallo de red, reintento e INSERT rechazado | Sin éxito falso; sin duplicados |
| T19 | Desvío breve y desvío sostenido hasta el límite temporal | Solo el sostenido cumple el umbral |
| T20 | Mala precisión, regreso a ruta y silencio tras una sola muestra exterior | Sin confirmación de desvío indebida |
| T21 | Corredor quieto con ruido GPS y corredor que avanza | STATIONARY solo cuando cumple la ventana/radio/calidad |
| T22 | Corredor sin primera posición, pérdida posterior y muestra antigua reenviada | NO_GPS al vencer el umbral correcto |
| T23 | Paneles cerrados y dos evaluaciones simultáneas | El proceso sigue; una sola alerta activa |
| T24 | INSERT de alerta rechazado | Contador de creadas no aumenta; error tratado |
| T25 | Reconocer/asignar/atender/resolver desde mapa y centro de alertas | Permisos, notas, fechas y registro de acciones consistentes |
| T26 | Resolver anomalía y volver a evaluar con datos antiguos | Sin recreación inmediata de la misma anomalía |
| T27 | Llegada duplicada o fallo intermedio | Una meta; estado/hora/historial atómicos |
| T28 | Cerrar SAFE con alerta activa o desde RACING | Rechazo sin cambios parciales |
| T29 | FINISHED y WITHDRAWN con verificación completa | SAFE con responsable y fuente correcta |
| T30 | Asociar evento, inscripción y credencial incompatibles | Rechazo en la operación/base |
| T31 | Ruta de un punto o fallo al guardarla | Rechazo y conservación de la ruta anterior |
| T32 | Demo habilitada/deshabilitada y roles diferentes | Solo escenario/actor autorizado puede simular |
| T33 | Seed repetido y reset de uno de dos eventos | Fixtures coherentes y segundo evento intacto |
| T34 | Teléfono con HTTPS, GPS y cámara reales | Permisos, escaneo y seguimiento comprobados; limitaciones registradas |
| T35 | Llegada/retiro mientras la pantalla de rastreo sigue abierta; intento de seguir insertando GPS directamente | Estado sincronizado, emisión de carrera detenida e inserción fuera de estado rechazada |

Las pruebas aisladas del diagnóstico sirven para reproducir defectos del evaluador. Actualiza sus expectativas para que la ausencia de autenticación sea rechazada y los casos funcionales pasen por un contexto autorizado. Una prueba que conserva deliberadamente el comportamiento defectuoso no demuestra una corrección.

Cuando una comprobación dependa de acceso, infraestructura o un dispositivo no disponible, entrega lo implementado y la evidencia local, y registra exactamente la comprobación bloqueada y cómo ejecutarla. Un bloqueo externo no justifica abandonar las demás correcciones independientes.

## 7. Orden recomendado de ejecución

1. Leer el repositorio, registrar el estado inicial y reproducir los fallos. Conservar cambios ajenos y confirmar la ubicación de trabajo.
2. Resolver C01 para tener herramientas y compilación reproducibles.
3. Diseñar y aplicar en desarrollo las migraciones de C02, C10 y C11, junto con las operaciones transaccionales necesarias de C09. Resolver el bootstrap y el perfil primero.
4. Cerrar el circuito de evento/inscripción/QR de C13 y C09.
5. Corregir SOS/GPS y mapa: C05 y C06.
6. Proteger y completar la evaluación independiente del navegador: C03 y C04.
7. Completar atención, trazabilidad, llegada/retiro y SAFE: C12 y C08.
8. Corregir y ensayar demo, seed y reinicio: C07 y C14.
9. Ejecutar la batería de aceptación, corregir los resultados y actualizar los documentos.

Puedes ajustar el orden para respetar dependencias reales, manteniendo trazabilidad con los identificadores C01–C14.

## 8. Qué debes entregar al terminar

Entrega los cambios del aplicativo y estos archivos actualizados o nuevos:

- `docs/CORRECTION_REPORT.md`: matriz C01–C14 con estado `IMPLEMENTADO_Y_VERIFICADO`, `IMPLEMENTADO_PENDIENTE_DE_VERIFICAR`, `BLOQUEADO` o `PENDIENTE`; archivos relevantes; migraciones; evidencia T01–T35; limitaciones concretas.
- `docs/TEST_RESULTS.md`: comandos ejecutados, entorno/fecha, códigos de salida, resultados resumidos y fallos pendientes. Identifica por separado pruebas aisladas, base real, navegador y teléfono.
- `docs/SUPABASE_SETUP.md`: secuencia de actualización desde la base existente y desde cero, configuración Auth/Realtime, privilegios, variables y pasos externos que falten.
- `docs/DEMO_GUIDE.md`: recorrido reproducible con cuentas de prueba, estados, configuración, proceso de alertas, inicio/reinicio acotado y requisitos de HTTPS.
- `README.md`: instalación y comandos que realmente existen, desarrollo web, proceso de alertas, pruebas y compilación.
- `docs/PLAN.md`, `docs/FINAL_REPORT.md`, arquitectura y base de datos: deben coincidir con el código y los resultados actuales.
- `.env.example`, migraciones incrementales y las pruebas automatizadas necesarias.

En el resumen final informa qué quedó funcionando, qué se comprobó conectado a Supabase, qué continúa simulado de forma deliberada y qué requiere una acción externa concreta. No marques una fase completa únicamente porque existe una página o una tabla. Un resultado de tipos con archivos generados viejos tampoco reemplaza una compilación limpia.

**El trabajo se considera cerrado cuando el flujo de 2 funciona con los permisos de 3, las correcciones C01–C14 están resueltas y verificadas en el entorno correspondiente, y las evidencias de 6 están entregadas. Si queda una comprobación externa pendiente, identifícala explícitamente y conserva ese estado pendiente en el plan.**
