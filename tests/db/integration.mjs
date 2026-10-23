import {spawnSync,spawn} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
const container=process.env.SAFE_RACE_TEST_CONTAINER || 'saferace-dev-20261022'
const rows=[]
function command(args,input){return spawnSync('docker',args,{input,encoding:'utf8',timeout:60000,windowsHide:true})}
function query(sql,db='saferace_test'){
 return command(['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',db],sql)
}
function must(sql,db){const r=query(sql,db);if(r.status!==0)throw Error(r.stderr);return r.stdout.trim()}
const inspection=command(['inspect',container]);if(inspection.status!==0)throw Error('No está disponible el contenedor temporal de pruebas')
const testContainer=JSON.parse(inspection.stdout)[0]
if(testContainer.Config?.Labels?.['codex.task']!=='saferace-20261022'&&testContainer.Config?.Labels?.['saferace.test']!=='1')throw Error('Se exige un contenedor dedicado con label saferace.test=1')
const u=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0')
const reg=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0')
function as(actor,sql,role='authenticated'){return "BEGIN;SET LOCAL ROLE "+role+";SELECT set_config('request.jwt.claim.sub','"+u(actor)+"',true);"+sql+";ROLLBACK;"}
function check(name,actor,sql,expected,{role='authenticated',reject=false}={}){
 const r=query(as(actor,sql,role));const text=(r.stdout||'')+(r.stderr||'')
 const ok=reject?r.status!==0&&text.includes(expected):r.status===0&&text.includes(expected)
 rows.push({name,passed:ok,exit:r.status,output:ok?undefined:text})
 console.log((ok?'PASS ':'FAIL ')+name)
}
function assert(sql){return "DO $$ BEGIN IF NOT ("+sql+") THEN RAISE EXCEPTION 'ASSERTION_FAILED'; END IF; END $$; SELECT 'OK'"}
must(`DO $$ BEGIN IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF; IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF; END $$;`)
const bootstrap=`CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon,authenticated,service_role;`
must(bootstrap)
for(const name of ['001_initial_schema.sql','002_fix_relations.sql','004_authoritative_operations.sql','005_devices_and_remote_ingestion.sql']){
 must(readFileSync(path.join(root,'supabase/migrations',name),'utf8'));console.log('APPLIED '+name)
}
const users=Array.from({length:9},(_,i)=>"('"+u(i+1)+"','test"+(i+1)+"@example.invalid')").join(',')
must(`INSERT INTO auth.users(id,email) VALUES ${users};
UPDATE public.profiles SET first_name='Prueba',last_name='Usuario',document_number='12345678',emergency_contact_name='Contacto',emergency_contact_phone='5555555';
INSERT INTO public.organizations(id,name,slug,created_by) VALUES ('${id(90)}','Org 1','org1','${u(1)}'),('${id(91)}','Org 2','org2','${u(7)}');
INSERT INTO public.organization_members(organization_id,user_id,role) VALUES ('${id(90)}','${u(2)}','ORGANIZER'),('${id(90)}','${u(3)}','OPERATOR'),('${id(90)}','${u(4)}','RESPONDER');
INSERT INTO public.events(id,organization_id,name,public_slug,status,max_participants,is_demo) VALUES
 ('${id(1)}','${id(90)}','Activo','activo','ACTIVE',100,true),('${id(2)}','${id(90)}','Ultimo cupo','cupo','PUBLISHED',1,false),
 ('${id(3)}','${id(90)}','Cerrado','cerrado','FINISHED',100,false),('${id(4)}','${id(91)}','Otra org','otra','ACTIVE',100,true),
 ('${id(5)}','${id(90)}','Aprobaciones','aprobaciones','PUBLISHED',100,false);
INSERT INTO public.registrations(id,event_id,participant_id,registration_status,race_status,start_at) VALUES
 ('${reg(1)}','${id(1)}','${u(5)}','APPROVED','RACING',now()-interval '10 minutes'),
 ('${reg(2)}','${id(1)}','${u(6)}','APPROVED','RACING',now()-interval '10 minutes'),
 ('${reg(3)}','${id(5)}','${u(5)}','PENDING','NOT_STARTED',NULL),
 ('${reg(4)}','${id(4)}','${u(8)}','APPROVED','RACING',now()-interval '10 minutes');
INSERT INTO public.event_routes(id,event_id,is_active) VALUES ('${id(60)}','${id(1)}',true),('${id(61)}','${id(4)}',true);
INSERT INTO public.route_points(route_id,sequence,latitude,longitude) VALUES ('${id(60)}',0,-12,-77),('${id(60)}',1,-12,-77.01),('${id(61)}',0,-12,-77),('${id(61)}',1,-12,-77.01);`)
check('normal role has no RLS bypass',5,"SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user",'f|f')
check('own registration visible',5,assert("(SELECT count(*) FROM public.registrations WHERE id='"+reg(1)+"')=1"),'OK')
check('other participant hidden',6,assert("(SELECT count(*) FROM public.registrations WHERE id='"+reg(1)+"')=0"),'OK')
for(const [table,statement] of [['registrations',"race_status='SAFE'"],['events',"route_tolerance_meters=999"],['alerts',"status='RESOLVED'"]])check('direct admin write denied '+table,3,'UPDATE public.'+table+' SET '+statement,'permission denied',{reject:true})
check('closed event registration denied',6,"SELECT public.rpc_request_registration('"+id(3)+"')",'cerradas',{reject:true})
check('operator cannot approve',3,"SELECT public.rpc_registration_action('"+reg(3)+"','APPROVE')",'No autorizado',{reject:true})
check('approval is idempotent and emits one QR',1,"SELECT public.rpc_registration_action('"+reg(3)+"','APPROVE');SELECT public.rpc_registration_action('"+reg(3)+"','APPROVE');"+assert("(SELECT count(*) FROM public.qr_credentials WHERE registration_id='"+reg(3)+"' AND is_active)=1"),'OK')
check('SAFE from RACING rejected',1,"SELECT public.rpc_registration_action('"+reg(1)+"','SAFE','Verificación física')",'llegada o retiro',{reject:true})
check('finish is atomic/idempotent',3,"SELECT public.rpc_registration_action('"+reg(1)+"','FINISH');SELECT public.rpc_registration_action('"+reg(1)+"','FINISH');"+assert("(SELECT count(*) FROM public.finish_events WHERE registration_id='"+reg(1)+"')=1"),'OK')
check('operator cannot close SAFE',3,"SELECT public.rpc_registration_action('"+reg(1)+"','SAFE','Comprobado')",'No autorizado',{reject:true})
const sos="SELECT public.rpc_send_sos('"+reg(1)+"','Lesión','"+id(70)+"',NULL,NULL)"
check('SOS works without GPS and deduplicates',5,sos+';'+sos+';'+assert("(SELECT count(*) FROM public.alerts WHERE registration_id='"+reg(1)+"')=1"),'OK')
must("SELECT set_config('request.jwt.claim.sub','"+u(5)+"',false);"+sos)
check('SAFE blocked by active incident',1,"SELECT public.rpc_registration_action('"+reg(1)+"','FINISH');SELECT public.rpc_registration_action('"+reg(1)+"','SAFE','Comprobado')",'alertas activas',{reject:true})
check('unassigned responder cannot resolve',4,"SELECT public.rpc_alert_action((SELECT id FROM public.alerts WHERE registration_id='"+reg(1)+"'),'RESOLVE','Atención completa')",'asignada a ti',{reject:true})
check('responder can assume and resolve own alert',4,"SELECT public.rpc_alert_action((SELECT id FROM public.alerts WHERE registration_id='"+reg(1)+"'),'ASSIGN',NULL,'"+u(4)+"');SELECT public.rpc_alert_action((SELECT id FROM public.alerts WHERE registration_id='"+reg(1)+"'),'RESOLVE','Atención completa');"+assert("(SELECT status FROM public.alerts WHERE registration_id='"+reg(1)+"')='RESOLVED'"),'OK')
check('resolution notes required',1,"SELECT public.rpc_alert_action((SELECT id FROM public.alerts WHERE registration_id='"+reg(1)+"'),'RESOLVE','')",'motivo',{reject:true})
check('QR invalid attempt persists an audit row',3,"SELECT public.rpc_scan_credential('"+id(1)+"','malformado','START');"+assert("(SELECT count(*) FROM public.qr_scans WHERE event_id='"+id(1)+"' AND registration_id IS NULL AND result='INVALID')=1"),'OK')
check('last OWNER preserved',1,"SELECT public.rpc_set_member('"+id(90)+"','"+u(1)+"','RESPONDER')",'conservar un OWNER',{reject:true})
check('route needs distinct points',1,"SELECT public.rpc_save_route('"+id(1)+"','[{\"latitude\":-12,\"longitude\":-77},{\"latitude\":-12,\"longitude\":-77}]')",'distintos',{reject:true})
check('route swap succeeds atomically',1,"SELECT public.rpc_save_route('"+id(1)+"','[{\"latitude\":-12,\"longitude\":-77},{\"latitude\":-12.001,\"longitude\":-77}]');"+assert("(SELECT count(*) FROM public.event_routes WHERE event_id='"+id(1)+"' AND is_active)=1"),'OK')
check('other org cannot obtain roster',7,"SELECT public.rpc_event_roster('"+id(1)+"')",'No autorizado',{reject:true})
check('operator cannot provision device',3,"SELECT public.rpc_provision_device('"+reg(2)+"','GPS 1','"+'a'.repeat(64)+"')",'No autorizado',{reject:true})
must("SELECT set_config('request.jwt.claim.sub','"+u(1)+"',false);SELECT public.rpc_provision_device('"+reg(2)+"','GPS 1','"+'a'.repeat(64)+"')")
const sample=JSON.stringify({sample_id:id(80),captured_at:new Date().toISOString(),fix_valid:true,latitude:-12,longitude:-77,accuracy_meters:null,hdop:1.3,satellites:8,fix_quality:1})
check('browser cannot compete with accessory source',6,"SELECT public.rpc_browser_position('"+reg(2)+"','"+sample+"')",'no usa el GPS',{reject:true})
check('user session cannot invoke service ingestion',5,"SELECT public.rpc_ingest_device('"+'a'.repeat(64)+"','"+sample+"')",'permission denied',{reject:true})
check('unknown device denied',1,"SELECT public.rpc_ingest_device('"+'b'.repeat(64)+"','"+sample+"')",'DEVICE_UNAUTHORIZED',{reject:true,role:'service_role'})
check('device sample deduplicates',1,"SELECT public.rpc_ingest_device('"+'a'.repeat(64)+"','"+sample+"');SELECT public.rpc_ingest_device('"+'a'.repeat(64)+"','"+sample+"');"+assert("(SELECT count(*) FROM public.gps_positions WHERE registration_id='"+reg(2)+"')=1"),'OK',{role:'service_role'})
check('device hash cannot be read by organizer',1,'SELECT token_hash FROM public.gps_devices','permission denied',{reject:true})
check('terminal state rejects late sample',1,"SELECT public.rpc_registration_action('"+reg(2)+"','FINISH');SET LOCAL ROLE service_role;SELECT public.rpc_ingest_device('"+'a'.repeat(64)+"','"+sample+"')",'RACE_NOT_ACTIVE',{reject:true})
check('fresh profile exists after confirmed signup',9,assert("(SELECT count(*) FROM public.profiles WHERE id='"+u(9)+"')=1"),'OK')
check('device revocation rejects its former token',1,"SELECT public.rpc_revoke_device((SELECT (value->>'id')::uuid FROM jsonb_array_elements(public.rpc_event_devices('"+id(1)+"')) WHERE value->>'registration_id'='"+reg(2)+"'));SET LOCAL ROLE service_role;SELECT public.rpc_ingest_device('"+'a'.repeat(64)+"','"+sample+"')",'DEVICE_UNAUTHORIZED',{reject:true})
check('responder cannot use demo service RPC',4,"SELECT public.rpc_demo_position('"+reg(1)+"','"+sample+"','"+u(4)+"')",'permission denied',{reject:true})
check('SAFE succeeds after incident resolved and physical check',1,"SELECT public.rpc_alert_action((SELECT id FROM public.alerts WHERE registration_id='"+reg(1)+"'),'RESOLVE','Atención completa');SELECT public.rpc_registration_action('"+reg(1)+"','FINISH');SELECT public.rpc_registration_action('"+reg(1)+"','SAFE','Verificación física');"+assert("(SELECT race_status FROM public.registrations WHERE id='"+reg(1)+"')='SAFE'"),'OK')
check('bootstrap organization creates one owner',9,"SELECT public.rpc_create_organization('Nueva organización');"+assert("(SELECT count(*) FROM public.organization_members WHERE user_id='"+u(9)+"' AND role='OWNER')=1"),'OK')
check('ordinary event cannot be reset',1,"SELECT public.rpc_reset_demo('"+id(3)+"',false,NULL)",'Solo se reinician',{reject:true,role:'service_role'})
check('demo reset preview writes nothing',1,"SELECT public.rpc_reset_demo('"+id(1)+"',false,NULL);"+assert("(SELECT count(*) FROM public.demo_runs)=0"),'OK',{role:'service_role'})
check('demo reset execution stays within one event',1,"SELECT public.rpc_reset_demo('"+id(1)+"',true,'"+id(1)+"');"+assert("(SELECT race_status FROM public.registrations WHERE id='"+reg(4)+"')='RACING' AND (SELECT count(*) FROM public.registrations WHERE event_id='"+id(1)+"' AND race_status<>'NOT_STARTED')=0 AND (SELECT count(*) FROM public.demo_runs WHERE event_id='"+id(1)+"')=1"),'OK',{role:'service_role'})
check('before start a device fix is communication only',1,"SELECT public.rpc_registration_action('"+reg(3)+"','APPROVE');SELECT public.rpc_provision_device('"+reg(3)+"','En espera','"+'c'.repeat(64)+"');SET LOCAL ROLE service_role;SELECT public.rpc_ingest_device('"+'c'.repeat(64)+"','"+sample+"');"+assert("(SELECT count(*) FROM public.gps_positions WHERE registration_id='"+reg(3)+"')=0"),'OK')
check('QR checkin and start retries keep one transition',1,"SELECT public.rpc_registration_action('"+reg(3)+"','APPROVE');SELECT public.rpc_save_route('"+id(5)+"','[{\"latitude\":-12,\"longitude\":-77},{\"latitude\":-12,\"longitude\":-77.01}]');SELECT public.rpc_event_settings('"+id(5)+"','{\"status\":\"ACTIVE\"}');SELECT public.rpc_scan_credential('"+id(5)+"',(SELECT qr_token::text FROM public.qr_credentials WHERE registration_id='"+reg(3)+"'),'CHECK_IN');SELECT public.rpc_scan_credential('"+id(5)+"',(SELECT qr_token::text FROM public.qr_credentials WHERE registration_id='"+reg(3)+"'),'CHECK_IN');SELECT public.rpc_scan_credential('"+id(5)+"',(SELECT qr_token::text FROM public.qr_credentials WHERE registration_id='"+reg(3)+"'),'START');SELECT public.rpc_scan_credential('"+id(5)+"',(SELECT qr_token::text FROM public.qr_credentials WHERE registration_id='"+reg(3)+"'),'START');"+assert("(SELECT race_status FROM public.registrations WHERE id='"+reg(3)+"')='RACING' AND (SELECT count(*) FROM public.qr_scans WHERE registration_id='"+reg(3)+"' AND result='SUCCESS')=2"),'OK')
check('SOS retry after resolving active request stays idempotent',5,sos+";SELECT public.rpc_send_sos('"+reg(1)+"','Lesión','"+id(71)+"');SET LOCAL ROLE postgres;UPDATE public.alerts SET status='RESOLVED',resolved_at=now() WHERE registration_id='"+reg(1)+"';SET LOCAL ROLE authenticated;SELECT public.rpc_send_sos('"+reg(1)+"','Lesión','"+id(71)+"');"+assert("(SELECT count(*) FROM public.alerts WHERE registration_id='"+reg(1)+"')=1"),'OK')
// Two sessions contend for the final slot. Each must commit its own transaction.
function concurrent(actor){return new Promise(resolve=>{
 const child=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','saferace_test'],{windowsHide:true})
 let out='';child.stderr.on('data',x=>out+=x);child.stdout.on('data',x=>out+=x)
 child.on('close',code=>resolve({code,out}));child.stdin.end("BEGIN;SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','"+u(actor)+"',true);SELECT public.rpc_request_registration('"+id(2)+"');SELECT pg_sleep(0.3);COMMIT;")
})}
const concurrentResults=await Promise.all([concurrent(5),concurrent(6)])
const capacity=must("SELECT count(*) FROM public.registrations WHERE event_id='"+id(2)+"'")
const raceOK=concurrentResults.filter(r=>r.code===0).length===1&&capacity==='1'
rows.push({name:'concurrent last slot never oversubscribes',passed:raceOK});console.log((raceOK?'PASS ':'FAIL ')+'concurrent last slot')
// Compatibility upgrade: 003 may already be applied in another environment.
must('CREATE DATABASE saferace_upgrade','postgres');must(bootstrap,'saferace_upgrade')
for(const name of ['001_initial_schema.sql','002_fix_relations.sql','003_safe_race_corrections.sql','004_authoritative_operations.sql','005_devices_and_remote_ingestion.sql'])must(readFileSync(path.join(root,'supabase/migrations',name),'utf8'),'saferace_upgrade')
rows.push({name:'upgrade after legacy 003',passed:true});console.log('PASS upgrade after legacy 003')
writeFileSync(path.join(root,'tests/db/results.json'),JSON.stringify({checkedAt:new Date().toISOString(),container,tests:rows},null,2))
console.log(rows.filter(r=>r.passed).length+'/'+rows.length+' SQL checks passed')
if(rows.some(r=>!r.passed))process.exitCode=1

