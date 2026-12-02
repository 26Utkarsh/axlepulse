import { useEffect, useMemo, useState } from 'react';
import { INITIAL_VEHICLES } from '../data/fleetSeed';
import {
  buildAlerts,
  buildInitialEvents,
  computeKpis,
  formatClock,
  injectFault,
  stepFleet,
} from '../services/telemetryModel';

const ALERT_STATE_KEY = 'axlepulse-alert-actions';

export function useFleetTelemetry() {
  const [vehicles, setVehicles] = useState(INITIAL_VEHICLES);
  const [isStreaming, setIsStreaming] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [telemetryEvents, setTelemetryEvents] = useState(() =>
    buildInitialEvents(INITIAL_VEHICLES)
  );
  const [alertStatuses, setAlertStatuses] = useState(() => {
    try {
      const saved = window.localStorage.getItem(ALERT_STATE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(ALERT_STATE_KEY, JSON.stringify(alertStatuses));
    } catch {
      // Ignore storage quota issues
    }
  }, [alertStatuses]);

  // Simulated real-time telemetry stream (2.5s cadence, pauses when tab hidden)
  useEffect(() => {
    if (!isStreaming) return;

    let tick = 0;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      tick += 1;

      setVehicles((prev) => {
        const nextVehicles = stepFleet(prev);

        if (tick % 6 === 0) {
          const moving = nextVehicles.filter((v) => v.status === 'active');
          if (moving.length > 0) {
            const sample = moving[tick % moving.length];
            setTelemetryEvents((evPrev) => [
              {
                id: `ev-cp-${Date.now()}-${sample.id}`,
                time: formatClock(),
                severity: 'nominal',
                type: 'CHECKPOINT',
                vehicleId: sample.id,
                plate: sample.plate,
                corridor: sample.corridor,
                message: `Telemetry sync · ${sample.speed} km/h · ${sample.route} · ${Math.round(sample.fuelLevel)}% ${sample.fuelType === 'EV' ? 'SoC' : 'Fuel'}`,
              },
              ...evPrev.slice(0, 29),
            ]);
          }
        }

        return nextVehicles;
      });
      setLastUpdated(new Date());
    }, 2500);

    return () => clearInterval(timer);
  }, [isStreaming]);

  const allAlerts = useMemo(
    () => buildAlerts(vehicles, alertStatuses),
    [vehicles, alertStatuses]
  );

  const updateAlertStatus = (alertKey, nextState) => {
    setAlertStatuses((prev) => ({ ...prev, [alertKey]: nextState }));
    const matched = allAlerts.find((a) => a.key === alertKey);
    if (matched) {
      const actionLabel =
        nextState === 'scheduled'
          ? 'Service bay scheduled'
          : nextState === 'resolved'
            ? 'Fault marked resolved'
            : 'Alert reopened';
      setTelemetryEvents((prev) => [
        {
          id: `ev-triage-${Date.now()}-${alertKey}`,
          time: formatClock(),
          severity: nextState === 'resolved' ? 'nominal' : 'info',
          type: 'MAINTENANCE',
          vehicleId: matched.vehicleId,
          plate: matched.plate,
          corridor: matched.corridor,
          message: `${actionLabel} for ${matched.code} (${matched.system})`,
        },
        ...prev.slice(0, 29),
      ]);
    }
  };

  const simulateFault = () => {
    const injected = injectFault(vehicles);
    if (!injected) return null;

    setVehicles(injected.vehicles);
    setAlertStatuses((prev) => {
      const next = { ...prev };
      delete next[injected.alertKey];
      return next;
    });
    setTelemetryEvents((prev) => [
      {
        id: `ev-sim-${Date.now()}-${injected.vehicle.id}`,
        time: formatClock(),
        severity: 'critical',
        type: 'OBD-II DTC',
        vehicleId: injected.vehicle.id,
        plate: injected.vehicle.plate,
        corridor: injected.vehicle.corridor,
        message: `${injected.dtc.code} · ${injected.dtc.summary}`,
      },
      ...prev.slice(0, 29),
    ]);
    setLastUpdated(new Date());

    return { vehicle: injected.vehicle, dtc: injected.dtc };
  };

  const kpis = useMemo(() => computeKpis(vehicles, allAlerts), [vehicles, allAlerts]);

  return {
    vehicles,
    allAlerts,
    telemetryEvents,
    kpis,
    isStreaming,
    setIsStreaming,
    lastUpdated,
    updateAlertStatus,
    simulateFault,
  };
}
