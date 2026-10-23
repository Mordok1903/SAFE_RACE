-- SAFE RACE 004: authoritative business operations. Apply after 001+002.
-- Self-contained: also upgrades installations that have already applied 003.
-- No rows are deleted. Run the complete file as one transaction.
BEGIN;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS stationary_radius_meters integer NOT NULL DEFAULT 10;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS max_sample_gap_seconds integer NOT NULL DEFAULT 30;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS max_usable_accuracy_meters integer NOT NULL DEFAULT 50;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS max_old_sample_age_seconds integer NOT NULL DEFAULT 60;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS tracking_source text NOT NULL DEFAULT 'BROWSER' CHECK (tracking_source IN ('BROWSER','ESP32'));
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES public.events(id);
UPDATE public.gps_positions g SET event_id=r.event_id FROM public.registrations r WHERE g.registration_id=r.id AND g.event_id IS NULL;
ALTER TABLE public.gps_positions ALTER COLUMN event_id SET NOT NULL;
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'BROWSER' CHECK (source IN ('BROWSER','ESP32','DEMO'));
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS sample_id uuid;
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS device_id uuid;
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS hdop double precision CHECK (hdop > 0 AND hdop < 100);
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS satellites integer CHECK (satellites BETWEEN 0 AND 99);
ALTER TABLE public.gps_positions ADD COLUMN IF NOT EXISTS fix_quality integer CHECK (fix_quality BETWEEN 0 AND 8);
CREATE UNIQUE INDEX IF NOT EXISTS gps_sample_idempotency ON public.gps_positions(registration_id,source,sample_id);
CREATE INDEX IF NOT EXISTS gps_event_received ON public.gps_positions(event_id,received_at DESC);
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS request_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS sos_request_idempotency ON public.alerts(registration_id,request_id);
ALTER TABLE public.qr_scans ALTER COLUMN registration_id DROP NOT NULL;
CREATE TABLE IF NOT EXISTS public.demo_runs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id), actor_id uuid REFERENCES public.profiles(id), action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), details jsonb);
ALTER TABLE public.demo_runs ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.sos_requests(registration_id uuid NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,request_id uuid NOT NULL,alert_id uuid NOT NULL REFERENCES public.alerts(id) ON DELETE CASCADE,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(registration_id,request_id));
ALTER TABLE public.sos_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sos_requests FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.sos_requests TO service_role;

CREATE OR REPLACE FUNCTION public.sr_role(p_org uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.role FROM public.organization_members m WHERE m.organization_id=p_org AND m.user_id=auth.uid()
$$;
CREATE OR REPLACE FUNCTION public.sr_require_role(p_org uuid,p_min text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v text := public.sr_role(p_org);
BEGIN
 IF auth.uid() IS NULL OR v IS NULL OR
 (p_min='OWNER' AND v<>'OWNER') OR
 (p_min='ORGANIZER' AND v NOT IN ('OWNER','ORGANIZER')) OR
 (p_min='OPERATOR' AND v NOT IN ('OWNER','ORGANIZER','OPERATOR'))
 THEN RAISE EXCEPTION 'No autorizado para esta operación' USING ERRCODE='42501'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.sr_read_registration(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.registrations r JOIN public.events e ON e.id=r.event_id WHERE r.id=p_id AND (r.participant_id=auth.uid() OR public.sr_role(e.organization_id) IS NOT NULL))
$$;
CREATE OR REPLACE FUNCTION public.sr_read_profile(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT p_id=auth.uid() OR EXISTS(
 SELECT 1 FROM public.registrations r JOIN public.events e ON e.id=r.event_id WHERE r.participant_id=p_id AND public.sr_role(e.organization_id) IN ('OWNER','ORGANIZER'))
 OR EXISTS(SELECT 1 FROM public.organization_members m WHERE m.user_id=p_id AND public.sr_role(m.organization_id) IS NOT NULL)
$$;
CREATE OR REPLACE FUNCTION public.sr_profile_from_auth() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO public.profiles(id,first_name,last_name,document_number,phone,emergency_contact_name,emergency_contact_phone)
 VALUES(NEW.id,coalesce(NEW.raw_user_meta_data->>'first_name',''),coalesce(NEW.raw_user_meta_data->>'last_name',''),
 NEW.raw_user_meta_data->>'document_number',NEW.raw_user_meta_data->>'phone',NEW.raw_user_meta_data->>'emergency_contact_name',NEW.raw_user_meta_data->>'emergency_contact_phone')
 ON CONFLICT(id) DO NOTHING;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS safe_race_profile_on_signup ON auth.users;
CREATE TRIGGER safe_race_profile_on_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sr_profile_from_auth();
INSERT INTO public.profiles(id,first_name,last_name)
SELECT u.id,coalesce(u.raw_user_meta_data->>'first_name',''),coalesce(u.raw_user_meta_data->>'last_name','')
FROM auth.users u WHERE NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=u.id);

-- Remove permissive paths, including policies retained from 001 and 003.
DO $$
DECLARE p record;
BEGIN
 FOR p IN SELECT tablename,policyname FROM pg_policies WHERE schemaname='public'
 AND tablename=ANY(ARRAY['profiles','organizations','organization_members','events','event_routes','route_points','registrations','qr_credentials','qr_scans','gps_positions','alerts','alert_actions','finish_events','participant_status_history','demo_runs'])
 LOOP EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,p.tablename); END LOOP;
END $$;
CREATE POLICY profile_read ON public.profiles FOR SELECT TO authenticated USING(public.sr_read_profile(id));
CREATE POLICY org_read ON public.organizations FOR SELECT TO authenticated USING(public.sr_role(id) IS NOT NULL);
CREATE POLICY member_read ON public.organization_members FOR SELECT TO authenticated USING(public.sr_role(organization_id) IS NOT NULL);
CREATE POLICY event_read ON public.events FOR SELECT TO anon,authenticated USING(status<>'DRAFT' OR public.sr_role(organization_id) IS NOT NULL);
CREATE POLICY route_read ON public.event_routes FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.events e WHERE e.id=event_id AND ((is_active AND e.status<>'DRAFT') OR public.sr_role(e.organization_id) IS NOT NULL)));
CREATE POLICY point_read ON public.route_points FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.event_routes er JOIN public.events e ON e.id=er.event_id WHERE er.id=route_id AND ((er.is_active AND e.status<>'DRAFT') OR public.sr_role(e.organization_id) IS NOT NULL)));
CREATE POLICY registration_read ON public.registrations FOR SELECT TO authenticated USING(public.sr_read_registration(id));
CREATE POLICY qr_read ON public.qr_credentials FOR SELECT TO authenticated USING(public.sr_read_registration(registration_id));
CREATE POLICY scan_read ON public.qr_scans FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.events e WHERE e.id=event_id AND public.sr_role(e.organization_id) IS NOT NULL));
CREATE POLICY gps_read ON public.gps_positions FOR SELECT TO authenticated USING(public.sr_read_registration(registration_id));
CREATE POLICY alert_read ON public.alerts FOR SELECT TO authenticated USING(public.sr_read_registration(registration_id));
CREATE POLICY action_read ON public.alert_actions FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.alerts a WHERE a.id=alert_id AND public.sr_read_registration(a.registration_id)));
CREATE POLICY finish_read ON public.finish_events FOR SELECT TO authenticated USING(public.sr_read_registration(registration_id));
CREATE POLICY history_read ON public.participant_status_history FOR SELECT TO authenticated USING(public.sr_read_registration(registration_id));
CREATE POLICY demo_read ON public.demo_runs FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.events e WHERE e.id=event_id AND public.sr_role(e.organization_id) IN ('OWNER','ORGANIZER')));
REVOKE INSERT,UPDATE,DELETE ON public.profiles,public.organizations,public.organization_members,public.events,public.event_routes,public.route_points,public.registrations,public.qr_credentials,public.qr_scans,public.gps_positions,public.alerts,public.alert_actions,public.finish_events,public.participant_status_history,public.demo_runs FROM anon,authenticated;
GRANT SELECT ON public.profiles,public.organizations,public.organization_members,public.events,public.event_routes,public.route_points,public.registrations,public.qr_credentials,public.qr_scans,public.gps_positions,public.alerts,public.alert_actions,public.finish_events,public.participant_status_history,public.demo_runs TO authenticated;
GRANT SELECT ON public.events,public.event_routes,public.route_points TO anon;

CREATE OR REPLACE FUNCTION public.sr_check_event_relation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_event uuid;
BEGIN
 IF NEW.registration_id IS NOT NULL THEN
 SELECT event_id INTO STRICT v_event FROM public.registrations WHERE id=NEW.registration_id;
 IF NEW.event_id IS NOT NULL AND NEW.event_id<>v_event THEN RAISE EXCEPTION 'Evento e inscripción incompatibles' USING ERRCODE='23514'; END IF;
 NEW.event_id=v_event;
 END IF;
 IF TG_TABLE_NAME='gps_positions' THEN NEW.received_at=now(); END IF;
 IF TG_TABLE_NAME='qr_scans' THEN
 IF NEW.credential_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.qr_credentials q WHERE q.id=NEW.credential_id AND q.registration_id=NEW.registration_id) THEN
 RAISE EXCEPTION 'Credencial e inscripción incompatibles' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['gps_positions','alerts','finish_events','qr_scans'] LOOP
 EXECUTE format('DROP TRIGGER IF EXISTS safe_race_event_relation ON public.%I',t);
 EXECUTE format('CREATE TRIGGER safe_race_event_relation BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.sr_check_event_relation()',t);
END LOOP; END $$;

CREATE OR REPLACE FUNCTION public.rpc_save_profile(p_data jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF length(trim(coalesce(p_data->>'first_name','')))<2 OR length(trim(coalesce(p_data->>'last_name','')))<2 OR length(trim(coalesce(p_data->>'document_number','')))<5 OR length(trim(coalesce(p_data->>'emergency_contact_name','')))<2 OR length(trim(coalesce(p_data->>'emergency_contact_phone','')))<6 THEN RAISE EXCEPTION 'Completa nombre, documento y contacto de emergencia'; END IF;
 INSERT INTO public.profiles(id,first_name,last_name,document_number,phone,emergency_contact_name,emergency_contact_phone)
 VALUES(u,left(trim(p_data->>'first_name'),100),left(trim(p_data->>'last_name'),100),left(trim(p_data->>'document_number'),30),left(p_data->>'phone',30),left(trim(p_data->>'emergency_contact_name'),150),left(trim(p_data->>'emergency_contact_phone'),30))
 ON CONFLICT(id) DO UPDATE SET first_name=excluded.first_name,last_name=excluded.last_name,document_number=excluded.document_number,phone=excluded.phone,emergency_contact_name=excluded.emergency_contact_name,emergency_contact_phone=excluded.emergency_contact_phone;
 RETURN u;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_create_organization(p_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_id uuid:=gen_random_uuid();
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF length(trim(p_name)) NOT BETWEEN 3 AND 150 OR p_name IS NULL THEN RAISE EXCEPTION 'Nombre de organización inválido'; END IF;
 INSERT INTO public.organizations(id,name,slug,created_by) VALUES(v_id,trim(p_name),'org-'||v_id::text,auth.uid());
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_set_member(p_org uuid,p_user uuid,p_role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_old text;
BEGIN
 PERFORM 1 FROM public.organizations WHERE id=p_org FOR UPDATE;
 PERFORM public.sr_require_role(p_org,'OWNER');
 IF p_role IS NOT NULL AND p_role NOT IN ('OWNER','ORGANIZER','OPERATOR','RESPONDER') THEN RAISE EXCEPTION 'Rol inválido'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user) THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
 SELECT role INTO v_old FROM public.organization_members WHERE organization_id=p_org AND user_id=p_user;
 IF v_old='OWNER' AND p_role IS DISTINCT FROM 'OWNER' AND (SELECT count(*) FROM public.organization_members WHERE organization_id=p_org AND role='OWNER')<=1 THEN RAISE EXCEPTION 'La organización debe conservar un OWNER'; END IF;
 IF p_role IS NULL THEN DELETE FROM public.organization_members WHERE organization_id=p_org AND user_id=p_user;
 ELSE INSERT INTO public.organization_members(organization_id,user_id,role) VALUES(p_org,p_user,p_role) ON CONFLICT(organization_id,user_id) DO UPDATE SET role=excluded.role; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_create_event(p_data jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_org uuid:=(p_data->>'organization_id')::uuid; v_id uuid:=gen_random_uuid();
BEGIN
 PERFORM public.sr_require_role(v_org,'ORGANIZER');
 IF length(trim(coalesce(p_data->>'name','')))<5 OR coalesce((p_data->>'distance_meters')::int,0)<100 THEN RAISE EXCEPTION 'Nombre o distancia inválidos'; END IF;
 INSERT INTO public.events(id,organization_id,created_by,name,public_slug,description,location_name,starts_at,distance_meters)
 VALUES(v_id,v_org,auth.uid(),left(trim(p_data->>'name'),150),'carrera-'||v_id::text,left(p_data->>'description',5000),left(p_data->>'location_name',200),(p_data->>'starts_at')::timestamptz,(p_data->>'distance_meters')::int);
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_save_route(p_event uuid,p_points jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events; v_id uuid:=gen_random_uuid(); v_count int;
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event FOR UPDATE;
 PERFORM public.sr_require_role(e.organization_id,'ORGANIZER');
 IF e.status IN ('FINISHED','CANCELLED') THEN RAISE EXCEPTION 'El evento ya está cerrado'; END IF;
 IF jsonb_typeof(p_points)<>'array' OR jsonb_array_length(p_points) NOT BETWEEN 2 AND 5000 THEN RAISE EXCEPTION 'La ruta requiere entre 2 y 5000 puntos'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_points) x WHERE (x->>'latitude') IS NULL OR (x->>'longitude') IS NULL OR NOT ((x->>'latitude')::float8 BETWEEN -90 AND 90 AND (x->>'longitude')::float8 BETWEEN -180 AND 180)) THEN RAISE EXCEPTION 'Coordenadas inválidas'; END IF;
 SELECT count(*) INTO v_count FROM(SELECT DISTINCT (x->>'latitude')::float8,(x->>'longitude')::float8 FROM jsonb_array_elements(p_points) x) s;
 IF v_count<2 THEN RAISE EXCEPTION 'La ruta requiere dos puntos distintos'; END IF;
 INSERT INTO public.event_routes(id,event_id,name,version,is_active,created_by) VALUES(v_id,p_event,'Ruta '||to_char(now(),'YYYY-MM-DD HH24:MI'),coalesce((SELECT max(version) FROM public.event_routes WHERE event_id=p_event),0)+1,false,auth.uid());
 INSERT INTO public.route_points(route_id,sequence,latitude,longitude) SELECT v_id,ord::int,(x->>'latitude')::float8,(x->>'longitude')::float8 FROM jsonb_array_elements(p_points) WITH ORDINALITY AS s(x,ord);
 UPDATE public.event_routes SET is_active=false WHERE event_id=p_event AND is_active;
 UPDATE public.event_routes SET is_active=true WHERE id=v_id;
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_event_settings(p_event uuid,p_data jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events; s text;
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event FOR UPDATE;
 PERFORM public.sr_require_role(e.organization_id,'ORGANIZER');
 s:=coalesce(p_data->>'status',e.status);
 IF s NOT IN ('DRAFT','PUBLISHED','REGISTRATION_OPEN','READY','ACTIVE','FINISHED','CANCELLED') THEN RAISE EXCEPTION 'Estado inválido'; END IF;
 IF s<>e.status AND (e.status IN ('FINISHED','CANCELLED') OR (e.status='ACTIVE' AND s NOT IN ('FINISHED','CANCELLED')) OR s='DRAFT') THEN RAISE EXCEPTION 'Transición de evento no permitida'; END IF;
 IF s IN ('PUBLISHED','REGISTRATION_OPEN','READY','ACTIVE') AND NOT EXISTS(SELECT 1 FROM public.event_routes er JOIN public.route_points p ON p.route_id=er.id WHERE er.event_id=p_event AND er.is_active GROUP BY er.id HAVING count(DISTINCT (p.latitude,p.longitude))>=2) THEN RAISE EXCEPTION 'Guarda una ruta válida antes de publicar o activar'; END IF;
 IF s='FINISHED' AND (EXISTS(SELECT 1 FROM public.registrations WHERE event_id=p_event AND registration_status='APPROVED' AND race_status<>'SAFE') OR EXISTS(SELECT 1 FROM public.alerts WHERE event_id=p_event AND status<>'RESOLVED')) THEN RAISE EXCEPTION 'Aún hay participantes o incidentes pendientes de cierre'; END IF;
 UPDATE public.events SET status=s,
 route_tolerance_meters=coalesce((p_data->>'route_tolerance_meters')::int,route_tolerance_meters),
 deviation_time_seconds=coalesce((p_data->>'deviation_time_seconds')::int,deviation_time_seconds),
 stationary_time_seconds=coalesce((p_data->>'stationary_time_seconds')::int,stationary_time_seconds),
 no_gps_time_seconds=coalesce((p_data->>'no_gps_time_seconds')::int,no_gps_time_seconds),
 stationary_radius_meters=coalesce((p_data->>'stationary_radius_meters')::int,stationary_radius_meters),
 max_sample_gap_seconds=coalesce((p_data->>'max_sample_gap_seconds')::int,max_sample_gap_seconds),
 max_usable_accuracy_meters=coalesce((p_data->>'max_usable_accuracy_meters')::int,max_usable_accuracy_meters),
 max_old_sample_age_seconds=coalesce((p_data->>'max_old_sample_age_seconds')::int,max_old_sample_age_seconds),
 max_participants=CASE WHEN p_data ? 'max_participants' THEN nullif(p_data->>'max_participants','')::int ELSE max_participants END,
 registration_open_at=CASE WHEN p_data ? 'registration_open_at' THEN nullif(p_data->>'registration_open_at','')::timestamptz ELSE registration_open_at END,
 registration_close_at=CASE WHEN p_data ? 'registration_close_at' THEN nullif(p_data->>'registration_close_at','')::timestamptz ELSE registration_close_at END,
 is_demo=coalesce((p_data->>'is_demo')::boolean,is_demo) WHERE id=p_event RETURNING * INTO e;
 IF e.route_tolerance_meters NOT BETWEEN 1 AND 10000 OR e.deviation_time_seconds NOT BETWEEN 1 AND 3600 OR e.stationary_time_seconds NOT BETWEEN 1 AND 3600 OR e.no_gps_time_seconds NOT BETWEEN 1 AND 3600 OR e.stationary_radius_meters NOT BETWEEN 1 AND 100 OR e.max_sample_gap_seconds NOT BETWEEN 1 AND 120 OR e.max_old_sample_age_seconds NOT BETWEEN 1 AND 300 OR e.max_usable_accuracy_meters NOT BETWEEN 1 AND 1000 OR (e.registration_close_at IS NOT NULL AND e.registration_open_at IS NOT NULL AND e.registration_close_at<=e.registration_open_at) THEN RAISE EXCEPTION 'Reglas o fechas fuera de rango'; END IF;
END $$;
DROP FUNCTION IF EXISTS public.rpc_request_registration(uuid);
CREATE OR REPLACE FUNCTION public.rpc_request_registration(p_event_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events; r uuid; n int;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event_id FOR UPDATE;
 SELECT id INTO r FROM public.registrations WHERE event_id=e.id AND participant_id=auth.uid();
 IF r IS NOT NULL THEN RETURN r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND length(trim(first_name))>=2 AND length(trim(last_name))>=2 AND length(coalesce(document_number,''))>=5 AND length(coalesce(emergency_contact_name,''))>=2 AND length(coalesce(emergency_contact_phone,''))>=6) THEN RAISE EXCEPTION 'Completa tu perfil y contacto de emergencia'; END IF;
 IF e.status NOT IN ('PUBLISHED','REGISTRATION_OPEN') OR now()<coalesce(e.registration_open_at,now()) OR now()>coalesce(e.registration_close_at,now()) THEN RAISE EXCEPTION 'Las inscripciones están cerradas'; END IF;
 SELECT count(*) INTO n FROM public.registrations WHERE event_id=e.id AND registration_status IN ('PENDING','APPROVED') AND NOT(race_status='WITHDRAWN' AND start_at IS NULL);
 IF e.max_participants IS NOT NULL AND n>=e.max_participants THEN RAISE EXCEPTION 'No quedan cupos'; END IF;
 INSERT INTO public.registrations(event_id,participant_id) VALUES(e.id,auth.uid()) RETURNING id INTO r;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_registration_action(p_registration uuid,p_action text,p_notes text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.registrations; e public.events; v_event uuid; v_before text; v_actor uuid:=auth.uid();
BEGIN
 SELECT event_id INTO STRICT v_event FROM public.registrations WHERE id=p_registration;
 SELECT * INTO STRICT e FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=p_registration FOR UPDATE;
 v_before:=r.race_status;
 IF p_action='WITHDRAW' AND r.participant_id=v_actor AND v_actor IS NOT NULL THEN NULL;
 ELSE PERFORM public.sr_require_role(e.organization_id,CASE WHEN p_action IN ('APPROVE','REJECT','SAFE') THEN 'ORGANIZER' ELSE 'OPERATOR' END); END IF;
 IF p_action='APPROVE' THEN
   IF r.registration_status='APPROVED' THEN RETURN to_jsonb(r); END IF;
   IF r.registration_status<>'PENDING' OR e.status IN ('DRAFT','FINISHED','CANCELLED') THEN RAISE EXCEPTION 'Solicitud no aprobable'; END IF;
   UPDATE public.registrations SET registration_status='APPROVED',participant_code='P'||substr(replace(gen_random_uuid()::text,'-',''),1,10),approved_at=now(),approved_by=v_actor,_last_status_source='APPROVAL' WHERE id=r.id RETURNING * INTO r;
   INSERT INTO public.qr_credentials(registration_id) VALUES(r.id);
 ELSIF p_action='REJECT' THEN
   IF r.registration_status<>'PENDING' OR length(trim(coalesce(p_notes,'')))<5 THEN RAISE EXCEPTION 'Solicitud pendiente y motivo de al menos 5 caracteres requeridos'; END IF;
   UPDATE public.registrations SET registration_status='REJECTED',rejection_reason=p_notes,_last_status_source='REJECTION' WHERE id=r.id RETURNING * INTO r;
 ELSIF p_action='FINISH' THEN
   IF r.race_status IN ('FINISHED','SAFE') THEN RETURN to_jsonb(r); END IF;
   IF r.registration_status<>'APPROVED' OR r.race_status<>'RACING' OR e.status<>'ACTIVE' THEN RAISE EXCEPTION 'El corredor no está en carrera activa'; END IF;
   INSERT INTO public.finish_events(event_id,registration_id,source,status,validated_by,validated_at) VALUES(e.id,r.id,'MANUAL','VALIDATED',v_actor,now());
   UPDATE public.registrations SET race_status='FINISHED',finish_at=now(),_last_status_source='FINISH_EVENT' WHERE id=r.id RETURNING * INTO r;
 ELSIF p_action='WITHDRAW' THEN
   IF r.race_status='WITHDRAWN' THEN RETURN to_jsonb(r); END IF;
   IF r.registration_status<>'APPROVED' OR r.race_status IN ('FINISHED','SAFE') OR length(trim(coalesce(p_notes,'')))<5 THEN RAISE EXCEPTION 'Retiro no permitido o motivo incompleto'; END IF;
   UPDATE public.registrations SET race_status='WITHDRAWN',withdrawn_at=now(),_last_status_source='WITHDRAWAL' WHERE id=r.id RETURNING * INTO r;
 ELSIF p_action='SAFE' THEN
   IF r.race_status='SAFE' THEN RETURN to_jsonb(r); END IF;
   IF r.registration_status<>'APPROVED' OR r.race_status NOT IN ('FINISHED','WITHDRAWN') OR length(trim(coalesce(p_notes,'')))<5 THEN RAISE EXCEPTION 'Verifica una llegada o retiro y registra el motivo'; END IF;
   IF EXISTS(SELECT 1 FROM public.alerts WHERE registration_id=r.id AND status<>'RESOLVED') THEN RAISE EXCEPTION 'Hay alertas activas: resuélvelas antes del cierre SAFE'; END IF;
   UPDATE public.registrations SET race_status='SAFE',safe_closed_at=now(),safe_closed_by=v_actor,_last_status_source='ORGANIZER' WHERE id=r.id RETURNING * INTO r;
 ELSE RAISE EXCEPTION 'Acción desconocida'; END IF;
 INSERT INTO public.participant_status_history(registration_id,previous_status,new_status,source,changed_by,metadata) VALUES(r.id,v_before,r.race_status,p_action,v_actor,jsonb_build_object('notes',p_notes,'registration_status',r.registration_status));
 RETURN to_jsonb(r);
END $$;

CREATE OR REPLACE FUNCTION public.rpc_scan_credential(p_event uuid,p_token text,p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events; q public.qr_credentials; r public.registrations; v_result text:='INVALID'; v_message text:='Credencial inválida'; v_ok boolean:=false; v_id uuid;
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event FOR UPDATE;
 PERFORM public.sr_require_role(e.organization_id,'OPERATOR');
 IF p_action NOT IN ('CHECK_IN','START') THEN RAISE EXCEPTION 'Selecciona check-in o partida'; END IF;
 IF p_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN SELECT * INTO q FROM public.qr_credentials WHERE qr_token=p_token::uuid; END IF;
 IF q.id IS NOT NULL THEN
 SELECT * INTO STRICT r FROM public.registrations WHERE id=q.registration_id FOR UPDATE;
 IF r.event_id<>p_event THEN v_result:='WRONG_EVENT'; v_message:='El QR pertenece a otro evento';
 ELSIF NOT q.is_active OR q.revoked_at IS NOT NULL THEN v_result:='REVOKED'; v_message:='Credencial revocada';
 ELSIF r.registration_status<>'APPROVED' THEN v_message:='Inscripción no aprobada';
 ELSIF p_action='CHECK_IN' AND r.race_status IN ('REGISTERED','RACING','FINISHED','SAFE') THEN v_result:='DUPLICATE';v_ok:=true;v_message:='Check-in ya registrado';
 ELSIF p_action='START' AND r.race_status IN ('RACING','FINISHED','SAFE') THEN v_result:='DUPLICATE';v_ok:=true;v_message:='Partida ya registrada';
 ELSIF p_action='CHECK_IN' AND r.race_status='NOT_STARTED' AND e.status NOT IN ('FINISHED','CANCELLED') THEN
 UPDATE public.registrations SET race_status='REGISTERED',check_in_at=now(),_last_status_source='QR_CHECKIN' WHERE id=r.id RETURNING * INTO r;v_result:='SUCCESS';v_ok:=true;v_message:='Check-in registrado';
 ELSIF p_action='START' AND r.race_status='REGISTERED' AND e.status='ACTIVE' THEN
 UPDATE public.registrations SET race_status='RACING',start_at=now(),_last_status_source='QR_START' WHERE id=r.id RETURNING * INTO r;v_result:='SUCCESS';v_ok:=true;v_message:='Partida registrada';
 ELSE v_message:='Estado de corredor o evento incompatible'; END IF;
 END IF;
 -- Wrong-event attempts must not store a foreign registration/credential pair.
 IF r.event_id=p_event THEN v_id:=r.id; END IF;
 INSERT INTO public.qr_scans(registration_id,credential_id,event_id,scan_type,scanned_by,result,notes) VALUES(v_id,CASE WHEN v_id IS NOT NULL THEN q.id END,p_event,p_action,auth.uid(),v_result,v_message);
 RETURN jsonb_build_object('ok',v_ok,'message',v_message,'race_status',CASE WHEN v_id IS NOT NULL THEN r.race_status END,'registration_id',v_id);
END $$;

CREATE OR REPLACE FUNCTION public.rpc_send_sos(p_registration uuid,p_reason text,p_request_id uuid,p_lat double precision DEFAULT NULL,p_lng double precision DEFAULT NULL,p_details text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.registrations; e public.events; v_event uuid; v_id uuid;
BEGIN
 SELECT event_id INTO STRICT v_event FROM public.registrations WHERE id=p_registration;
 SELECT * INTO STRICT e FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=p_registration FOR UPDATE;
 IF auth.uid() IS NULL OR r.participant_id<>auth.uid() OR r.registration_status<>'APPROVED' OR r.race_status='SAFE' THEN RAISE EXCEPTION 'SOS no autorizado' USING ERRCODE='42501'; END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 2 AND 100 OR p_request_id IS NULL OR (p_lat IS NULL)<>(p_lng IS NULL) OR (p_lat IS NOT NULL AND NOT(p_lat BETWEEN -90 AND 90 AND p_lng BETWEEN -180 AND 180)) THEN RAISE EXCEPTION 'Datos de SOS inválidos'; END IF;
 SELECT alert_id INTO v_id FROM public.sos_requests WHERE registration_id=r.id AND request_id=p_request_id;
 IF v_id IS NULL THEN SELECT id INTO v_id FROM public.alerts WHERE registration_id=r.id AND request_id=p_request_id; END IF;
 IF v_id IS NOT NULL THEN RETURN v_id; END IF;
 SELECT id INTO v_id FROM public.alerts WHERE registration_id=r.id AND type='SOS' AND status<>'RESOLVED';
 IF v_id IS NULL THEN
 INSERT INTO public.alerts(event_id,registration_id,type,severity,status,sos_reason,title,latitude,longitude,details,request_id) VALUES(e.id,r.id,'SOS','CRITICAL','CREATED',p_reason,'SOS: '||p_reason,p_lat,p_lng,left(p_details,2000),p_request_id) RETURNING id INTO v_id;
 INSERT INTO public.alert_actions(alert_id,actor_id,action,notes) VALUES(v_id,auth.uid(),'CREATED',p_reason);
 ELSE
 INSERT INTO public.alert_actions(alert_id,actor_id,action,notes) VALUES(v_id,auth.uid(),'SOS_UPDATE',p_reason);
 END IF;
 INSERT INTO public.sos_requests(registration_id,request_id,alert_id) VALUES(r.id,p_request_id,v_id) ON CONFLICT DO NOTHING;
 RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.rpc_alert_action(p_alert uuid,p_action text,p_notes text DEFAULT NULL,p_assigned uuid DEFAULT NULL,p_withdraw boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.alerts; e public.events; v_event uuid; v_role text; v_reg uuid; r public.registrations;
BEGIN
 SELECT event_id,registration_id INTO STRICT v_event,v_reg FROM public.alerts WHERE id=p_alert;
 SELECT * INTO STRICT e FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=v_reg FOR UPDATE;
 SELECT * INTO STRICT a FROM public.alerts WHERE id=p_alert FOR UPDATE;
 PERFORM public.sr_require_role(e.organization_id,'RESPONDER');
 v_role:=public.sr_role(e.organization_id);
 IF a.status='RESOLVED' THEN RETURN to_jsonb(a); END IF;
 IF p_action='ACK' THEN UPDATE public.alerts SET status=CASE WHEN status='CREATED' THEN 'ACKNOWLEDGED' ELSE status END,acknowledged_at=coalesce(acknowledged_at,now()) WHERE id=a.id;
 ELSIF p_action='ASSIGN' THEN
   IF p_assigned IS NULL OR NOT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id=e.organization_id AND user_id=p_assigned) THEN RAISE EXCEPTION 'Responsable no pertenece a la organización'; END IF;
   IF v_role='RESPONDER' AND (p_assigned<>auth.uid() OR (a.assigned_to IS NOT NULL AND a.assigned_to<>auth.uid())) THEN RAISE EXCEPTION 'Solo puedes asumir una alerta sin responsable' USING ERRCODE='42501'; END IF;
   UPDATE public.alerts SET status='ASSIGNED',assigned_to=p_assigned WHERE id=a.id;
 ELSIF p_action IN ('START','RESOLVE') THEN
   IF v_role='RESPONDER' AND a.assigned_to IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'La alerta no está asignada a ti' USING ERRCODE='42501'; END IF;
   IF p_action='START' THEN UPDATE public.alerts SET status='IN_PROGRESS',in_progress_at=coalesce(in_progress_at,now()) WHERE id=a.id;
   ELSE
    IF length(trim(coalesce(p_notes,'')))<5 THEN RAISE EXCEPTION 'Registra el motivo de resolución'; END IF;
    UPDATE public.alerts SET status='RESOLVED',resolved_at=now(),resolution_notes=p_notes WHERE id=a.id;
    IF p_withdraw THEN PERFORM public.sr_require_role(e.organization_id,'OPERATOR'); PERFORM public.rpc_registration_action(r.id,'WITHDRAW',p_notes); END IF;
   END IF;
 ELSE RAISE EXCEPTION 'Acción desconocida'; END IF;
 INSERT INTO public.alert_actions(alert_id,actor_id,action,notes) VALUES(a.id,auth.uid(),p_action,CASE WHEN p_action='ASSIGN' THEN 'Responsable: '||p_assigned::text||coalesce(' · '||p_notes,'') ELSE p_notes END);
 SELECT * INTO a FROM public.alerts WHERE id=a.id;
 RETURN to_jsonb(a);
END $$;

CREATE OR REPLACE FUNCTION public.sr_insert_position(p_registration uuid,p_sample jsonb,p_source text,p_device uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.registrations; e public.events; v_event uuid; v_sample uuid:=(p_sample->>'sample_id')::uuid; v_capture timestamptz:=(p_sample->>'captured_at')::timestamptz; v_id bigint; v_lat float8:=(p_sample->>'latitude')::float8;v_lng float8:=(p_sample->>'longitude')::float8;
BEGIN
 SELECT event_id INTO STRICT v_event FROM public.registrations WHERE id=p_registration;
 SELECT * INTO STRICT e FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=p_registration FOR UPDATE;
 IF r.registration_status<>'APPROVED' OR r.race_status<>'RACING' OR e.status<>'ACTIVE' THEN RAISE EXCEPTION 'RACE_NOT_ACTIVE' USING ERRCODE='P0002'; END IF;
 IF v_sample IS NULL OR v_capture IS NULL OR v_lat IS NULL OR v_lng IS NULL OR NOT(v_lat BETWEEN -90 AND 90 AND v_lng BETWEEN -180 AND 180) OR v_capture>now()+interval '30 seconds' OR v_capture<now()-interval '1 day' THEN RAISE EXCEPTION 'INVALID_SAMPLE'; END IF;
 IF (p_sample->>'accuracy_meters' IS NOT NULL AND NOT((p_sample->>'accuracy_meters')::float8 BETWEEN 0 AND 100000)) OR (p_sample->>'speed_mps' IS NOT NULL AND NOT((p_sample->>'speed_mps')::float8 BETWEEN 0 AND 1000)) OR (p_sample->>'heading' IS NOT NULL AND NOT((p_sample->>'heading')::float8>=0 AND (p_sample->>'heading')::float8<360)) THEN RAISE EXCEPTION 'INVALID_SAMPLE'; END IF;
 SELECT id INTO v_id FROM public.gps_positions WHERE registration_id=r.id AND source=p_source AND sample_id=v_sample;
 IF v_id IS NOT NULL THEN RETURN jsonb_build_object('id',v_id,'duplicate',true); END IF;
 IF EXISTS(SELECT 1 FROM public.gps_positions WHERE registration_id=r.id AND source=p_source AND received_at>clock_timestamp()-interval '1 second') THEN RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE='P0003'; END IF;
 INSERT INTO public.gps_positions(registration_id,event_id,latitude,longitude,accuracy_meters,speed_mps,heading,device_timestamp,source,sample_id,device_id,hdop,satellites,fix_quality)
 VALUES(r.id,e.id,v_lat,v_lng,(p_sample->>'accuracy_meters')::float8,(p_sample->>'speed_mps')::float8,(p_sample->>'heading')::float8,v_capture,p_source,v_sample,p_device,(p_sample->>'hdop')::float8,(p_sample->>'satellites')::int,(p_sample->>'fix_quality')::int) RETURNING id INTO v_id;
 RETURN jsonb_build_object('id',v_id,'duplicate',false,'received_at',now());
END $$;
CREATE OR REPLACE FUNCTION public.rpc_browser_position(p_registration uuid,p_sample jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.registrations WHERE id=p_registration AND participant_id=auth.uid() AND tracking_source='BROWSER') THEN RAISE EXCEPTION 'La inscripción no usa el GPS de tu navegador' USING ERRCODE='42501'; END IF;
 RETURN public.sr_insert_position(p_registration,p_sample,'BROWSER');
END $$;
CREATE OR REPLACE FUNCTION public.rpc_persist_detected_alert(p_event uuid,p_registration uuid,p_alert jsonb,p_evaluated_at timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events;r public.registrations;v_id uuid;v_type text:=p_alert->>'type';
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=p_registration FOR UPDATE;
 IF r.event_id<>e.id OR r.registration_status<>'APPROVED' OR r.race_status<>'RACING' OR e.status<>'ACTIVE' THEN RETURN false; END IF;
 IF v_type NOT IN ('DEVIATION','STATIONARY','NO_GPS') OR p_evaluated_at IS NULL OR p_evaluated_at>now()+interval '30 seconds' THEN RAISE EXCEPTION 'Tipo o reloj de evaluación inválido'; END IF;
 IF EXISTS(SELECT 1 FROM public.alerts WHERE registration_id=r.id AND type=v_type AND resolved_at>=p_evaluated_at) THEN RETURN false; END IF;
 INSERT INTO public.alerts(event_id,registration_id,type,severity,title,details,latitude,longitude)
 VALUES(e.id,r.id,v_type,'HIGH',p_alert->>'title',p_alert->>'details',(p_alert->>'latitude')::float8,(p_alert->>'longitude')::float8)
 ON CONFLICT DO NOTHING RETURNING id INTO v_id;
 IF v_id IS NOT NULL THEN INSERT INTO public.alert_actions(alert_id,action,notes) VALUES(v_id,'CREATED','Detección automática'); END IF;
 RETURN v_id IS NOT NULL;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_event_roster(p_event uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events;v_result jsonb;
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event;
 PERFORM public.sr_require_role(e.organization_id,'RESPONDER');
 SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) INTO v_result FROM(
 SELECT r.id,r.participant_code AS code,trim(p.first_name||' '||p.last_name) AS name,r.race_status AS status,r.tracking_source,
 g.latitude AS lat,g.longitude AS lng,g.device_timestamp AS timestamp,g.accuracy_meters,g.source,g.hdop,g.satellites,g.fix_quality
 FROM public.registrations r JOIN public.profiles p ON p.id=r.participant_id
 LEFT JOIN LATERAL(SELECT * FROM public.gps_positions gp WHERE gp.registration_id=r.id ORDER BY gp.device_timestamp DESC,gp.id DESC LIMIT 1) g ON true
 WHERE r.event_id=p_event AND r.registration_status='APPROVED') s;
 RETURN v_result;
END $$;

-- Disable every legacy business RPC; only the explicitly checked operations above
-- remain callable by user sessions. Helpers are not arbitrary role setters.
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT oid::regprocedure AS signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE 'rpc_%' OR proname LIKE 'sr_%')
 LOOP EXECUTE 'REVOKE EXECUTE ON FUNCTION '||f.signature||' FROM PUBLIC,anon,authenticated'; END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.sr_role(uuid),public.sr_read_registration(uuid),public.sr_read_profile(uuid) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_save_profile(jsonb),public.rpc_create_organization(text),public.rpc_set_member(uuid,uuid,text),public.rpc_create_event(jsonb),public.rpc_save_route(uuid,jsonb),public.rpc_event_settings(uuid,jsonb),public.rpc_request_registration(uuid),public.rpc_registration_action(uuid,text,text),public.rpc_scan_credential(uuid,text,text),public.rpc_send_sos(uuid,text,uuid,double precision,double precision,text),public.rpc_alert_action(uuid,text,text,uuid,boolean),public.rpc_browser_position(uuid,jsonb),public.rpc_event_roster(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_persist_detected_alert(uuid,uuid,jsonb,timestamptz) TO service_role;
GRANT ALL ON public.demo_runs TO service_role;
DO $$ DECLARE t text; BEGIN
 IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN
 FOREACH t IN ARRAY ARRAY['gps_positions','alerts','registrations'] LOOP
 IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename=t) THEN EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',t); END IF;
 END LOOP; END IF;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;

