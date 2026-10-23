import { describe, expect, it } from 'vitest'
import { evaluateRacerAlerts, DEFAULT_ALERT_CONFIG } from '../src/lib/alerts/engine'
import type { GpsSample, RacerEvaluationData } from '../src/lib/alerts/types'

const base = Date.parse('2026-10-21T10:00:00Z')
const ts = (s: number) => new Date(base + s * 1000).toISOString()
const route: [number, number][] = [[-77.07, -12], [-77.04, -12]]
const pos = (s: number, outside = false, received = s, accuracy = 5): GpsSample => ({
  latitude: outside ? -12.002 : -12,
  longitude: -77.065,
  accuracy_meters: accuracy,
  device_timestamp: ts(s),
  received_at: ts(received),
})
const racer = (positions: GpsSample[], extra: Partial<RacerEvaluationData> = {}): RacerEvaluationData => ({
  registration_id: 'audit-racer', participant_code: 'AUDIT', start_at: ts(0),
  race_status: 'RACING', positions, existing_alerts: [], ...extra,
})
const evaluate = (r: RacerEvaluationData, now: number) =>
  evaluateRacerAlerts([r], route, DEFAULT_ALERT_CONFIG, new Date(ts(now))).alertsToCreate

describe('Auditoria independiente: casos de aceptacion omitidos', () => {
  it('T22: una muestra antigua reenviada no elimina NO_GPS', () => {
    const alerts = evaluate(racer([pos(0, false, 400)]), 400)
    expect(alerts.some(a => a.type === 'NO_GPS')).toBe(true)
  })
  it('T26: resolver NO_GPS no lo recrea inmediatamente sin nuevos datos', () => {
    const alerts = evaluate(racer([], { existing_alerts: [{ id: 'resolved', type: 'NO_GPS',
      status: 'RESOLVED', created_at: ts(300), resolved_at: ts(399) }] }), 400)
    expect(alerts.some(a => a.type === 'NO_GPS')).toBe(false)
  })
  it('T20: un tramo historico exterior no confirma un desvio despues del regreso', () => {
    const positions = [...Array.from({ length: 8 }, (_, i) => pos(i * 10, true)), pos(80)]
    const alerts = evaluate(racer(positions), 85)
    expect(alerts.some(a => a.type === 'DEVIATION')).toBe(false)
  })
  it('T21: una detencion historica no declara quieto a quien ya avanzo', () => {
    const positions = [...Array.from({ length: 14 }, (_, i) => pos(i * 10)),
      { ...pos(140), longitude: -77.06 }]
    const alerts = evaluate(racer(positions), 145)
    expect(alerts.some(a => a.type === 'STATIONARY')).toBe(false)
  })
  it('T20: las muestras viejas no confirman un desvio actual tras silencio', () => {
    const positions = Array.from({ length: 8 }, (_, i) => pos(i * 10, true))
    const alerts = evaluate(racer(positions), 1000)
    expect(alerts.some(a => a.type === 'DEVIATION')).toBe(false)
  })
  it('T22: una posicion inutilizable no reinicia el reloj de GPS valido', () => {
    const alerts = evaluate(racer([pos(0), pos(400, false, 400, 200)]), 400)
    expect(alerts.some(a => a.type === 'NO_GPS')).toBe(true)
  })
})
