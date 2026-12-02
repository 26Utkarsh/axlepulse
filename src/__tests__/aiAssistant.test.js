import { describe, expect, it } from 'vitest';
import { INITIAL_VEHICLES } from '../data/fleetSeed';
import { buildAlerts } from '../services/telemetryModel';
import { queryFleetAssistant } from '../services/aiAssistant';

describe('aiAssistant keyword fallback engine', () => {
  const alerts = buildAlerts(INITIAL_VEHICLES, {});

  it('identifies vehicles with critical faults or high engine temp', async () => {
    const res = await queryFleetAssistant(
      'Which vehicles have critical faults or high engine temp?',
      INITIAL_VEHICLES,
      alerts
    );
    expect(res.mode).toBe('local-engine');
    expect(res.matchedPlates).toContain('KA-01-AG-9034');
    expect(res.text).toContain('P0217');
  });

  it('identifies low fuel and low battery vehicles', async () => {
    const res = await queryFleetAssistant(
      'Show low fuel or low battery vehicles',
      INITIAL_VEHICLES,
      alerts
    );
    expect(res.matchedPlates).toEqual(
      expect.arrayContaining(['DL-1G-BT-7741', 'KA-51-EV-8812'])
    );
  });

  it('identifies heavy trucks with low TPMS tire pressure', async () => {
    const res = await queryFleetAssistant('Check TPMS tire pressure alerts', INITIAL_VEHICLES, alerts);
    expect(res.matchedPlates).toContain('KA-01-AG-9034');
  });

  it('identifies idle and offline units', async () => {
    const res = await queryFleetAssistant('Which units are idle or offline?', INITIAL_VEHICLES, alerts);
    expect(res.matchedPlates).toEqual(
      expect.arrayContaining(['MH-04-DK-6180', 'AP-39-TR-7045'])
    );
  });

  it('compares Diesel vs EV operating cost per km', async () => {
    const res = await queryFleetAssistant(
      'Compare Diesel vs EV operating cost per km',
      INITIAL_VEHICLES,
      alerts
    );
    expect(res.text).toContain('Diesel Fleet');
    expect(res.text).toContain('Electric Fleet');
    expect(res.matchedPlates).toContain('KA-01-AG-9034');
  });

  it('summarizes specific highway corridor and all corridors', async () => {
    const nh48 = await queryFleetAssistant('Summarize fleet activity on NH-48', INITIAL_VEHICLES, alerts);
    expect(nh48.text).toContain('NH-48 Corridor Snapshot');
    expect(nh48.matchedPlates).toContain('MH-12-TR-4821');

    const allCorridors = await queryFleetAssistant('Show corridor overview', INITIAL_VEHICLES, alerts);
    expect(allCorridors.text).toContain('NH-48');
    expect(allCorridors.text).toContain('NH-44');
    expect(allCorridors.text).toContain('NH-16');
  });

  it('ranks top-performing drivers', async () => {
    const res = await queryFleetAssistant(
      'Who are the top-performing drivers today?',
      INITIAL_VEHICLES,
      alerts
    );
    expect(res.text).toContain('Mahesh Patel');
    expect(res.matchedPlates[0]).toBe('GJ-01-EV-2219');
  });

  it('returns fleet overview for unrecognized queries', async () => {
    const res = await queryFleetAssistant('hello there', INITIAL_VEHICLES, alerts);
    expect(res.text).toContain('Fleet Overview:');
    expect(res.matchedPlates).toEqual([]);
  });
});
