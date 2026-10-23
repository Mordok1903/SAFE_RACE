import { createClient } from 'npm:@supabase/supabase-js@2.117.2'
import { handleDeviceRequest } from '../_shared/device-handler.ts'
const url=Deno.env.get('SUPABASE_URL')
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null
Deno.serve((request: Request)=>handleDeviceRequest(request,client))

