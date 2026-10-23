import {eventAccess} from '@/lib/event-access'
import RouteEditor from '@/components/RouteEditor'
export default async function RoutePage({params}:{params:Promise<{id:string}>}){
 const {id}=await params,{db,event,canManage}=await eventAccess(id)
 if(!canManage)return <p>No tienes permiso para editar la ruta.</p>
 const {data:route,error}=await db.from('event_routes').select('id').eq('event_id',id).eq('is_active',true).maybeSingle()
 if(error)throw new Error(error.message)
 const result=route?await db.from('route_points').select('latitude,longitude').eq('route_id',route.id).order('sequence'):{data:[],error:null}
 if(result.error)throw new Error(result.error.message)
 return <RouteEditor key={route?.id||'new'} event={id} tolerance={event.route_tolerance_meters} inProgress={event.status==='ACTIVE'} initial={(result.data||[]).map(p=>({lat:p.latitude,lng:p.longitude}))}/>
}
