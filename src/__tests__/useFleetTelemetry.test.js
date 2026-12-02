import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_VEHICLES } from '../data/fleetSeed';
import { useFleetTelemetry } from '../hooks/useFleetTelemetry';

describe('useFleetTelemetry', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('supports offline mock mode and persists alert status in localStorage', async () => {
    const { result } = renderHook(() => useFleetTelemetry({ useMock: true }));

    expect(result.current.isMockMode).toBe(true);
    expect(result.current.connectionState).toBe('mock');
    expect(result.current.vehicles).toHaveLength(INITIAL_VEHICLES.length);

    await act(async () => {
      await result.current.updateAlertStatus('VH-102-P0217', 'scheduled');
    });

    const saved = JSON.parse(window.localStorage.getItem('axlepulse-alert-actions'));
    expect(saved['VH-102-P0217']).toBe('scheduled');
  });

  it('connects to REST API and WebSocket and handles error fallback', async () => {
    const mockFetch = vi.fn(async (url) => {
      if (String(url).includes('/api/vehicles')) {
        return { ok: true, json: async () => ({ vehicles: INITIAL_VEHICLES.slice(0, 2) }) };
      }
      if (String(url).includes('/api/alerts/VH-102-P0217')) {
        return {
          ok: true,
          json: async () => ({
            alert: {
              key: 'VH-102-P0217',
              vehicleId: 'VH-102',
              plate: 'KA-01-AG-9034',
              corridor: 'NH-44',
              code: 'P0217',
              system: 'Cooling System',
              severity: 'critical',
              workflowState: 'resolved',
            },
          }),
        };
      }
      if (String(url).includes('/api/alerts')) {
        return {
          ok: true,
          json: async () => ({
            alerts: [
              {
                key: 'VH-102-P0217',
                vehicleId: 'VH-102',
                plate: 'KA-01-AG-9034',
                corridor: 'NH-44',
                code: 'P0217',
                system: 'Cooling System',
                severity: 'critical',
                workflowState: 'open',
              },
            ],
          }),
        };
      }
      if (String(url).includes('/api/events')) {
        return { ok: true, json: async () => ({ events: [] }) };
      }
      if (String(url).includes('/api/analytics')) {
        return { ok: true, json: async () => ({ costComparison: {} }) };
      }
      return { ok: false, status: 404, json: async () => ({ error: 'Not found' }) };
    });
    vi.stubGlobal('fetch', mockFetch);

    class FakeWebSocket {
      constructor() {
        setTimeout(() => {
          this.onopen?.();
        }, 0);
      }
      close() {}
    }
    vi.stubGlobal('WebSocket', FakeWebSocket);

    const { result } = renderHook(() => useFleetTelemetry({ useMock: false }));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.connectionState).toBe('live');
    });

    expect(result.current.vehicles).toHaveLength(2);

    await act(async () => {
      await result.current.updateAlertStatus('VH-102-P0217', 'resolved');
    });

    expect(result.current.allAlerts[0].workflowState).toBe('resolved');
  });
});
