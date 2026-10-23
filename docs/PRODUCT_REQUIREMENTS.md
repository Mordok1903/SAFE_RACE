# Requisitos de Safe Race
Actualizado: 22 de octubre de 2026.

Safe Race permite inscribir, controlar y seguir corredores con trazabilidad administrativa y alertas de seguridad. No determina condiciones médicas.

## Flujos
Participante: cuenta, perfil completo y contacto de emergencia; inscripción; aprobación; QR; check-in y partida explícitos; seguimiento y SOS; llegada o retiro; cierre SAFE por organización.
Organización: evento con ruta válida, reglas de alertas, cupos/ventana, solicitudes, equipo por roles, mapa, atención de incidentes e historial.
Accesorio: ESP32-S3 y NEO-6M envían posición/estado por HTTPS con credencial propia. Puede usar la misma Wi-Fi de la PC, otra red o hotspot con Internet.

## Reglas
El servidor deriva identidad, evento, estados y fechas administrativas. Las operaciones críticas son atómicas. No se permite autoaprobarse ni alterar SAFE desde una sesión participante.
OWNER administra equipo; OWNER/ORGANIZER configuran y aprueban; OPERATOR controla partida/llegada/retiro; RESPONDER atiende alertas libres o asignadas según la matriz de DATABASE.md.
GPS de carrera solo para inscripción aprobada, RACING y evento ACTIVE. Una fuente por inscripción. La última comunicación no equivale a un fix ni a una posición reciente.
SOS funciona con ubicación desconocida; necesita conexión a Internet. No hay botón físico implementado.
Desvío y detención requieren calidad y continuidad; NO_GPS cubre ausencia desde partida. Resolver un incidente exige notas. SAFE exige llegada/retiro previo y ausencia de alertas.

## Límites y aceptación
La web permanece local y Supabase provee servicios remotos. El worker local debe mantenerse encendido. El NEO-6M no transmite por telefonía celular.
Batería, encapsulado y prueba de campo no se consideran verificados por software.
La aceptación sigue T01–T35 de SAFE_RACE_INSTRUCCIONES_PARA_ANTIGRAVITY.md con el estado explícito de TEST_RESULTS.md.
