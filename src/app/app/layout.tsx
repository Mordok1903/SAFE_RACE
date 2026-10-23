import {completeProfile} from '@/lib/navigation'
import {requireSession,currentPath} from '@/lib/session'
import WorkspaceProvider from '@/components/WorkspaceProvider'
import AppHeader from '@/components/AppHeader'
import {redirect} from 'next/navigation'
export default async function AppLayout({children}:{children:React.ReactNode}){
 const {db,user}=await requireSession('/app/registrations')
 const {data:profile,error}=await db.from('profiles').select('*').eq('id',user.id).single()
 if(error)throw new Error(error.message)
 if(!completeProfile(profile))redirect('/profile?next='+encodeURIComponent(await currentPath('/app/registrations')))
 const {data:membership,error:memberError}=await db.from('organization_members').select('id').eq('user_id',user.id).limit(1)
 if(memberError)throw new Error(memberError.message)
 return <WorkspaceProvider owner={user.id}><AppHeader owner={user.id} mode="runner" name={profile.first_name} organizer={!!membership?.length}/><main id="contenido" className="page-container">{children}</main></WorkspaceProvider>
}



