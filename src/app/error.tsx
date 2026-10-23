"use client"
import {useEffect} from 'react'
export default function ErrorPage({error,reset}:{error:Error&{digest?:string};reset:()=>void}){
 useEffect(()=>{console.error('Safe Race page error',error)},[error])
 return <main className="max-w-xl mx-auto p-8 space-y-4"><h1 className="text-2xl font-bold">No pudimos cargar esta página</h1><p>La dirección se conserva. Puedes reintentar sin volver al inicio.</p><button className="rounded bg-blue-700 text-white px-4 py-2" onClick={reset}>Reintentar aquí</button>{error.digest&&<p className="text-xs text-slate-500">Referencia: {error.digest}</p>}</main>
}

