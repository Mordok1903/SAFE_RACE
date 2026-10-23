import {requireSession} from '@/lib/session'
import {safeNext} from '@/lib/navigation'
import WorkspaceProvider from '@/components/WorkspaceProvider'
import DataForm from '@/components/DataForm'
import AppHeader from '@/components/AppHeader'
import CopyText from '@/components/CopyText'
import {PageHeader,Notice} from '@/components/Presentation'
import Link from 'next/link'
export default async function ProfilePage({searchParams}:{searchParams:Promise<{next?:string}>}){
 const {db,user}=await requireSession('/profile'),query=await searchParams
 const {data:profile,error}=await db.from('profiles').select('*').eq('id',user.id).maybeSingle();if(error)throw new Error(error.message)
 const {data:members,error:membersError}=await db.from('organization_members').select('id').eq('user_id',user.id).limit(1);if(membersError)throw new Error(membersError.message)
 const source=profile||user.user_metadata||{},next=safeNext(query.next,members?.length?'/organizer/events':'/app/registrations')
 const fields=[['first_name','Nombres'],['last_name','Apellidos'],['document_number','Número de documento'],['phone','Teléfono de contacto'],['emergency_contact_name','Nombre del contacto de emergencia'],['emergency_contact_phone','Teléfono del contacto de emergencia']].map(([name,label])=>({name,label,value:String(source[name]||''),required:true,type:name.includes('phone')?'tel':'text',minLength:name==='document_number'?5:name.includes('phone')?6:2,maxLength:150}))
 return <WorkspaceProvider owner={user.id}><AppHeader owner={user.id} mode={members?.length?'organizer':'runner'} organizer={!!members?.length}/><main id="contenido" className="page-container max-w-4xl"><PageHeader title="Mi perfil" description="Mantén tus datos y el contacto de emergencia actualizados antes de solicitar una inscripción." manual="perfil" action={<Link href={next} className="button-secondary">Volver</Link>}/><div className="space-y-5"><Notice>Usa datos reales y un contacto al que la organización pueda llamar. Estos datos se utilizan en el control de participantes y la atención de incidentes.</Notice><DataForm rpc="rpc_save_profile" fields={fields} label="Guardar perfil y continuar" draftStorage="session" redirectTo={next}/><div className="panel space-y-3"><h2>Identificador para integrar un equipo</h2><p className="text-sm text-slate-500">Compártelo con el propietario si debe añadirte a una organización. No es tu número de documento.</p><p className="font-mono text-xs break-all bg-slate-50 p-3 rounded-lg">{user.id}</p><CopyText value={user.id} label="Copiar mi identificador"/></div></div></main></WorkspaceProvider>
}
