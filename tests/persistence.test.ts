import {describe,it,expect} from 'vitest'
import {saveDraft,readDraft,clearWorkspace,removeDraft,resumePath,sensitiveField,workspaceKey,type StorageLike} from '../src/lib/drafts'
import {safeNext,loginLocation} from '../src/lib/navigation'
function memory():StorageLike{const values=new Map<string,string>();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value)},removeItem:key=>{values.delete(key)},get length(){return values.size},key:index=>[...values.keys()][index]??null}}
const strings=(value:unknown):value is Record<string,string>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.values(value).every(v=>typeof v==='string')
describe('workspace persistence',()=>{
 it('restores a draft after recreating its view',()=>{const store=memory();saveDraft(store,'u1','event:1','base',{name:'Prueba'},100);expect(readDraft(store,'u1','event:1','base',strings,101)).toEqual({name:'Prueba'})})
 it('isolates accounts and events',()=>{const store=memory();saveDraft(store,'u1','event:1','base',{name:'Privado'});expect(readDraft(store,'u2','event:1','base',strings)).toBeNull();expect(readDraft(store,'u1','event:2','base',strings)).toBeNull()})
 it('does not restore drafts over changed server data',()=>{const store=memory();saveDraft(store,'u1','config','before',{name:'Viejo'});expect(readDraft(store,'u1','config','after',strings)).toBeNull()})
 it('expires old drafts',()=>{const store=memory();saveDraft(store,'u1','event','base',{name:'Viejo'},0);expect(readDraft(store,'u1','event','base',strings,8*86400000)).toBeNull()})
 it('ignores malformed storage',()=>{const store=memory();store.setItem(workspaceKey('u1','event'),'{bad');expect(readDraft(store,'u1','event','base',strings)).toBeNull()})
 it('validates data before restoring',()=>{const store=memory();saveDraft(store,'u1','event','base',{name:12});expect(readDraft(store,'u1','event','base',strings)).toBeNull()})
 it('clears only this account at signout',()=>{const store=memory();saveDraft(store,'u1','a','base',{name:'uno'});saveDraft(store,'u2','a','base',{name:'dos'});store.setItem('another-app','keep');clearWorkspace(store,'u1');expect(store.getItem(workspaceKey('u1','a'))).toBeNull();expect(store.getItem(workspaceKey('u2','a'))).not.toBeNull();expect(store.getItem('another-app')).toBe('keep')})
 it('clears a confirmed draft only',()=>{const store=memory();saveDraft(store,'u1','a','base',{name:'uno'});saveDraft(store,'u1','b','base',{name:'dos'});removeDraft(store,'u1','a');expect(readDraft(store,'u1','a','base',strings)).toBeNull();expect(readDraft(store,'u1','b','base',strings)).toEqual({name:'dos'})})
 it('handles storage being unavailable',()=>{const store:StorageLike={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};expect(saveDraft(store,'u1','a','base',{})).toBe(false);expect(readDraft(store,'u1','a','base',strings)).toBeNull()})
 it.each(['password','DEVICE_TOKEN','qr_token','credential','SUPABASE_SERVICE_ROLE_SECRET'])('excludes sensitive input %s',name=>expect(sensitiveField(name)).toBe(true))
 it('retains the exact route and query during sign-in',()=>{const path='/organizer/events/abc/registrations?status=APPROVED';expect(new URL('http://local'+loginLocation(path)).searchParams.get('next')).toBe(path)})
 it('keeps profile completion return path',()=>{const path='/profile?next='+encodeURIComponent('/app/registrations/abc/race');expect(safeNext(path)).toBe(path)})
 it.each(['/organizer/../../logout','//outside.test','/app/%5coutside','/profile/other'])('rejects invalid destination %s',path=>expect(safeNext(path)).toBe('/app/registrations'))
 it('resumes only an internal location for this account',()=>{const store=memory();store.setItem(workspaceKey('u1','last-page'),'/organizer/events/e/live?map=1');expect(resumePath(store,'u1','/app/registrations')).toBe('/organizer/events/e/live?map=1');expect(resumePath(store,'u2','/app/registrations')).toBe('/app/registrations')})
})

