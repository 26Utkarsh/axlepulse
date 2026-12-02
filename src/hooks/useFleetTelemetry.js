import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_VEHICLES } from '../data/fleetSeed';
import { fleetApi, getWsUrl } from '../services/apiClient';
import {
  buildAlerts,
  buildInitialEvents,
  computeKpis,
  formatClock,
  injectFault,
  stepFleet,
} from '../services/telemetryModel';

const ALERT_STATE_KEY = 'axlepulse-alert-actions';

function shouldDefaultToMock() {
  if (import.meta.env.VITE_USE_MOCK === 'true') return true;
  if (import.meta.env.VITE_API_URL) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  // On static deployments (e.g. Render Static Site without VITE_API_URL), avoid hitting SPA HTML rewrites
  return !isLocal;
}

export function useFleetTelemetry({ useMock = shouldDefaultToMock() } = {}) {
  const [isMockMode, setIsMockMode] = useState(Boolean(useMock));
  const [vehicles, setVehicles] = useState(() => (useMock ? INITIAL_VEHICLES : []));
  const [apiAlerts, setApiAlerts] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [isStreaming, setIsStreaming] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [connectionState, setConnectionState] = useState(() =>
    useMock ? 'mock' : 'connecting'
  );
  const [loading, setLoading] = useState(!useMock);
  const [error, setError] = useState(null);
  const [reconnectTick, setReconnectTick] = useState(0);

  const [telemetryEvents, setTelemetryEvents] = useState(() =>
    useMock ? buildInitialEvents(INITIAL_VEHICLES) : []
  );

  const [alertStatuses, setAlertStatuses] = useState(() => {
    try {
      const saved = window.localStorage.getItem(ALERT_STATE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const isStreamingRef = useRef(isStreaming);
  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);

  // Persist alert triage locally only in offline mock demo mode
  useEffect(() => {
    if (!isMockMode) return;
    try {
      window.localStorage.setItem(ALERT_STATE_KEY, JSON.stringify(alertStatuses));
    } catch {
      // Ignore storage quota issues
    }
  }, [alertStatuses, isMockMode]);

  // Offline mock simulator loop (only when VITE_USE_MOCK=true or fallback activated)
  useEffect(() => {
    if (!isMockMode || !isStreaming) return;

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
  }, [isMockMode, isStreaming]);

  // Live backend REST bootstrap + WebSocket stream with exponential backoff
  useEffect(() => {
    if (isMockMode) return undefined;

    let cancelled = false;
    let ws = null;
    let reconnectTimer = null;
    let attempt = 0;

    async function bootstrap() {
      setLoading(true);
      setError(null);
      setConnectionState('connecting');

      try {
        const [vRes, aRes, eRes, anRes] = await Promise.all([
          fleetApi.getVehicles(),
          fleetApi.getAlerts(),
          fleetApi.getEvents(30),
          fleetApi.getAnalytics(),
        ]);

        if (cancelled) return;
        setVehicles(vRes.vehicles || []);
        setApiAlerts(aRes.alerts || []);
        setTelemetryEvents(eRes.events || []);
        setAnalyticsData(anRes || null);
        setLastUpdated(new Date());
        setLoading(false);
        connectWebSocket();
      } catch (err) {
        if (cancelled) return;
        setLoading(false);
        setConnectionState('error');
        setError(err.message || 'Unable to connect to AxlePulse backend API');
      }
    }

    function connectWebSocket() {
      if (cancelled || typeof WebSocket === 'undefined') {
        if (!cancelled) setConnectionState('live');
        return;
      }

      try {
        ws = new WebSocket(getWsUrl('/ws/telemetry'));
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (cancelled) return;
        attempt = 0;
        setConnectionState('live');
        setError(null);
      };

      ws.onmessage = (msg) => {
        if (cancelled) return;
        try {
          const payload = JSON.parse(msg.data);
          if (payload.type === 'telemetry_tick' && !isStreamingRef.current) {
            return;
          }
          if (Array.isArray(payload.vehicles)) setVehicles(payload.vehicles);
          if (Array.isArray(payload.alerts)) setApiAlerts(payload.alerts);
          if (Array.isArray(payload.events)) setTelemetryEvents(payload.events);
          if (payload.timestamp) setLastUpdated(new Date(payload.timestamp));
        } catch {
          // Ignore malformed WS frame
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        scheduleReconnect();
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    }

    function scheduleReconnect() {
      if (cancelled) return;
      setConnectionState('reconnecting');
      const delayMs = Math.min(15000, 1000 * 2 ** attempt);
      attempt += 1;
      reconnectTimer = setTimeout(() => {
        if (!cancelled) connectWebSocket();
      }, delayMs);
    }

    bootstrap();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws && ws.readyState < 2) {
        ws.close();
      }
    };
  }, [isMockMode, reconnectTick]);

  const allAlerts = useMemo(() => {
    if (!isMockMode) return apiAlerts;
    return buildAlerts(vehicles, alertStatuses);
  }, [isMockMode, apiAlerts, vehicles, alertStatuses]);

  const updateAlertStatus = useCallback(
    async (alertKey, nextState) => {
      if (isMockMode) {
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
        return true;
      }

      const prevAlerts = apiAlerts;
      setApiAlerts((prev) =>
        prev.map((a) => (a.key === alertKey ? { ...a, workflowState: nextState } : a))
      );

      try {
        const res = await fleetApi.updateAlertStatus(alertKey, nextState);
        if (res?.alert) {
          setApiAlerts((prev) => prev.map((a) => (a.key === alertKey ? res.alert : a)));
        }
        if (res?.event) {
          setTelemetryEvents((prev) => [res.event, ...prev.filter((e) => e.id !== res.event.id)].slice(0, 30));
        }
        return true;
      } catch (err) {
        setApiAlerts(prevAlerts);
        setError(err.message || 'Failed to persist alert triage status');
        return false;
      }
    },
    [isMockMode, allAlerts, apiAlerts]
  );

  const simulateFault = useCallback(async () => {
    if (isMockMode) {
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
    }

    try {
      const res = await fleetApi.simulateFault();
      if (res?.vehicle) {
        setVehicles((prev) => prev.map((v) => (v.id === res.vehicle.id ? res.vehicle : v)));
      }
      if (res?.alert) {
        setApiAlerts((prev) => [
          res.alert,
          ...prev.filter((a) => a.key !== res.alert.key),
        ]);
      }
      if (res?.event) {
        setTelemetryEvents((prev) => [res.event, ...prev.filter((e) => e.id !== res.event.id)].slice(0, 30));
      }
      setLastUpdated(new Date());
      return { vehicle: res.vehicle, dtc: res.alert };
    } catch (err) {
      setError(err.message || 'Failed to inject simulated fault');
      return null;
    }
  }, [isMockMode, vehicles]);

  const enableMockFallback = useCallback(() => {
    setIsMockMode(true);
    setVehicles(INITIAL_VEHICLES);
    setTelemetryEvents(buildInitialEvents(INITIAL_VEHICLES));
    setConnectionState('mock');
    setLoading(false);
    setError(null);
  }, []);

  const retryConnection = useCallback(() => {
    setIsMockMode(false);
    setReconnectTick((t) => t + 1);
  }, []);

  const kpis = useMemo(() => computeKpis(vehicles, allAlerts), [vehicles, allAlerts]);

  return {
    vehicles,
    allAlerts,
    telemetryEvents,
    kpis,
    analyticsData,
    isStreaming,
    setIsStreaming,
    lastUpdated,
    connectionState,
    loading,
    error,
    isMockMode,
    updateAlertStatus,
    simulateFault,
    enableMockFallback,
    retryConnection,
  };
}
