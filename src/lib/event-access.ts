import {requireSession} from '@/lib/session'
import {notFound} from 'next/navigation'
export async function eventAccess(id:string){
 const {db,user}=await requireSession('/organizer/events/'+id)
 const {data:event,error}=await db.from('events').select('*').eq('id',id).maybeSingle()
 if(error)throw new Error(error.message)
 if(!event)notFound()
 const {data:member,error:memberError}=await db.from('organization_members').select('role').eq('organization_id',event.organization_id).eq('user_id',user.id).maybeSingle()
 if(memberError)throw new Error(memberError.message)
 if(!member)notFound()
 return {db,user,event,role:member.role as string,canManage:['OWNER','ORGANIZER'].includes(member.role),canOperate:member.role!=='RESPONDER'}
}
