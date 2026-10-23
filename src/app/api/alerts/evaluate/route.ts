import {timingSafeEqual} from 'node:crypto'
import {createClient} from '@/lib/supabase/server'
import {createAdminClient} from '@/lib/supabase/admin'
import {evaluateEvent} from '@/lib/alerts/service'
export const runtime='nodejs'
export async function POST(request:Request){
 let body:Record<string,unknown>
 try{body=await request.json()}catch{return Response.json({error:'Solicitud inválida'},{status:400})}
 const id=body.event_id
 if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))return Response.json({error:'Evento inválido'},{status:400})
 const supplied=request.headers.get('x-alerts-worker-secret')||'',expected=process.env.ALERTS_WORKER_SECRET||''
 const worker=!!expected&&Buffer.byteLength(supplied)===Buffer.byteLength(expected)&&timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))
 if(!worker){const db=await createClient(),{data:{user}}=await db.auth.getUser();if(!user)return Response.json({error:'Inicia sesión'},{status:401})
 const {data:event}=await db.from('events').select('organization_id').eq('id',id).maybeSingle()
 const {data:member}=event?await db.from('organization_members').select('role').eq('organization_id',event.organization_id).eq('user_id',user.id).maybeSingle():{data:null}
 if(!member||!['OWNER','ORGANIZER'].includes(member.role))return Response.json({error:'No autorizado'},{status:403})}
 try{return Response.json(await evaluateEvent(createAdminClient(),id))}catch(error){console.error('Alert evaluation failed',error instanceof Error?error.message:'Unknown error');return Response.json({error:'La evaluación no pudo completarse. Revisa configuración y registros del servidor.'},{status:503})}
}

