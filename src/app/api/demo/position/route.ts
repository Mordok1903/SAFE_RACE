import {createClient} from '@/lib/supabase/server'
import {createAdminClient} from '@/lib/supabase/admin'
export async function POST(request:Request){
 if(process.env.ENABLE_DEMO!=='true')return Response.json({error:'La demostración está deshabilitada en este entorno'},{status:403})
 try{const body=await request.json(),db=await createClient(),{data:{user}}=await db.auth.getUser();if(!user)return Response.json({error:'Inicia sesión'},{status:401})
 const {data:reg}=await db.from('registrations').select('event_id').eq('id',body.registration_id).maybeSingle()
 if(!reg)return Response.json({error:'Inscripción no autorizada'},{status:403})
 const {data,error}=await createAdminClient().rpc('rpc_demo_position',{p_registration:body.registration_id,p_sample:body.sample,p_actor:user.id})
 if(error)return Response.json({error:error.message},{status:403})
 return Response.json(data)
 }catch{return Response.json({error:'No se pudo registrar la simulación'},{status:400})}
}

