import {eventAccess} from '@/lib/event-access'
import EventNav from '@/components/EventNav'
export default async function EventLayout({children,params}:{children:React.ReactNode;params:Promise<{id:string}>}){
 const {id}=await params,{event,role,canManage,canOperate}=await eventAccess(id)
 return <div className="app-container"><EventNav id={id} name={event.name} status={event.status} role={role} canManage={canManage} canOperate={canOperate}/><main className="event-content">{children}</main></div>
}
