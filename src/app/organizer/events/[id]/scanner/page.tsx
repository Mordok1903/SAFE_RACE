import {eventAccess} from '@/lib/event-access'
import ScannerPanel from '@/components/ScannerPanel'
import {Notice} from '@/components/Presentation'
export default async function Scanner({params}:{params:Promise<{id:string}>}){const {id}=await params,{event,canOperate}=await eventAccess(id);return canOperate?<ScannerPanel event={id} active={event.status==='ACTIVE'}/>:<Notice tone="warning">Tu rol permite atender alertas. El control de credenciales corresponde al operador, organizador o propietario.</Notice>}
