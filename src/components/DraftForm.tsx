"use client"
import {useEffect,useRef,useState} from 'react'
import {useWorkspaceOwner} from '@/components/WorkspaceProvider'
import {readDraft,saveDraft,removeDraft,sensitiveField} from '@/lib/drafts'
type Values=Record<string,string>
function getDraftStorage(storage:'local'|'session'){try{return storage==='session'?sessionStorage:localStorage}catch{return null}}
const validValues=(value:unknown):value is Values=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([key,v])=>!sensitiveField(key)&&typeof v==='string'&&v.length<=10000)
export default function DraftForm({scope,base,storage='local',fields,children,onSubmit,onDiscard,className}:{scope:string;base:string;storage?:'local'|'session';fields:string[];children:React.ReactNode;onSubmit:(event:React.FormEvent<HTMLFormElement>)=>Promise<boolean>;onDiscard?:()=>void;className?:string}){
 const owner=useWorkspaceOwner(),form=useRef<HTMLFormElement>(null),dirty=useRef(false),[notice,setNotice]=useState('')
 const fieldList=JSON.stringify(fields.filter(name=>!sensitiveField(name)))
 useEffect(()=>{let disposed=false
 queueMicrotask(()=>{if(disposed||!owner||!form.current||dirty.current)return
  const target=getDraftStorage(storage);if(!target)return
  const saved=readDraft(target,owner,scope,base,validValues)
  if(!saved)return
  for(const name of JSON.parse(fieldList) as string[]){const input=form.current.elements.namedItem(name);if(input instanceof HTMLInputElement||input instanceof HTMLTextAreaElement||input instanceof HTMLSelectElement){if(name in saved&&(!(input instanceof HTMLSelectElement)||Array.from(input.options).some(option=>option.value===saved[name])))input.value=saved[name]}}
  setNotice('Borrador recuperado. Revisa los datos antes de guardar.')
 })
 return()=>{disposed=true}
 },[owner,scope,base,fieldList,storage])
 function change(){
  dirty.current=true;if(!owner||!form.current)return
  const data=new FormData(form.current),values:Values={}
  for(const name of JSON.parse(fieldList) as string[])values[name]=String(data.get(name)||'')
  const target=getDraftStorage(storage);setNotice(target&&saveDraft(target,owner,scope,base,values)?'Borrador guardado en este navegador.':'No se pudo conservar el borrador en este navegador.')
 }
 async function submit(event:React.FormEvent<HTMLFormElement>){const success=await onSubmit(event);const target=getDraftStorage(storage);if(success&&owner){if(target)removeDraft(target,owner,scope);dirty.current=false;setNotice('')}}
 function discard(){const target=getDraftStorage(storage);if(owner&&target)removeDraft(target,owner,scope);form.current?.reset();onDiscard?.();dirty.current=false;setNotice('Borrador descartado.')}
 return <form ref={form} className={className} onChange={change} onSubmit={submit}>{children}{notice&&<div className="text-xs text-slate-600 space-y-1"><p role="status">{notice}</p><button type="button" onClick={discard} className="underline">Descartar borrador</button></div>}</form>
}


