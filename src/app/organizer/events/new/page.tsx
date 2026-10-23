import {requireSession} from '@/lib/session'
import DataForm from '@/components/DataForm'
import {PageHeader,EmptyState} from '@/components/Presentation'
export default async function NewEvent(){
 const {db,user}=await requireSession('/organizer/events/new')
 const {data,error}=await db.from('organization_members').select('organization_id,organizations(name)').eq('user_id',user.id).in('role',['OWNER','ORGANIZER'])
 if(error)throw new Error(error.message)
 const options=(data||[]).map(m=>{const o=Array.isArray(m.organizations)?m.organizations[0]:m.organizations;return {value:m.organization_id,label:o?.name||'Organización'}})
 return <main className="page-container max-w-4xl"><PageHeader title="Crear evento" description="Empieza con un borrador. Después dibujarás la ruta y publicarás las inscripciones." manual="crear-evento"/>{options.length?<DataForm rpc="rpc_create_event" label="Crear borrador" redirectPrefix="/organizer/events/" description="Las fechas se registran en hora de Perú (UTC-5)." fields={[{name:'organization_id',label:'Organización',required:true,options},{name:'name',label:'Nombre del evento',required:true,minLength:5,maxLength:150,hint:'Usa un nombre reconocible. Ejemplo: Prueba de campo universitaria.'},{name:'location_name',label:'Lugar de encuentro',required:true,maxLength:200},{name:'distance_meters',label:'Distancia en metros',type:'number',min:100,required:true,hint:'Por ejemplo, 1000 equivale a 1 km.'},{name:'starts_at',label:'Fecha y hora previstas en Perú',type:'datetime-local',required:true},{name:'description',label:'Descripción para los participantes',type:'textarea',hint:'Explica el punto de reunión, recorrido y condiciones de participación.'}]}/>:<EmptyState title="Necesitas permisos de organización" description="Crea una organización o solicita al propietario el rol de organizador." href="/organizer/setup" action="Crear organización"/>}</main>
}


