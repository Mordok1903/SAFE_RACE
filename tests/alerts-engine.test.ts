// SAFE RACE - Pruebas del motor de alertas (Vitest) T19-T26
import { describe, it, expect } from 'vitest'
import { evaluateRacerAlerts, DEFAULT_ALERT_CONFIG } from '../src/lib/alerts/engine'
import type { RacerEvaluationData, GpsSample, AlertConfig } from '../src/lib/alerts/types'

const ROUTE_POINTS: [number, number][] = [
  [-77.07, -12.0],
  [-77.06, -12.0],
  [-77.05, -12.0],
  [-77.04, -12.0],
]

const INTERIOR_POINT = { longitude: -77.065, latitude: -12.0 }
const EXTERIOR_POINT = { longitude: -77.065, latitude: -12.002 }

const BASE_TIME = new Date('2026-10-20T10:00:00Z')
const t = (offsetSeconds: number) =>
  new Date(BASE_TIME.getTime() + offsetSeconds * 1000)

function sample(lat: number, lon: number, offsetSeconds: number, accuracy: number | null = 5): GpsSample {
  const ts = t(offsetSeconds).toISOString()
  return { latitude: lat, longitude: lon, accuracy_meters: accuracy, device_timestamp: ts, received_at: ts }
}

function makeRacer(overrides?: Partial<RacerEvaluationData>): RacerEvaluationData {
  return {
    registration_id: 'reg-001',
    participant_code: 'P001',
    start_at: BASE_TIME.toISOString(),
    race_status: 'RACING',
    positions: [],
    existing_alerts: [],
    ...overrides,
  }
}

const CFG: Required<AlertConfig> = {
  ...DEFAULT_ALERT_CONFIG,
  deviation_time_seconds: 60,
  stationary_time_seconds: 120,
  no_gps_time_seconds: 300,
  stationary_radius_meters: 10,
  max_sample_gap_seconds: 30,
  max_usable_accuracy_meters: 50,
  max_old_sample_age_seconds: 60,
}

// ─── T19 ──────────────────────────────────────────────────────────────────────
describe('T19 - Desvio breve vs. sostenido', () => {
  it('desvio breve (<60s) NO genera DEVIATION', () => {
    const positions = [
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 0),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 20),
      sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude, 40),
    ]
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(70))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(0)
  })

  it('desvio sostenido (>=60s continuo) SI genera DEVIATION', () => {
    const positions = Array.from({ length: 8 }, (_, i) =>
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, i * 10))
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(80))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(1)
    expect(r.alertsToCreate[0].registration_id).toBe('reg-001')
  })
})

// ─── T20 ──────────────────────────────────────────────────────────────────────
describe('T20 - Mala precision y condiciones de no confirmacion', () => {
  it('muestras sin accuracy (null) no confirman desvio', () => {
    const positions = Array.from({ length: 8 }, (_, i) =>
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, i * 10, null))
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(80))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(0)
  })

  it('regreso claro a ruta reinicia secuencia de desvio', () => {
    const positions = [
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 0),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 10),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 20),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 30),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 40),
      sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude, 50),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 60),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 70),
    ]
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(80))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(0)
  })

  it('brecha de datos >30s entre exteriores reinicia secuencia', () => {
    const positions = [
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 0),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 10),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 50),
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 60),
    ]
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(70))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(0)
  })
})

// ─── T21 ──────────────────────────────────────────────────────────────────────
describe('T21 - STATIONARY: ruido GPS vs. movimiento real', () => {
  it('corredor quieto por >=120s genera STATIONARY', () => {
    const positions = Array.from({ length: 15 }, (_, i) => ({
      ...sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude, i * 10),
      latitude: INTERIOR_POINT.latitude + (i % 3 === 0 ? 0.00002 : 0),
    }))
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(150))
    expect(r.alertsToCreate.filter(a => a.type === 'STATIONARY')).toHaveLength(1)
  })

  it('corredor que avanza (~100m cada 10s) NO genera STATIONARY', () => {
    const positions = Array.from({ length: 15 }, (_, i) =>
      sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude - i * 0.001, i * 10))
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(150))
    expect(r.alertsToCreate.filter(a => a.type === 'STATIONARY')).toHaveLength(0)
  })

  it('menos de 3 muestras no dispara STATIONARY', () => {
    const positions = [
      sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude, 0),
      sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude, 60),
    ]
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(200))
    expect(r.alertsToCreate.filter(a => a.type === 'STATIONARY')).toHaveLength(0)
  })
})

// ─── T22 ──────────────────────────────────────────────────────────────────────
describe('T22 - NO_GPS', () => {
  it('sin primera posicion genera NO_GPS al superar umbral desde partida', () => {
    const r = evaluateRacerAlerts([makeRacer({ positions: [] })], ROUTE_POINTS, CFG, t(350))
    expect(r.alertsToCreate.filter(a => a.type === 'NO_GPS')).toHaveLength(1)
  })

  it('sin primera posicion NO genera NO_GPS antes del umbral', () => {
    const r = evaluateRacerAlerts([makeRacer({ positions: [] })], ROUTE_POINTS, CFG, t(200))
    expect(r.alertsToCreate.filter(a => a.type === 'NO_GPS')).toHaveLength(0)
  })

  it('perdida de senal posterior genera NO_GPS', () => {
    const positions = [sample(INTERIOR_POINT.latitude, INTERIOR_POINT.longitude, 0)]
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(310))
    expect(r.alertsToCreate.filter(a => a.type === 'NO_GPS')).toHaveLength(1)
  })

  it('muestra con timestamp futuro absurdo es ignorada (tratada como sin posicion)', () => {
    const futureTs = new Date(BASE_TIME.getTime() + 365 * 24 * 3600 * 1000).toISOString()
    const positions: GpsSample[] = [{
      latitude: INTERIOR_POINT.latitude,
      longitude: INTERIOR_POINT.longitude,
      accuracy_meters: 5,
      device_timestamp: futureTs,
      received_at: futureTs,
    }]
    const r = evaluateRacerAlerts([makeRacer({ positions })], ROUTE_POINTS, CFG, t(310))
    expect(r.alertsToCreate.filter(a => a.type === 'NO_GPS')).toHaveLength(1)
  })
})

// ─── T23 ──────────────────────────────────────────────────────────────────────
describe('T23 - Sin duplicados de alertas activas', () => {
  it('alerta NO_GPS activa existente evita crear otra', () => {
    const existingAlerts = [{
      id: 'alert-001', type: 'NO_GPS' as const, status: 'CREATED' as const,
      created_at: t(310).toISOString(), resolved_at: null,
    }]
    const r = evaluateRacerAlerts(
      [makeRacer({ positions: [], existing_alerts: existingAlerts })],
      ROUTE_POINTS, CFG, t(400))
    expect(r.alertsToCreate.filter(a => a.type === 'NO_GPS')).toHaveLength(0)
  })

  it('dos corredores con NO_GPS independiente generan 2 alertas', () => {
    const racer2: RacerEvaluationData = {
      registration_id: 'reg-002', participant_code: 'P002',
      start_at: BASE_TIME.toISOString(), race_status: 'RACING',
      positions: [], existing_alerts: [],
    }
    const r = evaluateRacerAlerts([makeRacer({ positions: [] }), racer2], ROUTE_POINTS, CFG, t(350))
    const noGps = r.alertsToCreate.filter(a => a.type === 'NO_GPS')
    expect(noGps).toHaveLength(2)
    expect(noGps.map(a => a.registration_id).sort()).toEqual(['reg-001', 'reg-002'])
  })
})

// ─── T24 ──────────────────────────────────────────────────────────────────────
describe('T24 - Solo corredores RACING son evaluados', () => {
  it('FINISHED no se evalua', () => {
    const r = evaluateRacerAlerts([makeRacer({ race_status: 'FINISHED', positions: [] })], ROUTE_POINTS, CFG, t(400))
    expect(r.evaluatedRacersCount).toBe(0)
    expect(r.alertsToCreate).toHaveLength(0)
  })

  it('STARTED no se evalua', () => {
    const r = evaluateRacerAlerts([makeRacer({ race_status: 'STARTED', positions: [] })], ROUTE_POINTS, CFG, t(400))
    expect(r.evaluatedRacersCount).toBe(0)
  })

  it('SAFE no se evalua', () => {
    const r = evaluateRacerAlerts([makeRacer({ race_status: 'SAFE', positions: [] })], ROUTE_POINTS, CFG, t(400))
    expect(r.evaluatedRacersCount).toBe(0)
  })
})

// ─── T26 ──────────────────────────────────────────────────────────────────────
describe('T26 - Post-resolucion no se recrea alerta con datos anteriores', () => {
  it('muestras anteriores a resolucion no generan nueva DEVIATION', () => {
    const existingAlerts = [{
      id: 'alert-001', type: 'DEVIATION' as const, status: 'RESOLVED' as const,
      created_at: t(0).toISOString(), resolved_at: t(70).toISOString(),
    }]
    const positions = Array.from({ length: 8 }, (_, i) =>
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, i * 10))
    const r = evaluateRacerAlerts([makeRacer({ positions, existing_alerts: existingAlerts })], ROUTE_POINTS, CFG, t(80))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(0)
  })

  it('nueva anomalia POSTERIOR a resolucion SI genera nueva alerta', () => {
    const existingAlerts = [{
      id: 'alert-001', type: 'DEVIATION' as const, status: 'RESOLVED' as const,
      created_at: t(0).toISOString(), resolved_at: t(10).toISOString(),
    }]
    const positions = Array.from({ length: 8 }, (_, i) =>
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, 20 + i * 10))
    const r = evaluateRacerAlerts([makeRacer({ positions, existing_alerts: existingAlerts })], ROUTE_POINTS, CFG, t(100))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(1)
  })
})

// ─── Config / edge cases ──────────────────────────────────────────────────────
describe('Motor - limites y configuracion', () => {
  it('usa DEFAULT_ALERT_CONFIG sin errores', () => {
    const r = evaluateRacerAlerts([makeRacer({ positions: [] })], ROUTE_POINTS, DEFAULT_ALERT_CONFIG, t(350))
    expect(r.evaluatedRacersCount).toBe(1)
  })

  it('ruta con solo 1 punto no evalua DEVIATION ni STATIONARY', () => {
    const positions = Array.from({ length: 8 }, (_, i) =>
      sample(EXTERIOR_POINT.latitude, EXTERIOR_POINT.longitude, i * 10))
    const r = evaluateRacerAlerts([makeRacer({ positions })], [[-77.07, -12.0]], CFG, t(80))
    expect(r.alertsToCreate.filter(a => a.type === 'DEVIATION')).toHaveLength(0)
    expect(r.alertsToCreate.filter(a => a.type === 'STATIONARY')).toHaveLength(0)
  })
})
