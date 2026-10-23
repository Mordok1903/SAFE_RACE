import {describe,it,expect,vi} from 'vitest'
import {handleDeviceRequest,parseTelemetry,tokenHash} from '../supabase/functions/_shared/device-handler'
import {safeNext,completeProfile,requestOrigin} from '../src/lib/navigation'
const token='sr_'+'a'.repeat(64)
const sample={sample_id:'12345678-1234-4234-8234-123456789abc',fix_valid:true,captured_at:'2026-10-22T15:00:00Z',latitude:0,longitude:0,fix_quality:1,satellites:8,hdop:1.3,accuracy_meters:null}
const request=(body:unknown=sample,auth='Bearer '+token)=>new Request('https://example.test',{method:'POST',headers:{authorization:auth,'content-type':'application/json'},body:JSON.stringify(body)})
describe('device ingress',()=>{
 it('accepts zero coordinates and preserves unknown accuracy',()=>expect(parseTelemetry(sample)).toEqual(sample))
 it.each([{...sample,event_id:'untrusted'},{...sample,latitude:91},{...sample,hdop:-1},{...sample,fix_quality:null},{...sample,captured_at:'yesterday'},{...sample,satellites:2.2},{...sample,accuracy_meters:'10'}])('rejects invalid fields %#',value=>expect(()=>parseTelemetry(value)).toThrow())
 it('accepts heartbeat without coordinates',()=>expect(parseTelemetry({sample_id:sample.sample_id,fix_valid:false}).fix_valid).toBe(false))
 it('hashes tokens consistently',async()=>expect(await tokenHash(token)).toMatch(/^[a-f0-9]{64}$/))
 it('denies missing token before database call',async()=>{const rpc=vi.fn();expect((await handleDeviceRequest(request(sample,''),{rpc})).status).toBe(401);expect(rpc).not.toHaveBeenCalled()})
 it('does not send raw token to database',async()=>{const rpc=vi.fn().mockResolvedValue({data:{accepted:true,fix_valid:true,id:1},error:null});expect((await handleDeviceRequest(request(),{rpc})).status).toBe(201);expect(rpc.mock.calls[0][1].p_token_hash).toBe(await tokenHash(token));expect(JSON.stringify(rpc.mock.calls)).not.toContain(token)})
 it('returns 200 for duplicate',async()=>{const rpc=vi.fn().mockResolvedValue({data:{accepted:true,fix_valid:true,duplicate:true,id:1},error:null});expect((await handleDeviceRequest(request(),{rpc})).status).toBe(200)})
 it.each([['42501',401],['P0002',409],['P0003',429],['PGRST202',503],['23514',422],['XX000',500]])('maps %s to %s',async(code,status)=>{const rpc=vi.fn().mockResolvedValue({data:null,error:{code,message:'private backend detail'}});const response=await handleDeviceRequest(request(),{rpc});expect(response.status).toBe(status);expect(await response.text()).not.toContain('private backend detail')})
 it('does not report success without an acknowledgement',async()=>{const rpc=vi.fn().mockResolvedValue({data:null,error:null});expect((await handleDeviceRequest(request(),{rpc})).status).toBe(500)})
 it('limits body length',async()=>{const rpc=vi.fn();expect((await handleDeviceRequest(request({padding:'a'.repeat(9000)}),{rpc})).status).toBe(413);expect(rpc).not.toHaveBeenCalled()})
 it('handles database outage',async()=>{const rpc=vi.fn().mockRejectedValue(new Error('network'));expect((await handleDeviceRequest(request(),{rpc})).status).toBe(503)})
 it('requires server configuration',async()=>expect((await handleDeviceRequest(request(),null)).status).toBe(503))
})
describe('navigation and profile',()=>{
 it('keeps local origin for authentication cookies',()=>expect(requestOrigin(new Request('http://localhost:3017/auth/callback',{headers:{host:'127.0.0.1:3017'}}))).toBe('http://127.0.0.1:3017'))
 it('ignores an external injected host',()=>expect(requestOrigin(new Request('http://localhost:3017/auth/callback',{headers:{host:'evil.test'}}))).toBe('http://localhost:3017'))
 it.each(['//evil.test','https://evil.test','/app/%5cevil','/race/%0aevil','/logout','/profile/other'])('rejects unsafe return %s',next=>expect(safeNext(next)).toBe('/app/registrations'))
 it('keeps public registration return',()=>expect(safeNext('/race/demo?invite=1')).toBe('/race/demo?invite=1'))
 it('requires emergency contact',()=>expect(completeProfile({first_name:'Juan',last_name:'Perez',document_number:'12345',emergency_contact_name:'Ana',emergency_contact_phone:'1'})).toBe(false))
})

