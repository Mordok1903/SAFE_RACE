import {loadEnvConfig} from '@next/env'
import {createAdminClient} from '../src/lib/supabase/admin'
import {randomUUID} from 'node:crypto'
loadEnvConfig(process.cwd())
async function main(){
 if(process.env.ENABLE_DEMO!=='true')throw new Error('Habilita ENABLE_DEMO=true para crear datos de demostración.')
 const password=process.env.DEMO_SEED_PASSWORD
 if(!password||password.length<12)throw new Error('Define DEMO_SEED_PASSWORD (12 caracteres como mínimo). No hay contraseña predeterminada.')
 const db=createAdminClient()
 const roles=['OWNER','ORGANIZER','OPERATOR','RESPONDER','RUNNER','RUNNER'],emails=['owner','organizer','operator','responder','corredor1','corredor2'].map(s=>s+'@saferace.test')
 const existing=new Map<string,string>()
 for(let page=1;;page++){const result=await db.auth.admin.listUsers({page,perPage:1000});if(result.error)throw result.error;for(const u of result.data.users)if(u.email)existing.set(u.email.toLowerCase(),u.id);if(result.data.users.length<1000)break}
 const ids:string[]=[]
 for(let i=0;i<emails.length;i++){
  let id=existing.get(emails[i])
  if(!id){const result=await db.auth.admin.createUser({email:emails[i],password,email_confirm:true,user_metadata:{first_name:emails[i].split('@')[0],last_name:'Demo',document_number:'DEMO000'+i,emergency_contact_name:'Contacto Demo',emergency_contact_phone:'555000000'}});if(result.error||!result.data.user)throw new Error(result.error?.message||'No se pudo crear usuario');id=result.data.user.id}
  // Never overwrite passwords or personal data of an existing account.
  ids.push(id)
 }
 const found=await db.from('organizations').select('id').eq('slug','saferace-demo-codex').maybeSingle();if(found.error)throw found.error
 let org=found.data?.id
 if(!org){const result=await db.from('organizations').insert({name:'Safe Race Demo',slug:'saferace-demo-codex',created_by:ids[0]}).select('id').single();if(result.error)throw result.error;org=result.data.id}
 for(let i=0;i<4;i++){const result=await db.from('organization_members').upsert({organization_id:org,user_id:ids[i],role:roles[i]},{onConflict:'organization_id,user_id'});if(result.error)throw result.error}
 const foundEvent=await db.from('events').select('id').eq('public_slug','safe-race-demo-codex').maybeSingle();if(foundEvent.error)throw foundEvent.error
 if(foundEvent.data){console.log('Demo existente conservada:',foundEvent.data.id);return}
 // Remains DRAFT. Draw the actual local test route, then publish from the UI.
 const eventId=randomUUID(),result=await db.from('events').insert({id:eventId,organization_id:org,created_by:ids[0],name:'Safe Race · Prueba de integración',public_slug:'safe-race-demo-codex',status:'DRAFT',is_demo:true,description:'Entorno de prueba: configurar la ruta real antes de activar.',distance_meters:1000})
 if(result.error)throw result.error
 console.log('Evento demo en borrador:',eventId,'Usuarios creados con la contraseña indicada; las cuentas existentes conservan su contraseña.')
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
