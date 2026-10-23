"use client"
import {use,useEffect,useMemo,useState} from 'react'
import {createClient} from '@/lib/supabase/client'
import {QRCodeSVG} from 'qrcode.react'
import Link from 'next/link'
import {databaseMessage} from '@/lib/navigation'
import {PageHeader,Notice} from '@/components/Presentation'
import PrintButton from '@/components/PrintButton'
export default function QR({params}:{params:Promise<{id:string}>}){
 const {id}=use(params),db=useMemo(()=>createClient(),[]),[token,setToken]=useState(''),[message,setMessage]=useState('Cargando credencial…')
 useEffect(()=>{let stopped=false;async function load(){const {data,error}=await db.from('qr_credentials').select('qr_token').eq('registration_id',id).eq('is_active',true).maybeSingle();if(stopped)return;if(error)setMessage(databaseMessage(error));else if(data)setToken(data.qr_token);else setMessage('No hay una credencial activa. Consulta a la organización sobre la aprobación de tu inscripción.')}void load();return()=>{stopped=true}},[db,id])
 return <section className="max-w-2xl mx-auto space-y-5"><PageHeader title="Credencial de carrera" description="Versión para mostrar o imprimir en el control de presencia y partida." manual="credencial" action={<Link className="button-secondary no-print" href={'/app/registrations/'+id}>Volver a mi inscripción</Link>}/>{token?<div className="panel text-center space-y-5"><h2>Safe Race · Credencial individual</h2><div className="bg-white inline-block p-4"><QRCodeSVG value={token} size={256} level="H"/></div><p className="text-sm text-slate-500">Muestra este QR al operador. El check-in y la partida deben confirmarse por separado.</p><PrintButton label="Imprimir credencial"/><Notice tone="warning">Conserva esta credencial en privado. El QR del enlace público sirve para inscribirse y no reemplaza esta credencial.</Notice></div>:<div className="empty-state" role="status">{message}</div>}</section>
}
