const RAW_API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getApiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${RAW_API_BASE}${normalized}`;
}

export function getWsUrl(path = '/ws/telemetry') {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (RAW_API_BASE) {
    const wsOrigin = RAW_API_BASE.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
    return `${wsOrigin}${normalized}`;
  }
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}${normalized}`;
  }
  return `ws://localhost:3001${normalized}`;
}

async function requestJson(path, options = {}) {
  const res = await fetch(getApiUrl(path), {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      // Ignore parse error
    }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const contentType = res.headers?.get?.('content-type') || '';
  if (contentType && !contentType.includes('application/json')) {
    throw new Error('Backend API unavailable (received non-JSON response)');
  }

  return res.json();
}

export const fleetApi = {
  getHealth: () => requestJson('/api/health'),
  getVehicles: () => requestJson('/api/vehicles'),
  getVehicleHistory: (vehicleId, limit = 60) =>
    requestJson(`/api/vehicles/${encodeURIComponent(vehicleId)}/history?limit=${limit}`),
  getAlerts: () => requestJson('/api/alerts'),
  updateAlertStatus: (alertKey, workflowState) =>
    requestJson(`/api/alerts/${encodeURIComponent(alertKey)}`, {
      method: 'PATCH',
      body: JSON.stringify({ workflowState }),
    }),
  getEvents: (limit = 30) => requestJson(`/api/events?limit=${limit}`),
  getAnalytics: () => requestJson('/api/analytics'),
  simulateFault: (vehicleId) =>
    requestJson('/api/simulate/fault', {
      method: 'POST',
      body: JSON.stringify(vehicleId ? { vehicleId } : {}),
    }),
};
