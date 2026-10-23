import {describe,it,expect} from 'vitest'
import {evaluateRacerAlerts,DEFAULT_ALERT_CONFIG,usableGeometry} from '../src/lib/alerts/engine'
import type {GpsSample,RacerEvaluationData} from '../src/lib/alerts/types'
const now=new Date('2026-10-22T15:00:00Z')
const sample=(seconds:number):GpsSample=>({latitude:0,longitude:0,source:'ESP32',accuracy_meters:null,hdop:1.3,satellites:8,fix_quality:1,device_timestamp:new Date(now.getTime()-seconds*1000).toISOString(),received_at:new Date(now.getTime()-seconds*1000).toISOString()})
const racer=(positions:GpsSample[]):RacerEvaluationData=>({registration_id:'r',participant_code:'P1',race_status:'RACING',start_at:new Date(now.getTime()-600000).toISOString(),existing_alerts:[],positions})
describe('hardware quality',()=>{
 it('HDOP alone is never interpreted as metric accuracy',()=>expect(usableGeometry(sample(0))).toBe(false))
 it('fresh qualified hardware fix prevents NO_GPS',()=>expect(evaluateRacerAlerts([racer([sample(0)])],[],DEFAULT_ALERT_CONFIG,now).alertsToCreate).toEqual([]))
 it('poor hardware quality does not reset NO_GPS',()=>expect(evaluateRacerAlerts([racer([{...sample(0),hdop:20}])],[],DEFAULT_ALERT_CONFIG,now).alertsToCreate.map(a=>a.type)).toContain('NO_GPS'))
 it('unknown accuracy does not produce geometric alerts',()=>{const positions=Array.from({length:20},(_,i)=>sample(190-i*10));expect(evaluateRacerAlerts([racer(positions)],[[0.02,0],[0.02,0.1]],DEFAULT_ALERT_CONFIG,now).alertsToCreate).toEqual([])})
 it('current speed rules out stationary classification',()=>{const positions=Array.from({length:20},(_,i)=>({...sample(190-i*10),accuracy_meters:2,speed_mps:3}));expect(evaluateRacerAlerts([racer(positions)],[],DEFAULT_ALERT_CONFIG,now).alertsToCreate.map(a=>a.type)).not.toContain('STATIONARY')})
 it('stale replay never refreshes usable location',()=>{const p={...sample(600),received_at:now.toISOString()};expect(evaluateRacerAlerts([racer([p])],[],DEFAULT_ALERT_CONFIG,now).alertsToCreate.map(a=>a.type)).toContain('NO_GPS')})
})

