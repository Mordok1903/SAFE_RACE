import {cache} from 'react'
import {headers} from 'next/headers'
import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import {loginLocation,safeNext} from '@/lib/navigation'
export async function currentPath(fallback='/app/registrations'){
 return safeNext((await headers()).get('x-safe-race-path'),fallback)
}
const sessionContext=cache(async()=>{
 const db=await createClient(),{data:{user},error}=await db.auth.getUser()
 if(error&&error.name!=='AuthSessionMissingError'&&error.status!==400&&error.status!==401&&error.status!==403){
  throw new Error('No se pudo comprobar la sesión por un problema de conexión. Reintenta en esta misma página.')
 }
 return {db,user}
})
export async function requireSession(fallback='/app/registrations'){
 const {db,user}=await sessionContext()
 if(!user)redirect(loginLocation(await currentPath(fallback)))
 return {db,user}
}

