import {loadEnvConfig} from '@next/env'
import {createAdminClient} from '../src/lib/supabase/admin'
import {evaluateEvent} from '../src/lib/alerts/service'
loadEnvConfig(process.cwd())
const args=process.argv.slice(2),once=args.includes('--once'),eventIndex=args.indexOf('--event-id'),intervalIndex=args.indexOf('--interval')
const eventId=eventIndex>=0?args[eventIndex+1]:null,seconds=intervalIndex>=0?Number(args[intervalIndex+1]):15
if(!Number.isInteger(seconds)||seconds<1||seconds>3600)throw new Error('Intervalo inválido (1–3600 segundos)')
const db=createAdminClient()
async function tick(){const events=eventId?{data:[{id:eventId}],error:null}:await db.from('events').select('id').eq('status','ACTIVE');if(events.error)throw new Error(events.error.message)
 for(const event of events.data||[])console.log(new Date().toISOString(),event.id,await evaluateEvent(db,event.id))
}
async function main(){do{try{await tick()}catch(error){console.error(error instanceof Error?error.message:'Error de evaluación');if(once){process.exitCode=1;return}}if(!once)await new Promise(resolve=>setTimeout(resolve,seconds*1000))}while(!once)}
void main()
