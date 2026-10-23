"use client"
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {createClient} from '@/lib/supabase/client'
import {databaseMessage} from '@/lib/navigation'
import {toLimaInput,fromLimaInput,label as displayLabel} from '@/lib/display'
import DraftForm from '@/components/DraftForm'
export type DataField={name:string;label:string;value?:string|number|null;type?:string;options?:{value:string;label:string}[];required?:boolean;min?:number;max?:number;minLength?:number;maxLength?:number;hint?:string;wide?:boolean}
export default function DataForm({rpc,args={},fields,label,redirectPrefix,redirectTo,draftStorage='local',description}:{rpc:string;args?:Record<string,unknown>;fields:DataField[];label:string;redirectPrefix?:string;redirectTo?:string;draftStorage?:'local'|'session';description?:string}){
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[pendingStatus,setPendingStatus]=useState(''),[confirmedStatus,setConfirmedStatus]=useState(''),router=useRouter()
 const base=JSON.stringify(fields.map(f=>[f.name,String(f.value??'')]))
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage('');setFailed(false)
 try{const form=new FormData(e.currentTarget),data:Record<string,unknown>={}
  for(const field of fields){const value=String(form.get(field.name)||'');data[field.name]=field.type==='number'?(value?Number(value):null):field.type==='datetime-local'?fromLimaInput(value):field.type==='boolean'?value==='true':value||null}
  const status=typeof data.status==='string'?data.status:''
  if(rpc==='rpc_event_settings'&&status!==fields.find(f=>f.name==='status')?.value&&['ACTIVE','FINISHED','CANCELLED'].includes(status)&&confirmedStatus!==status){setPendingStatus(status);setMessage('Revisa y confirma abajo el cambio de estado antes de guardar.');setFailed(true);return false}
  const result=await createClient().rpc(rpc,{...args,p_data:data})
  if(result.error)throw new Error(databaseMessage(result.error))
  if(result.data?.ok===false)throw new Error(result.data.message||'No se confirmó la operación.')
  setMessage('Cambios guardados y confirmados por el servidor.');setPendingStatus('');setConfirmedStatus('')
  if(redirectPrefix&&typeof result.data==='string')router.push(redirectPrefix+result.data);else if(redirectTo)router.replace(redirectTo)
  router.refresh();return true
 }catch(err){setFailed(true);setMessage(err instanceof Error?err.message:'No se pudieron guardar los cambios.');return false}finally{setBusy(false)}}
 return <DraftForm key={base} scope={'data:'+rpc+':'+JSON.stringify(args)} base={base} storage={draftStorage} fields={fields.map(f=>f.name)} onSubmit={submit} onDiscard={()=>{setPendingStatus('');setConfirmedStatus('')}} className="panel space-y-5">
 {description&&<p className="text-sm text-slate-500">{description}</p>}
 <div className="form-grid">{fields.map(field=><label className={'block text-sm '+(field.wide||field.type==='textarea'?'form-wide':'')} key={field.name}>
 {field.label}{field.required&&<span className="text-blue-600 ml-1" aria-hidden="true">*</span>}
 {field.options?<select name={field.name} defaultValue={String(field.value??'')} required={field.required} className="block w-full" onChange={()=>{if(field.name==='status'){setPendingStatus('');setConfirmedStatus('')}}}>{field.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>
 :field.type==='textarea'?<textarea name={field.name} defaultValue={field.value??''} required={field.required} minLength={field.minLength} maxLength={field.maxLength||5000} className="block w-full"/>
 :<input className="block w-full" name={field.name} defaultValue={field.type==='datetime-local'?toLimaInput(field.value):field.value??''} type={field.type==='boolean'?'text':field.type||'text'} required={field.required} min={field.min} max={field.max} minLength={field.minLength} maxLength={field.maxLength}/>}
 {field.hint&&<span className="field-hint">{field.hint}</span>}</label>)}</div>
 {pendingStatus&&<label className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm"><input type="checkbox" checked={confirmedStatus===pendingStatus} onChange={e=>setConfirmedStatus(e.target.checked?pendingStatus:'')}/><span>Confirmo el cambio a <strong>{displayLabel(pendingStatus)}</strong>. {pendingStatus==='CANCELLED'?'La cancelación del evento es definitiva.':pendingStatus==='FINISHED'?'Se cerrará la operación de este evento.':'El equipo está preparado para registrar partidas.'}</span></label>}
 <div className="border-t border-slate-100 pt-5 flex flex-wrap items-center gap-4"><button disabled={busy} className="button-primary">{busy?'Guardando…':label}</button><p className="text-xs text-slate-500">* Campo obligatorio. Guardar confirma los cambios.</p></div>
 {message&&<p role={failed?'alert':'status'} className={'form-feedback '+(failed?'error':'')}>{message}</p>}
 </DraftForm>
}
