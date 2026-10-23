import {requireSession} from '@/lib/session'
import WorkspaceProvider from '@/components/WorkspaceProvider'
import AppHeader from '@/components/AppHeader'
import {Notice} from '@/components/Presentation'
import Link from 'next/link'
export default async function OrganizerLayout({children}:{children:React.ReactNode}){
 const {db,user}=await requireSession('/organizer/events')
 const {data:memberships,error}=await db.from('organization_members').select('organization_id').eq('user_id',user.id)
 if(error)throw new Error(error.message)
 return <WorkspaceProvider owner={user.id}><AppHeader owner={user.id} mode="organizer"/>{!memberships?.length&&<div className="page-container pb-0"><Notice tone="warning" title="Crea tu primera organización">Necesitas una organización para administrar eventos. <Link className="underline" href="/organizer/setup">Crear organización</Link></Notice></div>}<div id="contenido" className="flex-1 flex flex-col">{children}</div></WorkspaceProvider>
}



