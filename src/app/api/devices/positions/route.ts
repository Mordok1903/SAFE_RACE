import { handleDeviceRequest } from '../../../../../supabase/functions/_shared/device-handler'
import { createAdminClient } from '@/lib/supabase/admin'
export const runtime='nodejs'
export async function GET(request: Request) { return handleDeviceRequest(request,null) }
export async function POST(request: Request) {
 let client=null
 try { client=createAdminClient() } catch { /* Respond with a setup status. */ }
 return handleDeviceRequest(request,client)
}

