import type {SupabaseClient} from '@supabase/supabase-js'
import {evaluateRacerAlerts} from './engine'
import type {AlertConfig,ExistingAlert,GpsSample,RacerEvaluationData} from './types'
export async function evaluateEvent(db:SupabaseClient,eventId:string,now=new Date()){
 const {data:event,error}=await db.from('events').select('*').eq('id',eventId).single()
 if(error)throw new Error(error.message)
 if(event.status!=='ACTIVE')return {evaluated:0,alertsCreated:0,skipped:'Evento no activo'}
 const config:AlertConfig={route_tolerance_meters:event.route_tolerance_meters,deviation_time_seconds:event.deviation_time_seconds,stationary_time_seconds:event.stationary_time_seconds,no_gps_time_seconds:event.no_gps_time_seconds,stationary_radius_meters:event.stationary_radius_meters,max_sample_gap_seconds:event.max_sample_gap_seconds,max_usable_accuracy_meters:event.max_usable_accuracy_meters,max_old_sample_age_seconds:event.max_old_sample_age_seconds}
 const {data:route,error:routeError}=await db.from('event_routes').select('id').eq('event_id',eventId).eq('is_active',true).maybeSingle()
 if(routeError)throw new Error(routeError.message)
 const points=route?await db.from('route_points').select('latitude,longitude').eq('route_id',route.id).order('sequence'):{data:[],error:null}
 if(points.error)throw new Error(points.error.message)
 const coordinates:[number,number][]=(points.data||[]).map(p=>[p.longitude,p.latitude])
 const {data:racers,error:racersError}=await db.from('registrations').select('id,participant_code,start_at,race_status').eq('event_id',eventId).eq('registration_status','APPROVED').eq('race_status','RACING')
 if(racersError)throw new Error(racersError.message)
 let alertsCreated=0
 for(const racer of racers||[]){
  const horizon=Math.max(config.deviation_time_seconds,config.stationary_time_seconds,config.no_gps_time_seconds)+Math.max(config.max_sample_gap_seconds||30,config.max_old_sample_age_seconds||60)+60
  const from=new Date(now.getTime()-horizon*1000).toISOString()
  // Window includes every sample (not just 50); paginate to avoid PostgREST row limits.
  const positions:GpsSample[]=[]
  for(let offset=0;;offset+=1000){const page=await db.from('gps_positions').select('latitude,longitude,accuracy_meters,speed_mps,heading,device_timestamp,received_at,source,hdop,satellites,fix_quality').eq('registration_id',racer.id).gte('received_at',from).order('device_timestamp').order('id').range(offset,offset+999);if(page.error)throw new Error(page.error.message);positions.push(...page.data as GpsSample[]);if(page.data.length<1000)break}
  const incidents=await db.from('alerts').select('id,type,status,created_at,resolved_at').eq('registration_id',racer.id)
  if(incidents.error)throw new Error(incidents.error.message)
  const input:RacerEvaluationData={registration_id:racer.id,participant_code:racer.participant_code,start_at:racer.start_at,race_status:racer.race_status,positions,existing_alerts:incidents.data as ExistingAlert[]}
  const result=evaluateRacerAlerts([input],coordinates,config,now)
  for(const alert of result.alertsToCreate){const saved=await db.rpc('rpc_persist_detected_alert',{p_event:eventId,p_registration:racer.id,p_alert:alert,p_evaluated_at:now.toISOString()});if(saved.error)throw new Error(saved.error.message);if(saved.data===true)alertsCreated++}
 }
 return {evaluated:racers?.length||0,alertsCreated}
}

