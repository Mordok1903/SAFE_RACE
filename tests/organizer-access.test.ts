import {describe,expect,it,vi} from 'vitest'

const state=vi.hoisted(()=>({user:{id:'runner'},members:[] as {organization_id:string}[],event:null as null|{organization_id:string}}))
vi.mock('next/navigation',()=>({
 redirect:(path:string)=>{throw new Error('REDIRECT:'+path)},
 notFound:()=>{throw new Error('NOT_FOUND')},
}))
vi.mock('@/lib/session',()=>({
 requireSession:async()=>({user:state.user,db:{from:(table:string)=>({select:()=>({
  eq:()=>table==='events'?{maybeSingle:async()=>({data:state.event,error:null})}:
   {eq:()=>({maybeSingle:async()=>({data:state.members[0]||null,error:null})}),then:(resolve:(value:unknown)=>unknown)=>resolve({data:state.members,error:null})},
 })})}}),
 currentPath:async()=>'/organizer/events',
}))

import OrganizerLayout from '@/app/organizer/layout'
import {eventAccess} from '@/lib/event-access'

describe('organizer access',()=>{
 it('redirects a runner without memberships to their registrations',async()=>{
  state.members=[]
  await expect(OrganizerLayout({children:null})).rejects.toThrow('REDIRECT:/app/registrations')
 })
 it('does not show a different organization event to a runner',async()=>{
  state.members=[];state.event={organization_id:'other'}
  await expect(eventAccess('event-id')).rejects.toThrow('NOT_FOUND')
 })
 it('allows an authorized organization member to reach the organizer shell',async()=>{
  state.members=[{organization_id:'own'}]
  await expect(OrganizerLayout({children:null})).resolves.toBeTruthy()
 })
})
