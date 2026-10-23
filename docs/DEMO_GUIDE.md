# Guía de demostración
Actualizado: 22 de octubre de 2026.

1. Completa SUPABASE_SETUP.md. Usa un evento dedicado, nunca datos de una carrera real.
2. Opcional: activa ENABLE_DEMO=true, define DEMO_SEED_PASSWORD con al menos 12 caracteres y ejecuta npm run seed. Crea las cuentas owner/organizer/operator/responder/corredor1/corredor2 @saferace.test solo si no existen. Las cuentas existentes conservan su contraseña. No se ejecutó el seed en la base remota.
3. El seed crea un evento en DRAFT. Dibuja la ruta en la ubicación real de la prueba y configura reglas cortas pero justificadas. Publícalo.
4. Solicita inscripción desde una cuenta participante, apruébala y muestra el QR.
5. Operador: confirma check-in. Organizador: activa el evento. Operador: confirma partida.
6. En Demostración selecciona un corredor RACING y NORMAL, DEVIATION, STATIONARY o NO_GPS. Usa la ruta activa. El escenario transmite cada 5 s; NO_GPS suspende transmisión. Para repetir un escenario detén y vuelve a iniciar.
7. Mantén el worker encendido. Atiende cada alerta en el Centro, asigna responsable y registra notas de resolución.
8. Registra llegada/retiro y luego SAFE. Una alerta pendiente debe impedir SAFE.
9. Para hardware real usa ESP32_GUIDE.md y deja de simular ese corredor.

## Reinicio acotado
Previsualizar:
```powershell
npm run reset-demo -- --event-id UUID_DEL_EVENTO
```
Ejecutar, solo después de revisar el alcance:
```powershell
npm run reset-demo -- --event-id UUID_DEL_EVENTO --execute --confirm UUID_DEL_EVENTO
```
Requiere ENABLE_DEMO=true y evento is_demo. Se reinician posiciones, incidentes, escaneos, llegadas y estados del evento elegido, se revocan accesorios/QR anteriores y se crean nuevos QR aprobados. Se conserva el historial con DEMO_RESET. La configuración y el estado del evento se conservan: compruébalos antes de repetir.
