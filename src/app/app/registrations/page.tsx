import {requireSession} from '@/lib/session'
import Link from 'next/link'
import {PageHeader,Badge,EmptyState} from '@/components/Presentation'
import InlineCredential from '@/components/InlineCredential'
import {dateTime} from '@/lib/display'
export default async function RegistrationsPage(){
 const {db,user}=await requireSession('/app/registrations')
 const {data:registrations,error}=await db.from('registrations').select('*,events(name,starts_at,distance_meters,location_name)').eq('participant_id',user.id).order('created_at',{ascending:false})
 if(error)throw new Error(error.message)
 const {data:profile,error:profileError}=await db.from('profiles').select('first_name,last_name').eq('id',user.id).single();if(profileError)throw new Error(profileError.message)
 return <section className="space-y-5"><PageHeader title="Mis inscripciones" description="Consulta tus solicitudes, muestra tu credencial QR y accede al seguimiento y la solicitud de ayuda." manual="corredor"/>{!registrations?.length?<EmptyState title="Todavía no tienes inscripciones" description="Solicita a la organización el enlace de su carrera o consulta los eventos publicados." href="/#carreras" action="Ver carreras publicadas"/>:<div className="grid lg:grid-cols-2 gap-5">{registrations.map(reg=><article className="panel space-y-4" key={reg.id}><div className="flex flex-wrap justify-between gap-3"><h2>{reg.events?.name||'Evento'}</h2><Badge code={reg.registration_status}/></div><p className="text-xs text-slate-500">{dateTime(reg.events?.starts_at)} · Perú<br/>{reg.events?.location_name||'Lugar por confirmar'}</p><div className="flex gap-2 flex-wrap"><Badge code={reg.race_status}/>{reg.participant_code&&<Badge tone="info">{reg.participant_code}</Badge>}</div><div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4"><Link href={'/app/registrations/'+reg.id} className="button-secondary">Ver mi inscripción e historial</Link>{reg.registration_status==='APPROVED'&&<Link className="button-primary" href={'/app/registrations/'+reg.id+'/race'}>Seguimiento y SOS</Link>}</div>{reg.registration_status==='APPROVED'&&<InlineCredential registration={reg.id} name={[profile.first_name,profile.last_name].join(' ')} code={reg.participant_code}/>}</article>)}</div>}</section>
}


