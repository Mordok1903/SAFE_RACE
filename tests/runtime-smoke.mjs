import {writeFileSync} from 'node:fs'
const base=process.env.SAFE_RACE_SMOKE_URL||'http://127.0.0.1:3017'
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw new Error('Solo se admite un servidor local de pruebas')
const rows=[]
async function check(path,status,body,location){
 const response=await fetch(base+path,{method:body===undefined?'GET':'POST',redirect:'manual',signal:AbortSignal.timeout(30000),headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})
 const receivedLocation=response.headers.get('location')
 const passed=response.status===status&&(!location||!!receivedLocation?.startsWith(location))
 rows.push({path,method:body===undefined?'GET':'POST',expected:status,status:response.status,location:receivedLocation,passed})
 console.log((passed?'PASS ':'FAIL ')+path+' '+response.status)
}
for(const path of ['/','/login','/register','/forgot-password','/reset-password','/profile'])await check(path,200)
await check('/organizer/events',307,undefined,'/login')
await check('/app/registrations',307,undefined,'/login')
await check('/api/devices/positions',200)
await check('/api/devices/positions',401,{})
await check('/api/alerts/evaluate',401,{event_id:'e767c23d-740d-49a2-ba90-c5c7af043d6e'})
await check('/api/demo/position',403,{})
await check('/race/maraton-demo',200)
await check('/auth/callback?next=%2F%2Fevil.test',307)
const callback=rows.at(-1),redirect=new URL(callback.location,base)
callback.passed=callback.passed&&['127.0.0.1','localhost'].includes(redirect.hostname)&&redirect.port===new URL(base).port&&redirect.pathname==='/auth/auth-code-error'
writeFileSync(new URL('./runtime-results.json',import.meta.url),JSON.stringify({checkedAt:new Date().toISOString(),base,tests:rows},null,2))
if(rows.some(r=>!r.passed))process.exitCode=1

