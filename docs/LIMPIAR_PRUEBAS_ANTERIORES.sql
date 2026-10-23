-- SAFE RACE: LIMPIEZA OPCIONAL DE DOS EVENTOS DE PRUEBA IDENTIFICADOS
-- No es una migración. Ejecutar completo en SQL Editor con una cuenta administradora.
-- PREDETERMINADO: VISTA PREVIA, SIN BORRADO.
-- Antes de ejecutar el borrado: apagar accesorios, detener simulaciones/evaluador
-- y exportar cualquier resultado que se quiera conservar.
-- Conserva auth.users, profiles, organizations y organization_members.
-- Para borrar: cambiar v_ejecutar a true y escribir la frase indicada abajo.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '90s';
CREATE TEMP TABLE sr_cleanup_targets_20261022(id uuid PRIMARY KEY, nombre text NOT NULL) ON COMMIT DROP;
INSERT INTO sr_cleanup_targets_20261022 VALUES
 ('e767c23d-740d-49a2-ba90-c5c7af043d6e','Maratón Demo 10K'),
 ('cb77afff-d569-4c23-9786-0d3bdfd311fe','Prueba GPS Safe Race');

-- Este resultado es una vista previa; sus cantidades pueden cambiar mientras se reciben datos.
SELECT t.id,t.nombre AS nombre_esperado,e.name AS nombre_en_base,e.status,
 (SELECT count(*) FROM public.registrations r WHERE r.event_id=t.id) AS inscripciones,
 (SELECT count(*) FROM public.gps_positions g WHERE g.event_id=t.id OR g.registration_id IN(SELECT id FROM public.registrations WHERE event_id=t.id)) AS posiciones,
 (SELECT count(*) FROM public.alerts a WHERE a.event_id=t.id) AS alertas,
 (SELECT count(*) FROM public.gps_devices d JOIN public.registrations r ON r.id=d.registration_id WHERE r.event_id=t.id) AS accesorios,
 (SELECT count(*) FROM public.event_routes x WHERE x.event_id=t.id) AS versiones_ruta
FROM sr_cleanup_targets_20261022 t LEFT JOIN public.events e ON e.id=t.id ORDER BY t.nombre;

DO $limpieza$
DECLARE
 v_ejecutar boolean := false; -- Cambiar a true únicamente después de revisar la vista previa.
 v_confirmacion text := ''; -- Escribir: BORRAR SOLO LAS DOS PRUEBAS SAFE RACE
 v_ids uuid[];
 v_regs uuid[];
 v_dispositivos uuid[];
 v_alertas uuid[];
 v_rutas uuid[];
 v_total integer;
BEGIN
 IF NOT v_ejecutar THEN
  RAISE NOTICE 'VISTA PREVIA: no se eliminó ningún registro. Revisa el resultado superior.';
  RETURN;
 END IF;
 IF v_confirmacion IS DISTINCT FROM 'BORRAR SOLO LAS DOS PRUEBAS SAFE RACE' THEN
  RAISE EXCEPTION 'Falta la frase exacta de confirmación. Operación cancelada.';
 END IF;
 -- Orden de bloqueo compatible con operaciones de inscripción/ingesta.
 PERFORM 1 FROM public.events e JOIN sr_cleanup_targets_20261022 t ON t.id=e.id ORDER BY e.id FOR UPDATE OF e;
 SELECT count(*),array_agg(e.id ORDER BY e.id) INTO v_total,v_ids
 FROM public.events e JOIN sr_cleanup_targets_20261022 t ON t.id=e.id AND t.nombre=e.name;
 IF v_total<>2 THEN
  RAISE EXCEPTION 'Los dos identificadores y nombres no coinciden con la base. No se borró nada.';
 END IF;
 PERFORM 1 FROM public.registrations WHERE event_id=ANY(v_ids) ORDER BY id FOR UPDATE;
 SELECT coalesce(array_agg(id),'{}'::uuid[]) INTO v_regs FROM public.registrations WHERE event_id=ANY(v_ids);
 PERFORM 1 FROM public.gps_devices WHERE registration_id=ANY(v_regs) ORDER BY id FOR UPDATE;
 SELECT coalesce(array_agg(id),'{}'::uuid[]) INTO v_dispositivos FROM public.gps_devices WHERE registration_id=ANY(v_regs);
 SELECT coalesce(array_agg(id),'{}'::uuid[]) INTO v_alertas FROM public.alerts WHERE event_id=ANY(v_ids) OR registration_id=ANY(v_regs);
 SELECT coalesce(array_agg(id),'{}'::uuid[]) INTO v_rutas FROM public.event_routes WHERE event_id=ANY(v_ids);

 DELETE FROM public.sos_requests WHERE registration_id=ANY(v_regs) OR alert_id=ANY(v_alertas);
 DELETE FROM public.alert_actions WHERE alert_id=ANY(v_alertas);
 DELETE FROM public.alerts WHERE id=ANY(v_alertas);
 DELETE FROM public.gps_positions WHERE event_id=ANY(v_ids) OR registration_id=ANY(v_regs) OR device_id=ANY(v_dispositivos);
 DELETE FROM public.qr_scans WHERE event_id=ANY(v_ids) OR registration_id=ANY(v_regs);
 DELETE FROM public.finish_events WHERE event_id=ANY(v_ids) OR registration_id=ANY(v_regs);
 DELETE FROM public.participant_status_history WHERE registration_id=ANY(v_regs);
 DELETE FROM public.device_actions WHERE device_id=ANY(v_dispositivos);
 DELETE FROM public.gps_devices WHERE id=ANY(v_dispositivos);
 DELETE FROM public.qr_credentials WHERE registration_id=ANY(v_regs);
 DELETE FROM public.registrations WHERE id=ANY(v_regs);
 DELETE FROM public.route_points WHERE route_id=ANY(v_rutas);
 DELETE FROM public.event_routes WHERE id=ANY(v_rutas);
 DELETE FROM public.demo_runs WHERE event_id=ANY(v_ids);
 DELETE FROM public.events WHERE id=ANY(v_ids);
 GET DIAGNOSTICS v_total=ROW_COUNT;
 IF v_total<>2 THEN RAISE EXCEPTION 'Cantidad inesperada; se revierte la transacción.'; END IF;
 RAISE NOTICE 'Se eliminaron únicamente las dos pruebas indicadas y sus registros dependientes. Cuentas y organizaciones conservadas.';
END $limpieza$;
COMMIT;
-- Si hay cualquier error, la transacción no confirma el borrado. No desactives
-- restricciones para forzarlo: revisa el error y conserva una copia antes de corregir.

