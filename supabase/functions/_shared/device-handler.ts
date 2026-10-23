export interface RpcGateway {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>
}
export type Telemetry = {
  sample_id: string; fix_valid: boolean; captured_at?: string; latitude?: number; longitude?: number;
  accuracy_meters?: number | null; hdop?: number | null; satellites?: number | null; fix_quality?: number | null;
  speed_mps?: number | null; heading?: number | null; firmware_version?: string
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const fields = new Set(['sample_id','fix_valid','captured_at','latitude','longitude','accuracy_meters','hdop','satellites','fix_quality','speed_mps','heading','firmware_version'])
function object(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value) }
export function parseTelemetry(value: unknown): Telemetry {
  if (!object(value) || Object.keys(value).some(k => !fields.has(k))) throw Error('Campos no permitidos')
  if (typeof value.sample_id !== 'string' || !UUID.test(value.sample_id) || typeof value.fix_valid !== 'boolean') throw Error('Muestra o fix inválido')
  if (value.firmware_version !== undefined && (typeof value.firmware_version !== 'string' || value.firmware_version.length > 50)) throw Error('Versión inválida')
  const ranges: Record<string, [number, number, boolean?]> = {
    latitude: [-90,90], longitude: [-180,180], accuracy_meters: [0.01,100000],
    hdop: [0.01,99.99], satellites: [0,99,true], fix_quality: [0,8,true], speed_mps: [0,1000], heading: [0,359.999999],
  }
  for (const [key,[min,max,integer]] of Object.entries(ranges)) {
    const v=value[key]
    if (v!==undefined && v!==null && (typeof v!=='number' || !Number.isFinite(v) || v<min || v>max || (integer && !Number.isInteger(v)))) throw Error('Valor inválido: '+key)
  }
  if (value.captured_at !== undefined && (typeof value.captured_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:\d{2})$/.test(value.captured_at) || !Number.isFinite(Date.parse(value.captured_at)))) throw Error('Fecha UTC inválida')
  if (value.fix_valid && (typeof value.latitude!=='number' || typeof value.longitude!=='number' || typeof value.captured_at!=='string' || typeof value.fix_quality!=='number' || value.fix_quality<1)) throw Error('El fix requiere fecha, coordenadas y calidad')
  return value as Telemetry
}
export async function tokenHash(token: string) {
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
function json(value: unknown,status=200,headers: Record<string,string>={}) {
  return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...headers}})
}
async function limitedJson(request: Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw Error('CONTENT_TYPE')
  const reader=request.body?.getReader()
  if (!reader) throw Error('EMPTY_BODY')
  let total=0, text=''
  const decoder=new TextDecoder()
  try {
    for (;;) {
      const {done,value}=await reader.read()
      if (done) break
      total+=value.byteLength
      if (total>8192) { await reader.cancel(); throw Error('BODY_TOO_LARGE') }
      text+=decoder.decode(value,{stream:true})
    }
    text+=decoder.decode()
    return JSON.parse(text) as unknown
  } finally { reader.releaseLock() }
}
export async function handleDeviceRequest(request: Request, client: RpcGateway | null): Promise<Response> {
  if (request.method==='GET') return json({service:'safe-race-device-positions',version:1})
  if (request.method!=='POST') return json({error:'METHOD_NOT_ALLOWED'},405,{Allow:'GET, POST'})
  const authorization=request.headers.get('authorization') || ''
  if (!/^Bearer sr_[0-9a-f]{64}$/.test(authorization)) return json({error:'DEVICE_UNAUTHORIZED'},401)
  if (!client) return json({error:'SERVICE_NOT_CONFIGURED'},503)
  let sample: Telemetry
  try { sample=parseTelemetry(await limitedJson(request)) } catch (err) {
    const message=err instanceof Error?err.message:'INVALID_SAMPLE'
    return json({error:message==='BODY_TOO_LARGE'?'BODY_TOO_LARGE':'INVALID_SAMPLE'},message==='BODY_TOO_LARGE'?413:400)
  }
  try {
    const {data,error}=await client.rpc('rpc_ingest_device',{p_token_hash:await tokenHash(authorization.slice(7)),p_sample:sample})
    if (error) {
      if (error.code==='42501') return json({error:'DEVICE_UNAUTHORIZED'},401)
      if (error.code==='P0002') return json({error:'RACE_NOT_ACTIVE',halt:true},409)
      if (error.code==='P0003') return json({error:'RATE_LIMITED'},429,{'Retry-After':'5'})
      if (['PGRST202','42P01','42703','42883'].includes(error.code || '')) return json({error:'SERVICE_NOT_CONFIGURED'},503)
      if (['22007','22P02','23514','P0001'].includes(error.code || '')) return json({error:'INVALID_SAMPLE'},422)
      return json({error:'INGEST_FAILED'},500)
    }
    if (!object(data) || data.accepted!==true) return json({error:'INGEST_FAILED'},500)
    return json(data,data.fix_valid===true && data.duplicate!==true?201:200)
  } catch { return json({error:'BACKEND_UNAVAILABLE'},503) }
}

