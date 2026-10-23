-- SAFE RACE 005: device identity, remote HTTPS ingestion and scoped demo operations.
BEGIN;
CREATE TABLE IF NOT EXISTS public.gps_devices(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 registration_id uuid NOT NULL REFERENCES public.registrations(id),
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 100),
 token_hash text UNIQUE NOT NULL CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 created_by uuid REFERENCES public.profiles(id),created_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,last_seen_at timestamptz,last_fix_valid boolean,firmware_version text
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_device_per_registration ON public.gps_devices(registration_id) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS public.device_actions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),device_id uuid NOT NULL REFERENCES public.gps_devices(id),actor_id uuid REFERENCES public.profiles(id),action text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),notes text);
ALTER TABLE public.gps_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gps_devices,public.device_actions FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.gps_devices,public.device_actions TO service_role;
-- Device hashes are never selectable by a browser; operational metadata comes from a checked RPC.

CREATE OR REPLACE FUNCTION public.rpc_provision_device(p_registration uuid,p_label text,p_token_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.registrations;e public.events;v_event uuid;v_id uuid;old_device public.gps_devices;
BEGIN
 SELECT event_id INTO STRICT v_event FROM public.registrations WHERE id=p_registration;
 SELECT * INTO STRICT e FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=p_registration FOR UPDATE;
 PERFORM public.sr_require_role(e.organization_id,'ORGANIZER');
 IF r.registration_status<>'APPROVED' OR r.race_status IN ('FINISHED','WITHDRAWN','SAFE') OR e.status IN ('FINISHED','CANCELLED') THEN RAISE EXCEPTION 'No se puede asignar un dispositivo a esta participación'; END IF;
 IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' OR length(trim(coalesce(p_label,''))) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Datos de dispositivo inválidos'; END IF;
 FOR old_device IN SELECT * FROM public.gps_devices WHERE registration_id=r.id AND revoked_at IS NULL FOR UPDATE LOOP
 UPDATE public.gps_devices SET revoked_at=now() WHERE id=old_device.id;
 INSERT INTO public.device_actions(device_id,actor_id,action,notes) VALUES(old_device.id,auth.uid(),'REVOKED','Reemplazo de dispositivo');
 END LOOP;
 INSERT INTO public.gps_devices(organization_id,registration_id,label,token_hash,created_by) VALUES(e.organization_id,r.id,trim(p_label),p_token_hash,auth.uid()) RETURNING id INTO v_id;
 UPDATE public.registrations SET tracking_source='ESP32' WHERE id=r.id;
 INSERT INTO public.device_actions(device_id,actor_id,action) VALUES(v_id,auth.uid(),'PROVISIONED');
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_revoke_device(p_device uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d public.gps_devices;v_event uuid;
BEGIN
 SELECT r.event_id INTO STRICT v_event FROM public.gps_devices x JOIN public.registrations r ON r.id=x.registration_id WHERE x.id=p_device;
 PERFORM 1 FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT d FROM public.gps_devices WHERE id=p_device FOR UPDATE;
 PERFORM public.sr_require_role(d.organization_id,'ORGANIZER');
 IF d.revoked_at IS NOT NULL THEN RETURN; END IF;
 UPDATE public.gps_devices SET revoked_at=now() WHERE id=d.id;
 UPDATE public.registrations SET tracking_source='BROWSER' WHERE id=d.registration_id;
 INSERT INTO public.device_actions(device_id,actor_id,action) VALUES(d.id,auth.uid(),'REVOKED');
END $$;
CREATE OR REPLACE FUNCTION public.rpc_event_devices(p_event uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events;v jsonb;
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event;
 PERFORM public.sr_require_role(e.organization_id,'RESPONDER');
 SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) INTO v FROM(
 SELECT d.id,d.registration_id,d.label,d.created_at,d.revoked_at,d.last_seen_at,d.last_fix_valid,d.firmware_version
 FROM public.gps_devices d JOIN public.registrations r ON r.id=d.registration_id WHERE r.event_id=p_event ORDER BY d.created_at DESC) s;
 RETURN v;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_ingest_device(p_token_hash text,p_sample jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d public.gps_devices;r public.registrations;e public.events;v_device uuid;v_event uuid;v_result jsonb;
BEGIN
 SELECT x.id,rr.event_id INTO v_device,v_event FROM public.gps_devices x JOIN public.registrations rr ON rr.id=x.registration_id WHERE x.token_hash=p_token_hash AND x.revoked_at IS NULL;
 IF v_device IS NULL THEN RAISE EXCEPTION 'DEVICE_UNAUTHORIZED' USING ERRCODE='42501'; END IF;
 SELECT * INTO STRICT e FROM public.events WHERE id=v_event FOR UPDATE;
 SELECT * INTO STRICT r FROM public.registrations WHERE id=(SELECT registration_id FROM public.gps_devices WHERE id=v_device) FOR UPDATE;
 SELECT * INTO STRICT d FROM public.gps_devices WHERE id=v_device FOR UPDATE;
 IF d.revoked_at IS NOT NULL OR d.token_hash<>p_token_hash OR d.organization_id<>e.organization_id OR r.tracking_source<>'ESP32' THEN RAISE EXCEPTION 'DEVICE_UNAUTHORIZED' USING ERRCODE='42501'; END IF;
 IF r.registration_status<>'APPROVED' OR r.race_status IN ('FINISHED','WITHDRAWN','SAFE') OR e.status IN ('FINISHED','CANCELLED') THEN RAISE EXCEPTION 'RACE_NOT_ACTIVE' USING ERRCODE='P0002'; END IF;
 IF jsonb_typeof(p_sample->'fix_valid')<>'boolean' THEN RAISE EXCEPTION 'INVALID_SAMPLE'; END IF;
 IF NOT (p_sample->>'fix_valid')::boolean OR r.race_status<>'RACING' OR e.status<>'ACTIVE' THEN
 IF d.last_seen_at>clock_timestamp()-interval '1 second' THEN RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE='P0003'; END IF;
 UPDATE public.gps_devices SET last_seen_at=now(),last_fix_valid=false,firmware_version=left(p_sample->>'firmware_version',50) WHERE id=d.id;
 RETURN jsonb_build_object('accepted',true,'fix_valid',false,'race_status',r.race_status,'received_at',now());
 END IF;
 -- sr_insert_position performs duplicate, rate, time, event and terminal-state validation.
 v_result:=public.sr_insert_position(r.id,p_sample,'ESP32',d.id);
 UPDATE public.gps_devices SET last_seen_at=now(),last_fix_valid=true,firmware_version=left(p_sample->>'firmware_version',50) WHERE id=d.id;
 RETURN v_result||jsonb_build_object('accepted',true,'fix_valid',true,'race_status',r.race_status);
END $$;

CREATE OR REPLACE FUNCTION public.rpc_reset_demo(p_event uuid,p_execute boolean DEFAULT false,p_confirm text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events;v jsonb;r record;
BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id=p_event FOR UPDATE;
 IF NOT e.is_demo THEN RAISE EXCEPTION 'Solo se reinician eventos demo'; END IF;
 v:=jsonb_build_object('event_id',e.id,'event_name',e.name,'positions',(SELECT count(*) FROM public.gps_positions WHERE event_id=e.id),'alerts',(SELECT count(*) FROM public.alerts WHERE event_id=e.id),'registrations',(SELECT count(*) FROM public.registrations WHERE event_id=e.id),'executed',p_execute);
 IF NOT p_execute THEN RETURN v; END IF;
 IF p_confirm IS DISTINCT FROM e.id::text THEN RAISE EXCEPTION 'Confirma el identificador exacto del evento'; END IF;
 DELETE FROM public.gps_positions WHERE event_id=e.id;
 DELETE FROM public.alerts WHERE event_id=e.id;
 DELETE FROM public.qr_scans WHERE event_id=e.id;
 DELETE FROM public.finish_events WHERE event_id=e.id;
 UPDATE public.gps_devices SET revoked_at=coalesce(revoked_at,now()) WHERE registration_id IN(SELECT id FROM public.registrations WHERE event_id=e.id);
 UPDATE public.qr_credentials SET is_active=false,revoked_at=coalesce(revoked_at,now()) WHERE registration_id IN(SELECT id FROM public.registrations WHERE event_id=e.id);
 UPDATE public.registrations SET race_status='NOT_STARTED',check_in_at=NULL,start_at=NULL,finish_at=NULL,withdrawn_at=NULL,safe_closed_at=NULL,safe_closed_by=NULL,tracking_source='BROWSER',_last_status_source='DEMO_RESET' WHERE event_id=e.id;
 INSERT INTO public.qr_credentials(registration_id) SELECT id FROM public.registrations WHERE event_id=e.id AND registration_status='APPROVED';
 INSERT INTO public.demo_runs(event_id,actor_id,action,details) VALUES(e.id,NULL,'RESET',v);
 RETURN v;
END $$;
CREATE OR REPLACE FUNCTION public.rpc_demo_position(p_registration uuid,p_sample jsonb,p_actor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.events;r public.registrations;
BEGIN
 SELECT * INTO STRICT r FROM public.registrations WHERE id=p_registration;
 SELECT * INTO STRICT e FROM public.events WHERE id=r.event_id FOR UPDATE;
 IF NOT e.is_demo OR NOT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id=e.organization_id AND user_id=p_actor AND role IN ('OWNER','ORGANIZER')) THEN RAISE EXCEPTION 'Simulación no autorizada' USING ERRCODE='42501'; END IF;
 RETURN public.sr_insert_position(r.id,p_sample,'DEMO');
END $$;
ALTER TABLE public.gps_positions DROP CONSTRAINT IF EXISTS gps_positions_device_id_fkey;
ALTER TABLE public.gps_positions ADD CONSTRAINT gps_positions_device_id_fkey FOREIGN KEY(device_id) REFERENCES public.gps_devices(id);

REVOKE ALL ON FUNCTION public.rpc_provision_device(uuid,text,text),public.rpc_revoke_device(uuid),public.rpc_event_devices(uuid),public.rpc_ingest_device(text,jsonb),public.rpc_reset_demo(uuid,boolean,text),public.rpc_demo_position(uuid,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_provision_device(uuid,text,text),public.rpc_revoke_device(uuid),public.rpc_event_devices(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_ingest_device(text,jsonb),public.rpc_reset_demo(uuid,boolean,text),public.rpc_demo_position(uuid,jsonb,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;

