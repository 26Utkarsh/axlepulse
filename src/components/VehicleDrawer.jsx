import React from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Download,
  Fuel,
  Gauge,
  RotateCcw,
  Thermometer,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { exportVehicleDiagnosticJson } from '../services/csvExport';

const STATUS_STYLE = {
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  alert: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  idle: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  offline: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
};

export default function VehicleDrawer({
  vehicle,
  onClose,
  allAlerts,
  onUpdateAlertStatus,
  onNotify,
}) {
  if (!vehicle) return null;

  const vehicleAlerts = allAlerts.filter((a) => a.vehicleId === vehicle.id);
  const sparkData = vehicle.history.map((val, idx) => ({
    tick: `T-${(vehicle.history.length - idx) * 3}s`,
    speed: val,
  }));
  const payloadPct = Math.min(
    100,
    Math.round((vehicle.payloadTons / (vehicle.maxPayloadTons || 1)) * 100)
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 flex h-[100dvh] w-full max-w-md flex-col border-l border-slate-200 dark:border-slate-800 bg-surface-light dark:bg-surface-dark shadow-2xl pt-safe">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {vehicle.plate}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  STATUS_STYLE[vehicle.status] || STATUS_STYLE.offline
                }`}
              >
                {vehicle.status}
              </span>
              <span className="rounded bg-elevated-light dark:bg-elevated-dark px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {vehicle.fuelType}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {vehicle.model} · {vehicle.route}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
              ₹{vehicle.costPerKm.toFixed(1)}/km · {vehicle.efficiencyKmpl}{' '}
              {vehicle.fuelType === 'EV' ? 'km/kWh' : 'km/L'} · {vehicle.corridor}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                exportVehicleDiagnosticJson(vehicle);
                onNotify?.(`Exported OBD-II log for ${vehicle.plate}`, 'success');
              }}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Export unit diagnostic JSON"
              aria-label="Export diagnostic log"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close vehicle inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 pb-safe">
          {/* Primary Telemetry Grid */}
          <div className="grid grid-cols-2 gap-3">
            <MetricBox
              icon={Gauge}
              label="Live Speed"
              value={`${vehicle.speed} km/h`}
              sub={`Odometer ${vehicle.odometerKm.toLocaleString()} km`}
            />
            <MetricBox
              icon={Thermometer}
              label={vehicle.fuelType === 'EV' ? 'Pack Temp' : 'Coolant Temp'}
              value={`${vehicle.engineTemp}°C`}
              sub={vehicle.engineTemp >= 100 ? 'Above nominal threshold' : 'Nominal range'}
              warn={vehicle.engineTemp >= 100}
            />
            <MetricBox
              icon={vehicle.fuelType === 'EV' ? BatteryCharging : Fuel}
              label={vehicle.fuelType === 'EV' ? 'Battery SoC' : 'Fuel Tank'}
              value={`${Math.round(vehicle.fuelLevel)}%`}
              sub={`${vehicle.batteryVoltage}V bus voltage`}
              warn={vehicle.fuelLevel <= 20}
            />
            <MetricBox
              icon={User}
              label="Driver"
              value={vehicle.driver.split(' ')[0]}
              sub={`Safety score ${vehicle.driverScore}/100`}
            />
          </div>

          {/* Payload Utilization Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Payload Load Factor
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {vehicle.payloadTons} / {vehicle.maxPayloadTons} T ({payloadPct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-elevated-light dark:bg-elevated-dark">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${payloadPct}%` }}
              />
            </div>
          </div>

          {/* Live Speed Sparkline */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recent Velocity Trace (km/h)
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Ping {vehicle.lastPingSec}s ago
              </span>
            </div>
            <div className="h-28 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkData}>
                  <YAxis hide domain={[0, 95]} />
                  <Tooltip
                    formatter={(val) => [`${val} km/h`, 'Speed']}
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      fontSize: '11px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="speed"
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 3.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* TPMS Axle Tire Pressures */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
              TPMS Tire Pressure (PSI)
            </div>
            <div className="grid grid-cols-4 gap-2 text-center font-mono">
              {['FL', 'FR', 'RL', 'RR'].map((pos, idx) => {
                const psi = vehicle.tirePressurePsi[idx];
                const low = vehicle.category === 'Heavy Truck' && psi < 98;
                return (
                  <div
                    key={pos}
                    className={`rounded-lg border p-2 ${
                      low
                        ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
                        : 'border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">{pos}</div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5">{psi}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CAN-Bus Diagnostic Codes */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                CAN-Bus Diagnostics (OBD-II)
              </h3>
              <span className="font-mono text-xs text-slate-400">
                {vehicleAlerts.length} code(s)
              </span>
            </div>

            {vehicleAlerts.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                No active diagnostic trouble codes detected on CAN-Bus.
              </div>
            ) : (
              <div className="space-y-2.5">
                {vehicleAlerts.map((alert) => (
                  <div
                    key={alert.key}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-elevated-light/70 dark:bg-elevated-dark p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {alert.code} · {alert.system}
                      </span>
                      <span className="text-[11px] text-slate-400">{alert.detectedAt}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">
                      {alert.summary}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Recommended: {alert.recommendation}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {alert.workflowState === 'open' && (
                        <button
                          onClick={() => {
                            onUpdateAlertStatus(alert.key, 'scheduled');
                            onNotify?.(`Service bay scheduled for ${vehicle.plate} (${alert.code})`, 'success');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90"
                        >
                          <Wrench className="h-3 w-3" />
                          Schedule Service
                        </button>
                      )}
                      {alert.workflowState !== 'resolved' && (
                        <button
                          onClick={() => {
                            onUpdateAlertStatus(alert.key, 'resolved');
                            onNotify?.(`Marked ${alert.code} resolved on ${vehicle.plate}`, 'success');
                          }}
                          className="rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800"
                        >
                          Mark Resolved
                        </button>
                      )}
                      {alert.workflowState === 'scheduled' && (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          Service Scheduled
                        </span>
                      )}
                      {alert.workflowState === 'resolved' && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            Resolved
                          </span>
                          <button
                            onClick={() => {
                              onUpdateAlertStatus(alert.key, 'open');
                              onNotify?.(`Reopened ${alert.code} on ${vehicle.plate}`, 'info');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reopen
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricBox({ icon: Icon, label, value, sub, warn }) {
  return (
    <div
      className={`rounded-xl border p-3.5 ${
        warn
          ? 'border-red-500/40 bg-red-500/5'
          : 'border-slate-200 dark:border-slate-800 bg-elevated-light/50 dark:bg-elevated-dark/60'
      }`}
    >
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>{label}</span>
        <Icon className={`h-3.5 w-3.5 ${warn ? 'text-red-500' : 'text-slate-400'}`} />
      </div>
      <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">{sub}</div>
    </div>
  );
}
