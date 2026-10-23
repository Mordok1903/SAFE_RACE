"use client"
import {useState} from 'react'
export default function CopyText({value,label='Copiar'}:{value:string;label?:string}){const [message,setMessage]=useState('');return <span className="inline-flex gap-3 flex-wrap items-center"><button type="button" className="button-secondary" onClick={async()=>{try{await navigator.clipboard.writeText(value);setMessage('Copiado.')}catch{setMessage('Selecciona el texto y cópialo manualmente.')}}}>{label}</button>{message&&<span className="text-xs text-slate-500" role="status">{message}</span>}</span>}
