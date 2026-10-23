import {eventAccess} from '@/lib/event-access'
import DemoPanel from '@/components/DemoPanel'
import {Notice} from '@/components/Presentation'
type Runner={id:string;name:string;status:string;tracking_source:string}
export default async function Demo({params}:{params:Promise<{id:string}>}){
 const {id}=await params,{db,event,canManage}=await eventAccess(id)
 if(!canManage)return <Notice tone="warning">Tu rol no permite iniciar simulaciones.</Notice>
 const [roster,route]=await Promise.all([db.rpc('rpc_event_roster',{p_event:id}),db.from('event_routes').select('id').eq('event_id',id).eq('is_active',true).maybeSingle()])
 const error=roster.error||route.error;if(error)throw new Error(error.message)
 const result=route.data?await db.from('route_points').select('latitude,longitude').eq('route_id',route.data.id).order('sequence'):{data:[],error:null};if(result.error)throw new Error(result.error.message)
 const runners=((roster.data||[]) as Runner[]).filter(r=>r.status==='RACING'&&r.tracking_source==='BROWSER'),reasons:string[]=[]
 if(!event.is_demo)reasons.push('Marca un evento exclusivo como evento de simulación en Configuración.')
 if(event.status!=='ACTIVE')reasons.push('Pon el evento en curso y confirma las partidas por QR.')
 if(process.env.ENABLE_DEMO!=='true')reasons.push('La instalación tiene deshabilitadas las simulaciones. Consulta la preparación técnica del manual.')
 if((result.data?.length||0)<2)reasons.push('Guarda una ruta con al menos dos puntos.')
 if(!runners.length)reasons.push('Necesitas un corredor en carrera cuya fuente sea el GPS del navegador.')
 return <DemoPanel event={id} runners={runners} points={result.data||[]} allowed={!reasons.length} reasons={reasons} tolerance={event.route_tolerance_meters}/>
}

