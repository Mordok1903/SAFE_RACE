"use client"
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {createClient} from '@/lib/supabase/client'
import {databaseMessage} from '@/lib/navigation'
import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import DraftForm from '@/components/DraftForm'
type Field={name:string;label:string;required?:boolean;options?:{value:string;label:string}[];type?:string;defaultValue?:string;minLength?:number}
export default function ActionForm({rpc,args,label,fields=[],danger=false,confirmation,onSuccess}:{rpc:string;args:Record<string,unknown>;label:string;fields?:Field[];danger?:boolean;confirmation?:string;onSuccess?:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),[confirmed,setConfirmed]=useState(false),router=useRouter()
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(confirmation&&!confirmed)return false;setBusy(true);setMessage('');setFailed(false)
 try{const params={...args};for(const [key,value] of new FormData(event.currentTarget))if(key!=='_confirm')params[key]=String(value).trim()||null
  const {data,error}=await createClient().rpc(rpc,params);if(error)throw new Error(databaseMessage(error));if(data?.ok===false)throw new Error(data.message)
  setMessage(onSuccess||data?.message||'Operación confirmada.');setConfirmed(false);router.refresh();return true
 }catch(err){setFailed(true);setMessage(err instanceof Error?err.message:'No se pudo completar la operación.');return false}finally{setBusy(false)}}
 return <DraftForm scope={'action:'+rpc+':'+JSON.stringify(args)} base={JSON.stringify(fields)} fields={fields.map(f=>f.name)} storage="session" onSubmit={submit} onDiscard={()=>setConfirmed(false)} className="space-y-3">{fields.map(field=><label key={field.name} className="block text-xs">{field.label}{field.options?<select className="block w-full" name={field.name} required={field.required} defaultValue={field.defaultValue}>{field.options.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>:field.type==='textarea'?<textarea className="block w-full" name={field.name} required={field.required} minLength={field.minLength} maxLength={2000} defaultValue={field.defaultValue}/>:<Input name={field.name} required={field.required} minLength={field.minLength} defaultValue={field.defaultValue} type={field.type||'text'} maxLength={2000}/>}</label>)}{confirmation&&<label className="flex items-start gap-2 text-xs text-slate-600"><input className="mt-1 shrink-0" type="checkbox" name="_confirm" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} required/>{confirmation}</label>}<Button disabled={busy||!!confirmation&&!confirmed} variant={danger?'destructive':'default'} size="sm">{busy?'Procesando…':label}</Button>{message&&<p role={failed?'alert':'status'} className={'form-feedback '+(failed?'error':'')}>{message}</p>}</DraftForm>
}
