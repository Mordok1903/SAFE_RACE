"use client"
import {useCallback,useEffect,useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {createClient} from '@/lib/supabase/client'
import {databaseMessage} from '@/lib/navigation'
import {workspaceKey} from '@/lib/drafts'
import {useWorkspaceOwner} from '@/components/WorkspaceProvider'
export default function InlineCredential({registration,name,code}:{registration:string;name:string;code:string|null}){
 const owner=useWorkspaceOwner(),[open,setOpen]=useState(false),[token,setToken]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const load=useCallback(async()=>{
  setBusy(true);setToken('');setError('')
  try{const {data,error}=await createClient().from('qr_credentials').select('qr_token').eq('registration_id',registration).eq('is_active',true).maybeSingle()
   if(error)throw new Error(databaseMessage(error))
   if(!data)throw new Error('Esta inscripción no tiene una credencial activa.')
   setToken(data.qr_token)
  }catch(err){setError(err instanceof Error?err.message:'No se pudo cargar el QR.')}finally{setBusy(false)}
 },[registration])
 useEffect(()=>{let disposed=false;queueMicrotask(()=>{
  if(disposed||!owner)return
  try{if(sessionStorage.getItem(workspaceKey(owner,'qr-view:'+registration))==='open'){setOpen(true);void load()}}catch{}
 });return()=>{disposed=true}},[owner,registration,load])
 async function toggle(){
  const next=!open;setOpen(next)
  if(owner){try{sessionStorage.setItem(workspaceKey(owner,'qr-view:'+registration),next?'open':'closed')}catch{}}
  if(next)await load()
 }
 return <div className="space-y-3"><button type="button" onClick={toggle} aria-expanded={open} aria-controls={'credential-'+registration} className="rounded bg-blue-700 text-white px-4 py-2">{open?'Ocultar QR':'Ver credencial QR'}</button>{open&&<div id={'credential-'+registration} className="rounded border bg-slate-50 p-4 space-y-3 text-center" aria-label={'Credencial QR de '+name}>{busy?<p>Cargando credencial…</p>:error?<p role="alert" className="text-red-700">{error}</p>:token?<><p className="font-semibold">{name}</p><p className="text-sm">Código: {code}</p><div className="inline-block bg-white p-3"><QRCodeSVG value={token} size={240} level="H"/></div><p className="text-sm text-slate-600">Muestra este QR en el escáner para registrar check-in y partida.</p></>:null}</div>}</div>
}
