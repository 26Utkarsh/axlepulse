export type ThemeMode = 'light' | 'dark';

export type ToastTone = 'info' | 'success' | 'alert';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

export type VehicleStatus = 'active' | 'alert' | 'idle' | 'offline';
export type FuelType = 'Diesel' | 'EV';
export type AlertSeverity = 'critical' | 'warning' | 'info';
export type AlertWorkflowState = 'open' | 'scheduled' | 'resolved';
export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'mock' | 'error';

export interface DtcRecord {
  code: string;
  severity: AlertSeverity;
  system: string;
  summary: string;
  recommendation: string;
  detectedAt: string;
}

export interface Vehicle {
  id: string;
  plate: string;
  model: string;
  category: string;
  fuelType: FuelType;
  corridor: 'NH-48' | 'NH-44' | 'NH-16' | string;
  route: string;
  driver: string;
  driverScore: number;
  status: VehicleStatus;
  lat: number;
  lng: number;
  heading: number;
  speed: number;
  fuelLevel: number;
  engineTemp: number;
  batteryVoltage: number;
  tirePressurePsi: number[];
  odometerKm: number;
  costPerKm: number;
  efficiencyKmpl: number;
  payloadTons: number;
  maxPayloadTons: number;
  lastPingSec: number;
  dtcs: DtcRecord[];
  history: number[];
}

export interface DtcAlert extends DtcRecord {
  key: string;
  vehicleId: string;
  plate: string;
  model: string;
  corridor: string;
  driver: string;
  workflowState: AlertWorkflowState;
}

export interface TelemetryEvent {
  id: string;
  time: string;
  severity: 'critical' | 'warning' | 'info' | 'nominal';
  type: 'OBD-II DTC' | 'CHECKPOINT' | 'GATEWAY' | 'MAINTENANCE' | 'GEOFENCE' | 'TELEMETRY' | string;
  vehicleId: string;
  plate: string;
  corridor: string;
  message: string;
}

export interface TelemetryHistoryPoint {
  lat: number;
  lng: number;
  speed: number;
  fuelLevel: number;
  engineTemp: number;
  recordedAt: string;
}

export interface TrendInsight {
  label: string;
  severity: 'warning' | 'nominal' | 'info';
  message: string;
}

export interface FleetKpis {
  total: number;
  active: number;
  openAlerts: number;
  criticalAlerts: number;
  avgDriverScore: number;
  avgDieselCost: string;
  avgEvCost: string;
  healthScore: number;
}

export interface AssistantResponse {
  text: string;
  mode: string;
  toolsUsed?: string[];
  matchedPlates: string[];
}
