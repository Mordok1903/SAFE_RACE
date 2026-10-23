import {writeFile} from 'node:fs/promises'
const origin=process.env.SAFE_RACE_TEST_ORIGIN||'http://127.0.0.1:3000'
const paths=['/organizer/events/check/registrations?status=APPROVED','/app/registrations/check/race?from=reload','/profile?next=%2Forganizer%2Fevents']
const results=[]
for(const path of paths){
 try{const response=await fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(30000),headers:{'x-safe-race-path':'/logout'}})
 const location=new URL(response.headers.get('location')||'/',origin)
 const passed=[303,307].includes(response.status)&&location.origin===origin&&location.pathname==='/login'&&location.searchParams.get('next')===path
 results.push({path,status:response.status,location:location.pathname+location.search,passed})
 }catch(error){results.push({path,passed:false,error:error instanceof Error?error.message:String(error)})}
}
await writeFile(new URL('./routing-http-results.json',import.meta.url),JSON.stringify({date:new Date().toISOString(),origin,authenticated:false,results},null,2)+'\n')
console.log(JSON.stringify(results,null,2))
if(results.some(result=>!result.passed))process.exitCode=1
