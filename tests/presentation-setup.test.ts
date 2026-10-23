import {describe,it,expect,vi,afterEach} from 'vitest'
import {validateWifi,validateDevice,parseSetupLine,DeviceSetupConnection,type SerialPortLike} from '../src/lib/device-setup'
import {toLimaInput,fromLimaInput,gpsQuality,label,dateTime} from '../src/lib/display'
const status={v:1,id:'request',ok:true,protocol:1,firmware:'saferace-s3-2.0.0',wifiConnected:false,ip:'',deviceConfigured:true,setupActive:false,setupSsid:'SafeRace-TEST',networks:[{ssid:'Red personal',hasPassword:true}]}
describe('Configuración privada de redes',()=>{
 it('conserva nombre exacto y espacios sin normalizar',()=>expect(validateWifi([{ssid:' Red-2.4 ',password:'ejemplo123'}])[0].ssid).toBe(' Red-2.4 '))
 it('mantiene una clave anterior solo para el mismo nombre conocido',()=>expect(validateWifi([{ssid:'Red',password:'',keepPassword:true}],['Red'])).toEqual([{ssid:'Red',keepPassword:true}]))
 it('rechaza conservar clave para una red nueva',()=>expect(()=>validateWifi([{ssid:'Otra',password:'',keepPassword:true}],['Red'])).toThrow())
 it('rechaza claves breves',()=>expect(()=>validateWifi([{ssid:'Red',password:'corta'}])).toThrow())
 it('rechaza nombres duplicados',()=>expect(()=>validateWifi([{ssid:'Red',password:'ejemplo123'},{ssid:'Red',password:'otraClave9'}])).toThrow())
 it('no acepta listas vacías ni más de cinco',()=>{expect(()=>validateWifi([])).toThrow();expect(()=>validateWifi(Array.from({length:6},(_,i)=>({ssid:'Red'+i,password:'ejemplo123'})))).toThrow()})
 it('mide el nombre y la clave en bytes UTF-8',()=>{expect(()=>validateWifi([{ssid:'á'.repeat(16),password:'ejemplo123'}])).toThrow();expect(()=>validateWifi([{ssid:'Red',password:'á'.repeat(32)}])).toThrow()})
 it('rechaza controles en nombres y claves',()=>{expect(()=>validateWifi([{ssid:'Red\n',password:'ejemplo123'}])).toThrow();expect(()=>validateWifi([{ssid:'Red',password:'ejemplo\n123'}])).toThrow()})
})
describe('Vinculación al receptor',()=>{
 const token='sr_'+'a'.repeat(64),url='https://example.supabase.co/functions/v1/device-positions'
 it('acepta una credencial y su receptor HTTPS',()=>expect(validateDevice(token,url)).toEqual({token,endpoint:url}))
 it.each(['http://example.supabase.co/functions/v1/device-positions','https://evil.example/functions/v1/device-positions',url+'?token=x',url+'#fragment','https://user@example.supabase.co/functions/v1/device-positions','https://example.supabase.co:444/functions/v1/device-positions'])('rechaza un destino fuera del receptor autorizado: %s',endpoint=>expect(()=>validateDevice(token,endpoint)).toThrow())
 it('rechaza una credencial incompleta',()=>expect(()=>validateDevice('sr_123',url)).toThrow())
})
describe('Protocolo USB',()=>{
 afterEach(()=>vi.useRealTimers())
 it('ignora registros GPS y JSON sin trama',()=>{expect(parseSetupLine('GPS: buscando posición')).toBeNull();expect(parseSetupLine(JSON.stringify(status))).toBeNull()})
 it('recupera una trama después de otro mensaje',()=>expect(parseSetupLine('GPS\r SR_CFG '+JSON.stringify(status))).toEqual(status))
 it('ignora JSON incompleto y protocolos desconocidos',()=>{expect(parseSetupLine('SR_CFG {')).toBeNull();expect(parseSetupLine('SR_CFG '+JSON.stringify({...status,protocol:2}))).toBeNull()})
 it('rechaza formas inválidas del estado y redes',()=>{expect(parseSetupLine('SR_CFG '+JSON.stringify({...status,wifiConnected:'true'}))).toBeNull();expect(parseSetupLine('SR_CFG '+JSON.stringify({...status,networks:[{ssid:'Red'}]}))).toBeNull()})
 it('preserva el rechazo real de una operación',()=>expect(parseSetupLine('SR_CFG '+JSON.stringify({v:1,id:'r',ok:false,error:'Sin memoria'}))?.error).toBe('Sin memoria'))
 it('correlaciona respuestas fragmentadas y libera el puerto',async()=>{
  vi.useFakeTimers();let controller:ReadableStreamDefaultController<Uint8Array>
  const readable=new ReadableStream<Uint8Array>({start(c){controller=c}}),closed=vi.fn(),decoder=new TextDecoder(),encoder=new TextEncoder()
  const port:SerialPortLike={readable,writable:new WritableStream({write(chunk){const request=JSON.parse(decoder.decode(chunk).slice(7));const reply='GPS: mensaje normal\nSR_CFG '+JSON.stringify({...status,id:request.id})+'\n';controller.enqueue(encoder.encode(reply.slice(0,25)));controller.enqueue(encoder.encode(reply.slice(25)))}}),open:vi.fn(async()=>{}),close:closed,setSignals:vi.fn(async()=>{})}
  const connection=new DeviceSetupConnection(),pending=connection.connect({requestPort:async()=>port});await vi.advanceTimersByTimeAsync(1301)
  expect((await pending).firmware).toBe(status.firmware);await connection.disconnect();expect(closed).toHaveBeenCalledOnce()
 })
})
describe('Información presentada',()=>{
 it('interpreta y muestra fechas en Perú sin depender de la zona de la PC',()=>{expect(fromLimaInput('2026-10-23T09:30')).toBe('2026-10-23T14:30:00.000Z');expect(toLimaInput('2026-10-23T14:30:00Z')).toBe('2026-10-23T09:30')})
 it('distingue incertidumbre desconocida, alta y moderada',()=>{expect(gpsQuality(null).text).toBe('Calidad sin determinar');expect(gpsQuality(52.47,50).tone).toBe('warning');expect(gpsQuality(12).tone).toBe('info');expect(gpsQuality(5).tone).toBe('good')})
 it('no usa cero como valor GPS válido',()=>expect(gpsQuality(0).tone).toBe('warning'))
 it('traduce los estados y maneja fechas ausentes',()=>{expect(label('RACING')).toBe('En carrera');expect(dateTime(null)).toBe('Sin registro')})
})
