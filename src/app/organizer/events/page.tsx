import {requireSession} from '@/lib/session'
import Link from 'next/link'
import {CalendarDays,MapPin,ArrowUpRight,Plus} from 'lucide-react'
import {PageHeader,Badge,EmptyState} from '@/components/Presentation'
import {dateTime} from '@/lib/display'
import {redirect} from 'next/navigation'
export default async function Events(){
 const {db,user}=await requireSession('/organizer/events')
 const {data:memberships,error:memberError}=await db.from('organization_members').select('organization_id,role').eq('user_id',user.id)
 if(memberError)throw new Error(memberError.message)
 if(!memberships?.length)redirect('/app/registrations')
 const ids=(memberships||[]).map(m=>m.organization_id),canCreate=memberships?.some(m=>['OWNER','ORGANIZER'].includes(m.role))
 const result=ids.length?await db.from('events').select('id,name,status,starts_at,location_name,max_participants,distance_meters,is_demo').in('organization_id',ids).order('created_at',{ascending:false}):{data:[],error:null}
 if(result.error)throw new Error(result.error.message)
 return <main className="page-container"><PageHeader title="Mis eventos" description="Prepara la carrera y accede a sus inscripciones, dispositivos, seguimiento y alertas." manual="eventos" action={canCreate?<Link className="button-primary" href="/organizer/events/new"><Plus size={17}/>Nuevo evento</Link>:!ids.length?<Link className="button-primary" href="/organizer/setup">Crear organización</Link>:undefined}/>{!result.data?.length?<EmptyState title="Aún no hay eventos disponibles" description={ids.length?'Los eventos de tus organizaciones aparecerán aquí. Un propietario u organizador puede crear el primero.':'Crea una organización o pide a su propietario que te incorpore al equipo.'} href={!ids.length?'/organizer/setup':canCreate?'/organizer/events/new':'/manual#equipo'} action={!ids.length?'Crear organización':canCreate?'Crear primer evento':'Consultar roles'}/>:<div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">{result.data.map(event=><Link href={'/organizer/events/'+event.id} key={event.id} className="panel flex flex-col hover:border-blue-300 transition-colors"><div className="flex flex-wrap gap-2 mb-5"><Badge code={event.status}/>{event.is_demo&&<Badge tone="warning">Evento de simulación</Badge>}</div><h2 className="mb-5">{event.name}</h2><div className="text-sm text-slate-500 space-y-3 flex-1"><p className="flex items-start gap-2"><CalendarDays size={17} className="shrink-0 mt-0.5"/>{dateTime(event.starts_at)} · Perú</p><p className="flex items-start gap-2"><MapPin size={17} className="shrink-0 mt-0.5"/>{event.location_name||'Lugar por confirmar'}</p><p>{event.distance_meters?(event.distance_meters/1000).toFixed(1)+' km':'Distancia por definir'} · {event.max_participants?event.max_participants+' cupos':'Sin límite de cupos'}</p></div><p className="flex justify-between items-center border-t border-slate-100 mt-6 pt-4 text-blue-700 text-sm font-semibold">Abrir evento<ArrowUpRight size={17}/></p></Link>)}</div>}</main>
}

