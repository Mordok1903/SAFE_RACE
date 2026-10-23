import * as turf from '@turf/turf'
import { AlertConfig, DetectedAlert, GpsSample, RacerEvaluationData, EvaluationResult } from './types'

export const DEFAULT_ALERT_CONFIG: Required<AlertConfig> = {
  route_tolerance_meters: 50, deviation_time_seconds: 60, stationary_time_seconds: 120,
  no_gps_time_seconds: 300, stationary_radius_meters: 10, max_sample_gap_seconds: 30,
  max_usable_accuracy_meters: 50, max_old_sample_age_seconds: 60,
}
function captured(p: GpsSample) { return Date.parse(p.device_timestamp) }
function received(p: GpsSample) { return Date.parse(p.received_at || p.device_timestamp) }
export function usableGeometry(p: GpsSample, maxAccuracy = 50) {
  return Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90 &&
    Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180 &&
    typeof p.accuracy_meters === 'number' && Number.isFinite(p.accuracy_meters) &&
    p.accuracy_meters > 0 && p.accuracy_meters <= maxAccuracy
}
function usableSignal(p: GpsSample, cfg: Required<AlertConfig>) {
  // A hardware fix proves reception; HDOP is never converted to metres.
  return usableGeometry(p, cfg.max_usable_accuracy_meters) ||
    (p.source === 'ESP32' && (p.fix_quality ?? 0) > 0 &&
      (p.satellites ?? 0) >= 4 && typeof p.hdop === 'number' && p.hdop > 0 && p.hdop <= 2.5)
}
function resolvedAt(r: RacerEvaluationData, type: DetectedAlert['type']) {
  return Math.max(0, ...r.existing_alerts.filter(a => a.type === type && a.status === 'RESOLVED')
    .map(a => Date.parse(a.resolved_at || '')).filter(Number.isFinite))
}
function detected(r: RacerEvaluationData, type: DetectedAlert['type'], title: string, details: string, p?: GpsSample): DetectedAlert {
  return { registration_id: r.registration_id, type, severity: 'HIGH', title, details,
    latitude: p?.latitude ?? null, longitude: p?.longitude ?? null }
}
export function evaluateRacerAlerts(
  racers: RacerEvaluationData[], routePoints: [number, number][],
  config: AlertConfig = DEFAULT_ALERT_CONFIG, currentTime = new Date()
): EvaluationResult {
  const cfg = { ...DEFAULT_ALERT_CONFIG, ...config }
  const now = currentTime.getTime()
  const route = routePoints.length >= 2 ? turf.lineString(routePoints) : null
  const result: EvaluationResult = { evaluatedRacersCount: 0, alertsToCreate: [] }
  for (const r of racers) {
    if (r.race_status !== 'RACING') continue
    result.evaluatedRacersCount++
    const start = Date.parse(r.start_at || '')
    const positions = r.positions.filter(p =>
      Number.isFinite(captured(p)) && Number.isFinite(received(p)) &&
      captured(p) <= now + 30000 && received(p) <= now + 30000 &&
      captured(p) <= received(p) + 30000 &&
      received(p) - captured(p) <= cfg.max_old_sample_age_seconds * 1000 &&
      (!Number.isFinite(start) || captured(p) >= start)
    ).sort((a, b) => captured(a) - captured(b))
    const active = (type: DetectedAlert['type']) => r.existing_alerts.some(a =>
      a.type === type && ['CREATED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS'].includes(a.status))
    if (!active('NO_GPS')) {
      const good = positions.filter(p => usableSignal(p, cfg))
      const latest = good.reduce<GpsSample | undefined>((best, p) => !best || received(p) > received(best) ? p : best, undefined)
      const baseline = Math.max(Number.isFinite(start) ? start : now,
        latest ? Math.min(now, received(latest)) : 0, resolvedAt(r, 'NO_GPS'))
      if (now - baseline >= cfg.no_gps_time_seconds * 1000) result.alertsToCreate.push(
        detected(r, 'NO_GPS', latest ? 'Pérdida de señal GPS' : 'Sin señal GPS desde la partida',
          'Sin ubicación utilizable durante ' + Math.floor((now - baseline) / 1000) + ' s.', latest))
    }
    const last = positions.at(-1)
    if (!last || now - captured(last) > cfg.max_old_sample_age_seconds * 1000) continue
    if (route && !active('DEVIATION')) {
      let first: number | null = null
      let lastOutside: GpsSample | undefined
      let maxDistance = 0
      for (const p of positions.filter(p => captured(p) > resolvedAt(r, 'DEVIATION'))) {
        if (lastOutside && captured(p) - captured(lastOutside) > cfg.max_sample_gap_seconds * 1000) {
          first = null; lastOutside = undefined; maxDistance = 0
        }
        if (!usableGeometry(p, cfg.max_usable_accuracy_meters)) continue
        const distance = turf.pointToLineDistance(turf.point([p.longitude, p.latitude]), route, { units: 'meters' })
        const accuracy = p.accuracy_meters!
        if (distance + accuracy <= cfg.route_tolerance_meters) {
          first = null; lastOutside = undefined; maxDistance = 0
        } else if (distance - accuracy > cfg.route_tolerance_meters) {
          if (first === null) first = captured(p)
          lastOutside = p; maxDistance = Math.max(maxDistance, distance)
        }
      }
      // Decide after consuming the complete sequence, including recovery.
      if (first !== null && lastOutside &&
          now - captured(lastOutside) <= cfg.max_sample_gap_seconds * 1000 &&
          captured(lastOutside) - first >= cfg.deviation_time_seconds * 1000) result.alertsToCreate.push(
        detected(r, 'DEVIATION', 'Desvío confirmado de ruta',
          'Desvío sostenido de ' + Math.round(maxDistance) + ' m.', lastOutside))
    }
    if (!active('STATIONARY')) {
      const eligible = positions.filter(p => captured(p) > resolvedAt(r, 'STATIONARY'))
      const anchor = eligible.at(-1)
      if (!anchor || (anchor.speed_mps ?? 0)>1 || !usableGeometry(anchor, Math.min(cfg.max_usable_accuracy_meters, cfg.stationary_radius_meters))) continue
      let first = captured(anchor), count = 1, previous = anchor
      for (let i = eligible.length - 2; i >= 0; i--) {
        const p = eligible[i]
        if ((p.speed_mps ?? 0)>1 || !usableGeometry(p, Math.min(cfg.max_usable_accuracy_meters, cfg.stationary_radius_meters)) ||
            captured(previous) - captured(p) > cfg.max_sample_gap_seconds * 1000) break
        const distance = turf.distance(turf.point([anchor.longitude, anchor.latitude]),
          turf.point([p.longitude, p.latitude]), { units: 'meters' })
        if (Math.max(0, distance - anchor.accuracy_meters! - p.accuracy_meters!) > cfg.stationary_radius_meters) break
        first = captured(p); count++; previous = p
      }
      if (count >= 3 && captured(anchor) - first >= cfg.stationary_time_seconds * 1000) result.alertsToCreate.push(
        detected(r, 'STATIONARY', 'Corredor estacionario',
          'Sin avance confirmado durante ' + Math.floor((captured(anchor) - first) / 1000) + ' s; ' + count + ' muestras.', anchor))
    }
  }
  return result
}
