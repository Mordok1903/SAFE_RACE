"use client"
import {useCallback,useEffect,useTransition} from 'react'
import {useRouter} from 'next/navigation'
import {RefreshCw} from 'lucide-react'
export default function ReceptionRefresh(){
 const router=useRouter(),[pending,startTransition]=useTransition()
 const refresh=useCallback(()=>startTransition(()=>router.refresh()),[router,startTransition])
 useEffect(()=>{const tick=()=>{if(document.visibilityState==='visible')refresh()},timer=setInterval(tick,15000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[refresh])
 return <div className="text-right"><button className="button-secondary" disabled={pending} onClick={refresh}><RefreshCw size={16}/>{pending?'Consultando recepción…':'Actualizar recepción'}</button><p className="text-[11px] text-slate-500 mt-2">Actualización automática con esta pestaña visible.</p></div>
}
