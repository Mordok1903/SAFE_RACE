export type AlertType = 'SOS' | 'DEVIATION' | 'STATIONARY' | 'NO_GPS'
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type AlertStatus = 'CREATED' | 'ACKNOWLEDGED' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED'

export interface AlertConfig {
  route_tolerance_meters: number // default 50m
  deviation_time_seconds: number // default 60s
  stationary_time_seconds: number // default 120s
  no_gps_time_seconds: number // default 300s
  stationary_radius_meters?: number // default 10m
  max_sample_gap_seconds?: number // default 30s
  max_usable_accuracy_meters?: number // default 50m
  max_old_sample_age_seconds?: number // default 60s
}

export interface GpsSample {
  source?: 'BROWSER' | 'ESP32' | 'DEMO'
  hdop?: number | null
  satellites?: number | null
  fix_quality?: number | null
  latitude: number
  longitude: number
  accuracy_meters?: number | null
  speed_mps?: number | null
  heading?: number | null
  device_timestamp: string
  received_at?: string | null
}

export interface ExistingAlert {
  id: string
  type: AlertType
  status: AlertStatus
  created_at: string
  resolved_at?: string | null
}

export interface RacerEvaluationData {
  registration_id: string
  participant_code: string | null
  start_at: string | null
  race_status: string
  positions: GpsSample[]
  existing_alerts: ExistingAlert[]
}

export interface DetectedAlert {
  registration_id: string
  type: AlertType
  severity: AlertSeverity
  title: string
  details: string
  latitude: number | null
  longitude: number | null
}

export interface EvaluationResult {
  evaluatedRacersCount: number
  alertsToCreate: DetectedAlert[]
}
