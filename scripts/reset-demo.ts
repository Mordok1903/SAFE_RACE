import {loadEnvConfig} from '@next/env'
import {createAdminClient} from '../src/lib/supabase/admin'
loadEnvConfig(process.cwd())
async function main(){
 const args=process.argv.slice(2),value=(flag:string)=>args[args.indexOf(flag)+1],event=value('--event-id'),execute=args.includes('--execute')
 if(!args.includes('--event-id')||!/^[0-9a-f-]{36}$/i.test(event||''))throw new Error('Indica --event-id UUID. La operación predeterminada es una previsualización.')
 if(process.env.ENABLE_DEMO!=='true')throw new Error('El entorno debe habilitar ENABLE_DEMO=true')
 const confirmation=args.includes('--confirm')?value('--confirm'):null
 if(execute&&confirmation!==event)throw new Error('Para ejecutar añade --execute --confirm UUID_DEL_EVENTO')
 const {data,error}=await createAdminClient().rpc('rpc_reset_demo',{p_event:event,p_execute:execute,p_confirm:confirmation})
 if(error)throw new Error(error.message)
 console.log(execute?'Reinicio confirmado.':'Previsualización sin cambios.',data)
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
