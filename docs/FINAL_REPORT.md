# Informe de avance — Safe Race
Actualizado: 23 de octubre de 2026.

La actualización quedó instalada en la carpeta local original. Se prepararon las vistas de organizador y corredor en español, navegación y persistencia, QR dentro de la página, información sobre calidad y antigüedad GPS, confirmaciones de operaciones críticas y ayudas por pantalla.

Dispositivos incorpora configuración Wi-Fi por USB desde el navegador y un firmware 2.0.0 con redes persistentes y portal temporal protegido para celular. El firmware compila; aún debe grabarse y comprobarse en la placa física, que informó 1.0.1-wifi durante la revisión.

El aplicativo se ejecuta compilado en localhost:3000. Se revisaron pantallas con propietario y corredor de prueba, incluyendo credencial, historial y seguimiento/SOS. No se enviaron SOS ni se registraron llegadas, retiros u otras mutaciones de carrera. Las 116 pruebas, tipos, lint y build pasan. Las 42 comprobaciones SQL corresponden a la revisión previa y no se repitieron en esta ampliación.

El manual web /manual y el PDF tienen 30 páginas y 28 secciones. El código de limpieza se limita a los dos eventos anteriores, conserva cuentas y organizaciones y empieza en vista previa. No se ejecutó.

La recepción remota del accesorio previo fue observada en la web. ESP32 y PC pueden usar redes distintas con Internet porque el envío va al receptor de Supabase. Esta actualización de configuración no requiere una nueva migración de Supabase. No se aplicaron migraciones ni se publicaron cambios en GitHub.

Antes de afirmar que la prueba completa está lista deben comprobarse el firmware 2.0.0 grabado, USB y celular reales, evaluador activo, captura al aire libre y el ciclo de atención y cierre. El acceso de compañeros a la web desde sus teléfonos requiere una dirección HTTPS accesible; la web actual está limitada a esta PC.

Detalle de entrega: PRESENTATION_READINESS.md. Evidencias: TEST_RESULTS.md y presentation-ui-results.json. Inicio: INICIO_LOCAL.md. Hardware: ESP32_GUIDE.md.
