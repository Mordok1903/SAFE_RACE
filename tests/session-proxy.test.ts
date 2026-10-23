import {beforeEach,describe,expect,it,vi} from 'vitest'
import {NextRequest} from 'next/server'
const state=vi.hoisted(()=>({refresh:false}))
vi.mock('@supabase/ssr',()=>({createServerClient:(_url:string,_key:string,options:{cookies:{setAll:(cookies:{name:string;value:string;options?:{path:string}}[],headers:Record<string,string>)=>void}})=>({auth:{getUser:async()=>{
 if(state.refresh){options.cookies.setAll([{name:'session-a',value:'fresh',options:{path:'/'}}],{'Cache-Control':'private, no-store','Pragma':'no-cache','Expires':'0'});options.cookies.setAll([{name:'session-b',value:'chunk',options:{path:'/'}}],{})}
 return {data:{user:null},error:null}
}}})}))
import {updateSession} from '../src/lib/supabase/middleware'
describe('session proxy',()=>{
 beforeEach(()=>{state.refresh=false})
 it('forwards the exact requested route and query',async()=>{const response=await updateSession(new NextRequest('http://localhost:3000/organizer/events/e/registrations?status=APPROVED'));expect(response.headers.get('x-middleware-request-x-safe-race-path')).toBe('/organizer/events/e/registrations?status=APPROVED')})
 it('overwrites a return path supplied by a client',async()=>{const response=await updateSession(new NextRequest('http://localhost:3000/profile',{headers:{'x-safe-race-path':'https://outside.test'}}));expect(response.headers.get('x-middleware-request-x-safe-race-path')).toBe('/profile')})
 it('preserves refreshed cookies and private cache headers across multiple updates',async()=>{state.refresh=true;const response=await updateSession(new NextRequest('http://localhost:3000/app/registrations'));expect(response.cookies.get('session-a')?.value).toBe('fresh');expect(response.cookies.get('session-b')?.value).toBe('chunk');expect(response.headers.get('x-middleware-request-cookie')).toContain('session-a=fresh');expect(response.headers.get('cache-control')).toBe('private, no-store');expect(response.headers.get('pragma')).toBe('no-cache');expect(response.headers.get('expires')).toBe('0')})
})
