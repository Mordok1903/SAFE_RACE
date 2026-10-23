# Enrutamiento, persistencia y credencial integrada

Fecha: 22 de octubre de 2026. Cambios aplicados al aplicativo local Safe Race.

## Inscripciones y QR

La consulta identifica explícitamente `profiles!registrations_participant_id_fkey`. La inscripción también referencia perfiles administrativos; omitir la clave causaba la relación ambigua de PostgREST. Se conservan todas las claves y las políticas de seguridad.

Cada inscripción aprobada tiene **Ver credencial QR / Ocultar QR**. La credencial activa se consulta con la sesión del usuario y se muestra dentro de la tarjeta. Abrirla no genera otro QR ni abre otra pestaña. Se recuerda solamente si estaba abierta; el token se vuelve a consultar y no se guarda como borrador.

## Recarga y sesión

El proxy comunica a las páginas la dirección solicitada, incluidos sus parámetros, sobrescribiendo cualquier encabezado de retorno enviado por el cliente. Las páginas protegidas verifican la identidad y los permisos. Si falta la sesión, el acceso conserva esa dirección en `next`; las direcciones externas y las rutas no permitidas se rechazan.

La renovación de sesión conserva las cookies tanto para la solicitud actual como para la respuesta, además de los encabezados privados de caché. Un fallo transitorio de autenticación presenta una opción de reintentar. La página de perfil conserva el destino al completarse. La última página recordada está separada por usuario.

## Qué se conserva

| Información | Conservación |
|---|---|
| Datos confirmados del evento, inscripciones, rutas y alertas | Supabase; se vuelven a consultar al cargar |
| Borradores de creación y configuración de eventos | Navegador, separados por usuario y formulario, hasta siete días |
| Puntos de una ruta sin guardar | Navegador, separados por usuario, evento y versión de origen |
| Perfil, motivos y notas sin enviar | Pestaña actual, separados por usuario y operación |
| Centro y acercamiento del mapa | Navegador, separados por usuario, evento y modo |
| QR desplegado | Solo el estado abierto/cerrado en la pestaña |

Los borradores requieren **Guardar** para modificar los datos del servidor. Se eliminan después de una confirmación exitosa o con **Descartar borrador**. Un cambio en los datos originales invalida un borrador antiguo. Cerrar sesión elimina los borradores de esa cuenta. Contraseñas, tokens y credenciales del accesorio quedan fuera del guardado de borradores.

Esta conservación depende del mismo navegador y dirección de acceso. Borrar los datos del navegador elimina borradores y preferencias locales. No equivale a funcionamiento sin conexión ni sincroniza los borradores entre equipos.

## Comprobaciones realizadas

- Inscripciones abre con la cuenta real autorizada, sin la relación ambigua.
- El QR carga dentro de la tarjeta. Recargar conserva la dirección, la sesión y el QR desplegado después de completar la carga.
- Crear evento: dos campos sin enviar se recuperan después de recargar; se descarta el borrador de prueba sin crear un evento.
- Configuración: un valor sin enviar se recupera después de recargar; se descarta y vuelve al valor original sin guardar en Supabase.
- Ruta: un tercer punto sin guardar se recupera después de recargar, junto con el acercamiento del mapa. Al descartar el borrador reaparecen los dos puntos originales; no se activa una versión nueva.
- Vitest: 90 casos aprobados, incluidos 21 de persistencia y navegación y tres del proxy de sesión.
- HTTP local por `127.0.0.1:3000`: tres solicitudes anónimas a páginas protegidas devuelven 307 al acceso con su ruta y consulta originales. El encabezado de retorno enviado por el cliente se ignora. Evidencia: `tests/routing-http-results.json`.
- TypeScript y ESLint: código de salida 0 después de los últimos ajustes.
- Compilación final de la copia revisada: Next.js 16.3.6 con Webpack, código 0; comprobación de tipos y generación de rutas completadas. Se utilizó Webpack porque la copia comparte las dependencias mediante una unión de carpetas. El servidor de desarrollo original no se reinició ni se reemplazó su caché de compilación.

La renovación del proxy se comprueba con respuestas simuladas; no se forzó la caducidad de la sesión real. No se cerró la sesión del usuario ni se regeneraron credenciales. Estas comprobaciones no sustituyen la validación física del accesorio GPS.

## Supabase

Estas correcciones de consulta, interfaz y navegación no requieren una migración nueva ni cambios adicionales en el panel de Supabase.
