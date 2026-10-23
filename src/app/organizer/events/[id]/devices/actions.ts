"use server"
import {randomBytes,createHash} from 'node:crypto'
import {eventAccess} from '@/lib/event-access'
import {databaseMessage} from '@/lib/navigation'
export async function provision(eventId:string,registration:string,label:string){
 const {db,canManage}=await eventAccess(eventId)
 if(!canManage) return {error:'No autorizado'}
 const {data:reg}=await db.from('registrations').select('event_id').eq('id',registration).maybeSingle()
 if(reg?.event_id!==eventId) return {error:'Inscripción inválida'}
 const token='sr_'+randomBytes(32).toString('hex')
 const hash=createHash('sha256').update(token).digest('hex')
 const {data,error}=await db.rpc('rpc_provision_device',{p_registration:registration,p_label:label,p_token_hash:hash})
 if(error)return {error:databaseMessage(error)}
 return {id:String(data),token,endpoint:(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/device-positions'}
}

