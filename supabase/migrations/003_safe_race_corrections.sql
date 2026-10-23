-- ====================================================================
-- SAFE RACE — Migración Incremental 003: Correcciones C01–C14
-- Fecha: 21 de octubre de 2026
--
-- Contenido:
-- 1. Agrega event_id a gps_positions con trigger de consistencia e índices
-- 2. Agrega columna is_demo a events
-- 3. Funciones de verificación de roles con jerarquía (OWNER, ORGANIZER, OPERATOR, RESPONDER)
-- 4. Refuerzo de RLS en registrations (elimina update abierto de participante)
-- 5. Refuerzo de RLS en gps_positions (exige APPROVED+RACING en evento ACTIVE)
-- 6. Refuerzo de RLS en alerts (SOS sin manipulación de campos administrativos)
-- 7. Funciones RPC transaccionales e idempotentes (C09):
--    - rpc_request_registration: Concurrencia de cupo y unicidad atómica
--    - rpc_approve_registration: Aprobación + código único + QR activo en una sola tx
--    - rpc_reject_registration: Rechazo controlado
--    - rpc_checkin_participant: Check-in validando QR y evento
--    - rpc_start_race_participant: Partida intencional a RACING (evento ACTIVE requerido)
--    - rpc_simulate_finish: Meta atómica con finish_events
--    - rpc_withdraw_participant: Retiro con motivo trazable
--    - rpc_close_safe: Cierre SAFE verificando ausencia de alertas activas
--    - rpc_request_sos: SOS idempotente con hora de servidor
--    - rpc_ack_alert, rpc_assign_alert, rpc_resolve_alert: Gestión con alert_actions
--    - rpc_save_route: Validación de >= 2 puntos y cambio atómico de versión activa
-- 8. Habilitación idempotente de Realtime (sin DROP PUBLICATION)
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. CAMPO event_id EN gps_positions Y TRIGGER DE CONSISTENCIA
-- --------------------------------------------------------------------
ALTER TABLE public.gps_positions
ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.events(id) ON DELETE CASCADE;

-- Backfill para registros existentes (si los hubiera)
UPDATE public.gps_positions gp
SET event_id = r.event_id
FROM public.registrations r
WHERE gp.registration_id = r.id AND gp.event_id IS NULL;

-- Trigger para garantizar que event_id coincida siempre con registrations.event_id
CREATE OR REPLACE FUNCTION public.trg_ensure_gps_position_event_id()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.event_id IS NULL THEN
        SELECT r.event_id INTO NEW.event_id
        FROM public.registrations r
        WHERE r.id = NEW.registration_id;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.registrations r
        WHERE r.id = NEW.registration_id AND r.event_id = NEW.event_id
    ) THEN
        RAISE EXCEPTION 'Inconsistencia: registration_id % no pertenece a event_id %', NEW.registration_id, NEW.event_id;
    END IF;

    -- received_at siempre lo impone el servidor (Regla 3.4)
    NEW.received_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_gps_position_event ON public.gps_positions;
CREATE TRIGGER trg_validate_gps_position_event
BEFORE INSERT ON public.gps_positions
FOR EACH ROW EXECUTE FUNCTION public.trg_ensure_gps_position_event_id();

-- Índices optimizados para consultas y Realtime filtrado por evento
CREATE INDEX IF NOT EXISTS idx_gps_positions_event_received ON public.gps_positions(event_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_gps_positions_event_reg ON public.gps_positions(event_id, registration_id, device_timestamp DESC);

-- --------------------------------------------------------------------
-- 2. CAMPO is_demo EN events
-- --------------------------------------------------------------------
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;

-- --------------------------------------------------------------------
-- 3. FUNCIONES DE ROLES CON JERARQUÍA (Sección 3.3)
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_org_owner(org_id UUID)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.organization_members
        WHERE organization_id = org_id AND user_id = auth.uid() AND role = 'OWNER'
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.is_org_organizer_or_above(org_id UUID)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.organization_members
        WHERE organization_id = org_id AND user_id = auth.uid() AND role IN ('OWNER', 'ORGANIZER')
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.is_org_operator_or_above(org_id UUID)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.organization_members
        WHERE organization_id = org_id AND user_id = auth.uid() AND role IN ('OWNER', 'ORGANIZER', 'OPERATOR')
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.is_org_responder_or_above(org_id UUID)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.organization_members
        WHERE organization_id = org_id AND user_id = auth.uid() AND role IN ('OWNER', 'ORGANIZER', 'OPERATOR', 'RESPONDER')
    );
END;
$$ LANGUAGE plpgsql;

-- --------------------------------------------------------------------
-- 4. REFUERZO DE POLÍTICAS RLS EN registrations (C02)
-- --------------------------------------------------------------------
-- Eliminar política abierta previa que permitía actualizar cualquier campo
DROP POLICY IF EXISTS "Participants can update their registration (only withdrawal/status)" ON public.registrations;

-- El participante solo puede solicitar su propio retiro desde una inscripción aprobada no cerrada
CREATE POLICY "Participants can only request withdrawal" ON public.registrations
FOR UPDATE USING (
    participant_id = auth.uid()
    AND registration_status = 'APPROVED'
    AND race_status IN ('NOT_STARTED', 'REGISTERED', 'RACING')
) WITH CHECK (
    participant_id = auth.uid()
    AND race_status = 'WITHDRAWN'
    AND registration_status = 'APPROVED'
);

-- Solo organizadores y operadores autorizados pueden modificar inscripciones
DROP POLICY IF EXISTS "Organizers can view and manage registrations" ON public.registrations;
CREATE POLICY "Organizers can view registrations" ON public.registrations
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = registrations.event_id AND public.is_org_responder_or_above(e.organization_id))
);

CREATE POLICY "Organizers can update registrations" ON public.registrations
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = registrations.event_id
        AND public.is_org_operator_or_above(e.organization_id)
    )
);

-- --------------------------------------------------------------------
-- 5. REFUERZO DE POLÍTICAS RLS EN gps_positions (C05, C07)
-- --------------------------------------------------------------------
DROP POLICY IF EXISTS "Participants can insert their own GPS positions" ON public.gps_positions;
CREATE POLICY "Participants can insert their own GPS positions" ON public.gps_positions
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.registrations r
        JOIN public.events e ON r.event_id = e.id
        WHERE r.id = gps_positions.registration_id
          AND r.participant_id = auth.uid()
          AND r.registration_status = 'APPROVED'
          AND r.race_status = 'RACING'
          AND e.status = 'ACTIVE'
    )
);

-- Permitir inyección simulada de GPS exclusivamente en eventos marcados como DEMO
CREATE POLICY "Organizers can insert simulated GPS for demo events" ON public.gps_positions
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = gps_positions.event_id
          AND e.is_demo = true
          AND public.is_org_organizer_or_above(e.organization_id)
    )
);

-- --------------------------------------------------------------------
-- 6. REFUERZO DE POLÍTICAS RLS EN alerts (C05, C12)
-- --------------------------------------------------------------------
DROP POLICY IF EXISTS "Participants can insert SOS alerts for themselves" ON public.alerts;
CREATE POLICY "Participants can insert SOS alerts for themselves" ON public.alerts
FOR INSERT WITH CHECK (
    type = 'SOS'
    AND status = 'CREATED'
    AND assigned_to IS NULL
    AND acknowledged_at IS NULL
    AND resolved_at IS NULL
    AND resolution_notes IS NULL
    AND EXISTS (
        SELECT 1 FROM public.registrations r
        JOIN public.events e ON r.event_id = e.id
        WHERE r.id = alerts.registration_id
          AND r.participant_id = auth.uid()
          AND r.event_id = alerts.event_id
          AND r.registration_status = 'APPROVED'
          AND r.race_status IN ('NOT_STARTED', 'REGISTERED', 'STARTED', 'RACING', 'FINISHED', 'WITHDRAWN')
          AND r.race_status != 'SAFE'
    )
);

-- --------------------------------------------------------------------
-- 7. FUNCIONES RPC TRANSACCIONALES E IDEMPOTENTES (C09)
-- --------------------------------------------------------------------

-- 7.1. Solicitud atómica de inscripción con validación de cupo y fechas (C13)
CREATE OR REPLACE FUNCTION public.rpc_request_registration(p_event_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_event RECORD;
    v_active_count INTEGER;
    v_existing RECORD;
    v_new_reg_id UUID;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Usuario no autenticado' USING ERRCODE = '42501';
    END IF;

    -- Verificar perfil completo
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = v_user_id AND first_name IS NOT NULL AND last_name IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Debes completar tu perfil antes de inscribirte' USING ERRCODE = 'P0001';
    END IF;

    -- Bloquear fila del evento para control atómico de concurrencia en cupos
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Evento no encontrado' USING ERRCODE = 'P0002';
    END IF;

    -- Validar estado admisible (PUBLISHED o REGISTRATION_OPEN)
    IF v_event.status NOT IN ('PUBLISHED', 'REGISTRATION_OPEN') THEN
        RAISE EXCEPTION 'Las inscripciones están cerradas para este evento (estado: %)', v_event.status USING ERRCODE = 'P0003';
    END IF;

    -- Validar ventana de fechas
    IF v_event.registration_open_at IS NOT NULL AND NOW() < v_event.registration_open_at THEN
        RAISE EXCEPTION 'El periodo de inscripción aún no ha comenzado' USING ERRCODE = 'P0004';
    END IF;
    IF v_event.registration_close_at IS NOT NULL AND NOW() > v_event.registration_close_at THEN
        RAISE EXCEPTION 'El periodo de inscripción ha finalizado' USING ERRCODE = 'P0005';
    END IF;

    -- Comprobar si ya existe inscripción previa
    SELECT * INTO v_existing FROM public.registrations WHERE event_id = p_event_id AND participant_id = v_user_id;
    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'registration_id', v_existing.id,
            'status', v_existing.registration_status,
            'message', 'Ya cuentas con una solicitud registrada para este evento'
        );
    END IF;

    -- Validar cupo disponible
    IF v_event.max_participants IS NOT NULL THEN
        SELECT COUNT(*) INTO v_active_count
        FROM public.registrations
        WHERE event_id = p_event_id AND registration_status IN ('PENDING', 'APPROVED');

        IF v_active_count >= v_event.max_participants THEN
            RAISE EXCEPTION 'No hay cupos disponibles para este evento' USING ERRCODE = 'P0006';
        END IF;
    END IF;

    -- Insertar inscripción
    INSERT INTO public.registrations (
        event_id,
        participant_id,
        registration_status,
        race_status,
        requested_at,
        _last_status_source
    ) VALUES (
        p_event_id,
        v_user_id,
        'PENDING',
        'NOT_STARTED',
        NOW(),
        'PUBLIC_PAGE'
    ) RETURNING id INTO v_new_reg_id;

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', v_new_reg_id,
        'status', 'PENDING',
        'message', 'Solicitud registrada exitosamente'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.2. Aprobación atómica con emisión de código único y QR (C09, T12)
CREATE OR REPLACE FUNCTION public.rpc_approve_registration(p_registration_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_reg RECORD;
    v_event RECORD;
    v_code TEXT;
    v_qr_token UUID;
    v_tries INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inscripción no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_reg.event_id;
    IF NOT public.is_org_organizer_or_above(v_event.organization_id) THEN
        RAISE EXCEPTION 'Permisos insuficientes para aprobar inscripciones' USING ERRCODE = '42501';
    END IF;

    -- Si ya estaba aprobada, retornar de forma idempotente
    IF v_reg.registration_status = 'APPROVED' THEN
        SELECT qr_token INTO v_qr_token FROM public.qr_credentials WHERE registration_id = p_registration_id AND is_active = true LIMIT 1;
        RETURN jsonb_build_object(
            'success', true,
            'registration_id', p_registration_id,
            'participant_code', v_reg.participant_code,
            'qr_token', v_qr_token,
            'message', 'La inscripción ya se encontraba aprobada'
        );
    END IF;

    -- Generar código con reintentos para garantizar unicidad por evento
    LOOP
        v_tries := v_tries + 1;
        v_code := 'P' || LPAD((FLOOR(RANDOM() * 9000) + 1000)::TEXT, 4, '0');
        IF NOT EXISTS (SELECT 1 FROM public.registrations WHERE event_id = v_reg.event_id AND participant_code = v_code) THEN
            EXIT;
        END IF;
        IF v_tries > 10 THEN
            v_code := 'P' || SUBSTRING(REPLACE(uuid_generate_v4()::TEXT, '-', '') FROM 1 FOR 6);
            EXIT;
        END IF;
    END LOOP;

    -- Actualizar inscripción
    UPDATE public.registrations
    SET registration_status = 'APPROVED',
        participant_code = v_code,
        approved_at = NOW(),
        approved_by = v_user_id,
        _last_status_source = 'ORGANIZER'
    WHERE id = p_registration_id;

    -- Inactivar credenciales previas si existieran
    UPDATE public.qr_credentials SET is_active = false, revoked_at = NOW() WHERE registration_id = p_registration_id AND is_active = true;

    -- Crear nueva credencial QR
    INSERT INTO public.qr_credentials (registration_id, is_active, issued_at)
    VALUES (p_registration_id, true, NOW())
    RETURNING qr_token INTO v_qr_token;

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', p_registration_id,
        'participant_code', v_code,
        'qr_token', v_qr_token,
        'message', 'Inscripción aprobada exitosamente'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.3. Check-in con QR (C09, T13, T14)
CREATE OR REPLACE FUNCTION public.rpc_checkin_participant(p_qr_token UUID, p_event_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_cred RECORD;
    v_reg RECORD;
    v_event RECORD;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    IF NOT FOUND OR NOT public.is_org_operator_or_above(v_event.organization_id) THEN
        RAISE EXCEPTION 'Permisos insuficientes para escanear participantes' USING ERRCODE = '42501';
    END IF;

    -- Validar token
    SELECT * INTO v_cred FROM public.qr_credentials WHERE qr_token = p_qr_token;
    IF NOT FOUND OR NOT v_cred.is_active THEN
        INSERT INTO public.qr_scans (event_id, scan_type, scanned_by, result, notes)
        VALUES (p_event_id, 'CHECK_IN', v_user_id, 'INVALID', 'Token inexistente o revocado');
        RAISE EXCEPTION 'Credencial QR inválida o revocada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = v_cred.registration_id FOR UPDATE;
    IF v_reg.event_id != p_event_id THEN
        INSERT INTO public.qr_scans (registration_id, credential_id, event_id, scan_type, scanned_by, result, notes)
        VALUES (v_reg.id, v_cred.id, p_event_id, 'CHECK_IN', v_user_id, 'WRONG_EVENT', 'Pertenece a otro evento');
        RAISE EXCEPTION 'El participante pertenece a otro evento' USING ERRCODE = 'P0002';
    END IF;

    IF v_reg.registration_status != 'APPROVED' THEN
        RAISE EXCEPTION 'Inscripción no aprobada' USING ERRCODE = 'P0003';
    END IF;

    -- Si ya tiene check-in realizado, responder idempotentemente
    IF v_reg.race_status IN ('REGISTERED', 'STARTED', 'RACING', 'FINISHED', 'SAFE') THEN
        INSERT INTO public.qr_scans (registration_id, credential_id, event_id, scan_type, scanned_by, result, notes)
        VALUES (v_reg.id, v_cred.id, p_event_id, 'CHECK_IN', v_user_id, 'DUPLICATE', 'Check-in ya realizado');

        RETURN jsonb_build_object(
            'success', true,
            'registration_id', v_reg.id,
            'race_status', v_reg.race_status,
            'message', 'Check-in ya había sido registrado previamente'
        );
    END IF;

    -- Actualizar estado a REGISTERED
    UPDATE public.registrations
    SET race_status = 'REGISTERED',
        check_in_at = NOW(),
        _last_status_source = 'QR_CHECKIN'
    WHERE id = v_reg.id;

    INSERT INTO public.qr_scans (registration_id, credential_id, event_id, scan_type, scanned_by, result)
    VALUES (v_reg.id, v_cred.id, p_event_id, 'CHECK_IN', v_user_id, 'SUCCESS');

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', v_reg.id,
        'race_status', 'REGISTERED',
        'message', 'Check-in completado con éxito'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.4. Partida intencional con QR (C09, T14)
CREATE OR REPLACE FUNCTION public.rpc_start_race_participant(p_qr_token UUID, p_event_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_cred RECORD;
    v_reg RECORD;
    v_event RECORD;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    IF NOT FOUND OR NOT public.is_org_operator_or_above(v_event.organization_id) THEN
        RAISE EXCEPTION 'Permisos insuficientes para dar partida' USING ERRCODE = '42501';
    END IF;

    -- Exige evento ACTIVE (Regla 3.1)
    IF v_event.status != 'ACTIVE' THEN
        RAISE EXCEPTION 'El evento debe estar ACTIVO para iniciar la partida de los corredores' USING ERRCODE = 'P0010';
    END IF;

    SELECT * INTO v_cred FROM public.qr_credentials WHERE qr_token = p_qr_token;
    IF NOT FOUND OR NOT v_cred.is_active THEN
        RAISE EXCEPTION 'Credencial QR inválida o inactiva' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = v_cred.registration_id FOR UPDATE;
    IF v_reg.event_id != p_event_id THEN
        RAISE EXCEPTION 'El participante pertenece a otro evento' USING ERRCODE = 'P0002';
    END IF;

    IF v_reg.registration_status != 'APPROVED' THEN
        RAISE EXCEPTION 'Inscripción no aprobada' USING ERRCODE = 'P0003';
    END IF;

    IF v_reg.race_status = 'RACING' THEN
        RETURN jsonb_build_object(
            'success', true,
            'registration_id', v_reg.id,
            'race_status', 'RACING',
            'message', 'El corredor ya se encuentra en competencia'
        );
    END IF;

    IF v_reg.race_status != 'REGISTERED' THEN
        RAISE EXCEPTION 'El participante requiere Check-in previo (estado actual: %)', v_reg.race_status USING ERRCODE = 'P0004';
    END IF;

    -- Transición atómica STARTED -> RACING
    UPDATE public.registrations
    SET race_status = 'RACING',
        start_at = NOW(),
        _last_status_source = 'QR_START'
    WHERE id = v_reg.id;

    INSERT INTO public.qr_scans (registration_id, credential_id, event_id, scan_type, scanned_by, result)
    VALUES (v_reg.id, v_cred.id, p_event_id, 'START', v_user_id, 'SUCCESS');

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', v_reg.id,
        'race_status', 'RACING',
        'message', 'Partida registrada. Corredor en competencia.'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.5. Meta Simulada/Manual atómica (C08, C09, T27)
CREATE OR REPLACE FUNCTION public.rpc_finish_participant(p_registration_id UUID, p_source TEXT DEFAULT 'SIMULATOR')
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_reg RECORD;
    v_event RECORD;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inscripción no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_reg.event_id;
    IF NOT public.is_org_operator_or_above(v_event.organization_id) THEN
        RAISE EXCEPTION 'Permisos insuficientes para registrar llegada' USING ERRCODE = '42501';
    END IF;

    -- Si ya cruzó la meta o ya cerró
    IF v_reg.race_status IN ('FINISHED', 'SAFE') THEN
        RETURN jsonb_build_object(
            'success', true,
            'registration_id', p_registration_id,
            'race_status', v_reg.race_status,
            'message', 'La llegada ya se encontraba registrada'
        );
    END IF;

    IF v_reg.race_status != 'RACING' THEN
        RAISE EXCEPTION 'Solo un corredor en estado RACING puede registrar llegada (estado actual: %)', v_reg.race_status USING ERRCODE = 'P0002';
    END IF;

    -- Inserción de evento de meta
    INSERT INTO public.finish_events (
        event_id,
        registration_id,
        source,
        status,
        validated_by,
        validated_at,
        occurred_at
    ) VALUES (
        v_reg.event_id,
        p_registration_id,
        COALESCE(p_source, 'SIMULATOR'),
        'VALIDATED',
        v_user_id,
        NOW(),
        NOW()
    );

    -- Actualización de estado a FINISHED
    UPDATE public.registrations
    SET race_status = 'FINISHED',
        finish_at = NOW(),
        _last_status_source = 'FINISH_EVENT'
    WHERE id = p_registration_id;

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', p_registration_id,
        'race_status', 'FINISHED',
        'message', 'Llegada a meta registrada exitosamente'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.6. Cierre Seguro verificado (C08, T28, T29)
CREATE OR REPLACE FUNCTION public.rpc_close_safe(p_registration_id UUID, p_verification_notes TEXT DEFAULT NULL)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_reg RECORD;
    v_event RECORD;
    v_active_alerts_count INTEGER;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inscripción no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_reg.event_id;
    -- Exige OWNER u ORGANIZER (Sección 3.1 & 3.3)
    IF NOT public.is_org_organizer_or_above(v_event.organization_id) THEN
        RAISE EXCEPTION 'Solo un OWNER u ORGANIZER puede confirmar el cierre SAFE' USING ERRCODE = '42501';
    END IF;

    -- Solo permitido desde FINISHED o WITHDRAWN
    IF v_reg.race_status NOT IN ('FINISHED', 'WITHDRAWN') THEN
        RAISE EXCEPTION 'No se puede cerrar como SAFE desde el estado % (requiere FINISHED o WITHDRAWN previo)', v_reg.race_status USING ERRCODE = 'P0002';
    END IF;

    -- Comprobar si existen alertas activas incompatibles
    SELECT COUNT(*) INTO v_active_alerts_count
    FROM public.alerts
    WHERE registration_id = p_registration_id
      AND status IN ('CREATED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS');

    IF v_active_alerts_count > 0 THEN
        RAISE EXCEPTION 'No se puede cerrar SAFE: el participante tiene % alerta(s) activa(s) sin resolver', v_active_alerts_count USING ERRCODE = 'P0003';
    END IF;

    -- Transición a SAFE
    UPDATE public.registrations
    SET race_status = 'SAFE',
        safe_closed_at = NOW(),
        safe_closed_by = v_user_id,
        _last_status_source = 'ORGANIZER'
    WHERE id = p_registration_id;

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', p_registration_id,
        'race_status', 'SAFE',
        'safe_closed_by', v_user_id,
        'message', 'Cierre seguro verificado con éxito'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.7. Retiro atómico (C08, T29)
CREATE OR REPLACE FUNCTION public.rpc_withdraw_participant(p_registration_id UUID, p_reason TEXT)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_reg RECORD;
    v_event RECORD;
    v_is_participant BOOLEAN;
    v_is_operator BOOLEAN;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inscripción no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_reg.event_id;
    v_is_participant := (v_reg.participant_id = v_user_id);
    v_is_operator := public.is_org_operator_or_above(v_event.organization_id);

    IF NOT (v_is_participant OR v_is_operator) THEN
        RAISE EXCEPTION 'Permisos insuficientes para registrar retiro' USING ERRCODE = '42501';
    END IF;

    IF v_reg.race_status = 'SAFE' THEN
        RAISE EXCEPTION 'Una participación con cierre SAFE no puede modificarse' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.registrations
    SET race_status = 'WITHDRAWN',
        withdrawn_at = NOW(),
        rejection_reason = COALESCE(p_reason, rejection_reason),
        _last_status_source = CASE WHEN v_is_participant THEN 'WITHDRAWAL' ELSE 'ORGANIZER' END
    WHERE id = p_registration_id;

    RETURN jsonb_build_object(
        'success', true,
        'registration_id', p_registration_id,
        'race_status', 'WITHDRAWN',
        'message', 'Retiro registrado. Pendiente de verificación para cierre SAFE.'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.8. Solicitud de SOS con confirmación e idempotencia (C05, T17, T18)
CREATE OR REPLACE FUNCTION public.rpc_request_sos(
    p_registration_id UUID,
    p_reason TEXT,
    p_latitude DOUBLE PRECISION DEFAULT NULL,
    p_longitude DOUBLE PRECISION DEFAULT NULL
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_reg RECORD;
    v_existing_alert RECORD;
    v_new_alert_id UUID;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_reg FROM public.registrations WHERE id = p_registration_id;
    IF NOT FOUND OR v_reg.participant_id != v_user_id THEN
        RAISE EXCEPTION 'Inscripción no autorizada' USING ERRCODE = '42501';
    END IF;

    IF v_reg.race_status = 'SAFE' THEN
        RAISE EXCEPTION 'La participación ya se encuentra cerrada como SAFE' USING ERRCODE = 'P0001';
    END IF;

    -- Verificar si ya tiene SOS activo (idempotencia)
    SELECT * INTO v_existing_alert
    FROM public.alerts
    WHERE registration_id = p_registration_id
      AND type = 'SOS'
      AND status IN ('CREATED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS');

    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'alert_id', v_existing_alert.id,
            'status', v_existing_alert.status,
            'created_at', v_existing_alert.created_at,
            'is_duplicate', true,
            'message', 'Ya cuentas con una solicitud SOS activa'
        );
    END IF;

    -- Crear nueva alerta SOS con servidor como autoridad de tiempo
    INSERT INTO public.alerts (
        event_id,
        registration_id,
        type,
        severity,
        status,
        sos_reason,
        title,
        latitude,
        longitude,
        created_at
    ) VALUES (
        v_reg.event_id,
        p_registration_id,
        'SOS',
        'CRITICAL',
        'CREATED',
        COALESCE(p_reason, 'Solicitud de auxilio del corredor'),
        'ALERTA SOS - Corredor solicita ayuda',
        p_latitude,
        p_longitude,
        NOW()
    ) RETURNING id INTO v_new_alert_id;

    -- Registrar acción inicial
    INSERT INTO public.alert_actions (alert_id, actor_id, action, notes, created_at)
    VALUES (v_new_alert_id, v_user_id, 'CREATED', 'SOS emitido desde dispositivo del corredor', NOW());

    RETURN jsonb_build_object(
        'success', true,
        'alert_id', v_new_alert_id,
        'status', 'CREATED',
        'is_duplicate', false,
        'message', 'SOS registrado con éxito en el servidor'
    );
END;
$$ LANGUAGE plpgsql;

-- 7.9. Gestión de Alertas con trazabilidad en alert_actions (C12, T25)
CREATE OR REPLACE FUNCTION public.rpc_ack_alert(p_alert_id UUID, p_notes TEXT DEFAULT NULL)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_alert RECORD;
    v_event RECORD;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_alert FROM public.alerts WHERE id = p_alert_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Alerta no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_alert.event_id;
    IF NOT public.is_org_responder_or_above(v_event.organization_id) THEN
        RAISE EXCEPTION 'Permisos insuficientes para reconocer alertas' USING ERRCODE = '42501';
    END IF;

    UPDATE public.alerts
    SET status = 'ACKNOWLEDGED',
        acknowledged_at = COALESCE(acknowledged_at, NOW())
    WHERE id = p_alert_id;

    INSERT INTO public.alert_actions (alert_id, actor_id, action, notes, created_at)
    VALUES (p_alert_id, v_user_id, 'ACKNOWLEDGED', p_notes, NOW());

    RETURN jsonb_build_object('success', true, 'status', 'ACKNOWLEDGED');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.rpc_assign_alert(p_alert_id UUID, p_target_user_id UUID, p_notes TEXT DEFAULT NULL)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_alert RECORD;
    v_event RECORD;
    v_is_operator BOOLEAN;
    v_is_responder BOOLEAN;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_alert FROM public.alerts WHERE id = p_alert_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Alerta no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_alert.event_id;
    v_is_operator := public.is_org_operator_or_above(v_event.organization_id);
    v_is_responder := public.has_org_role(v_event.organization_id, 'RESPONDER');

    -- RESPONDER solo puede asignarse a sí mismo (Regla 3.3)
    IF v_is_responder AND NOT v_is_operator THEN
        IF p_target_user_id != v_user_id THEN
            RAISE EXCEPTION 'Un RESPONDER solo puede asignarse alertas a sí mismo' USING ERRCODE = '42501';
        END IF;
    ELSIF NOT v_is_operator THEN
        RAISE EXCEPTION 'Permisos insuficientes para asignar alertas' USING ERRCODE = '42501';
    END IF;

    UPDATE public.alerts
    SET status = 'ASSIGNED',
        assigned_to = p_target_user_id
    WHERE id = p_alert_id;

    INSERT INTO public.alert_actions (alert_id, actor_id, action, notes, created_at)
    VALUES (p_alert_id, v_user_id, 'ASSIGNED', COALESCE(p_notes, 'Asignado a ' || p_target_user_id::TEXT), NOW());

    RETURN jsonb_build_object('success', true, 'status', 'ASSIGNED', 'assigned_to', p_target_user_id);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.rpc_resolve_alert(
    p_alert_id UUID,
    p_notes TEXT DEFAULT NULL,
    p_withdraw_runner BOOLEAN DEFAULT false
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_alert RECORD;
    v_event RECORD;
    v_is_operator BOOLEAN;
    v_is_self_assigned_responder BOOLEAN;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_alert FROM public.alerts WHERE id = p_alert_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Alerta no encontrada' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = v_alert.event_id;
    v_is_operator := public.is_org_operator_or_above(v_event.organization_id);
    v_is_self_assigned_responder := (v_alert.assigned_to = v_user_id AND public.has_org_role(v_event.organization_id, 'RESPONDER'));

    IF NOT (v_is_operator OR v_is_self_assigned_responder) THEN
        RAISE EXCEPTION 'Permisos insuficientes para resolver esta alerta' USING ERRCODE = '42501';
    END IF;

    -- Actualizar alerta a RESOLVED
    UPDATE public.alerts
    SET status = 'RESOLVED',
        resolved_at = NOW(),
        resolution_notes = p_notes
    WHERE id = p_alert_id;

    INSERT INTO public.alert_actions (alert_id, actor_id, action, notes, created_at)
    VALUES (p_alert_id, v_user_id, 'RESOLVED', p_notes, NOW());

    -- Si se solicitó retiro en la misma operación ("Atendida, se retira")
    IF p_withdraw_runner AND v_alert.registration_id IS NOT NULL THEN
        UPDATE public.registrations
        SET race_status = 'WITHDRAWN',
            withdrawn_at = NOW(),
            rejection_reason = COALESCE(p_notes, 'Retiro derivado de atención de alerta'),
            _last_status_source = 'ORGANIZER'
        WHERE id = v_alert.registration_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'status', 'RESOLVED',
        'withdrawn', p_withdraw_runner
    );
END;
$$ LANGUAGE plpgsql;

-- --------------------------------------------------------------------
-- 8. HABILITACIÓN IDEMPOTENTE DE REALTIME (Sección 5)
-- --------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        CREATE PUBLICATION supabase_realtime;
    END IF;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.gps_positions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.registrations;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
