import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeNext,requestOrigin } from '@/lib/navigation'
export async function GET(request:Request) {
 const url=new URL(request.url),client=await createClient()
 const next=safeNext(url.searchParams.get('next'))
 const code=url.searchParams.get('code'),token=url.searchParams.get('token_hash'),type=url.searchParams.get('type')
 let ok=false
 if(code) ok=!(await client.auth.exchangeCodeForSession(code)).error
 else if(token && (type==='recovery'||type==='signup'||type==='email')) ok=!(await client.auth.verifyOtp({token_hash:token,type})).error
 const response=NextResponse.redirect(new URL(ok?next:'/auth/auth-code-error',requestOrigin(request)))
 response.headers.set('Cache-Control','private, no-store')
 return response
}

