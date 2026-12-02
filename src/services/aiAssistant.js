import { getApiUrl } from './apiClient';

export const SUGGESTED_PROMPTS = [
  'Which vehicles have critical faults or high engine temp?',
  'Show low fuel or low battery vehicles',
  'Compare Diesel vs EV operating cost per km',
  'Summarize fleet activity on NH-48',
  'Who are the top-performing drivers today?',
];

export function queryLocalKeywordAssistant(prompt, vehicles, alerts) {
  const q = prompt.trim().toLowerCase();

  if (
    q.includes('fault') ||
    q.includes('dtc') ||
    q.includes('critical') ||
    q.includes('temp') ||
    q.includes('maintenance')
  ) {
    const flagged = vehicles.filter((v) => v.dtcs.length > 0 || v.engineTemp >= 98);
    if (flagged.length === 0) {
      return {
        text: 'All connected vehicles are currently operating within nominal thermal and CAN-bus thresholds with zero active fault codes.',
        mode: 'local-engine',
        toolsUsed: [],
        matchedPlates: [],
      };
    }
    const lines = flagged.map((v) => {
      const codes = v.dtcs.map((d) => `${d.code} (${d.severity})`).join(', ') || 'High thermal load';
      return `• ${v.plate} (${v.model}) — Temp ${v.engineTemp}°C | ${codes}. Action: ${v.dtcs[0]?.recommendation || 'Monitor cooling loop.'}`;
    });
    return {
      text: `${flagged.length} vehicle(s) require diagnostic attention right now:\n\n${lines.join('\n')}`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: flagged.map((v) => v.plate),
    };
  }

  if (q.includes('fuel') || q.includes('battery') || q.includes('charge') || q.includes('low')) {
    const lowUnits = vehicles
      .filter((v) => v.fuelLevel <= 25)
      .sort((a, b) => a.fuelLevel - b.fuelLevel);
    if (lowUnits.length === 0) {
      return {
        text: 'No vehicles are below the 25% fuel or EV state-of-charge threshold right now.',
        mode: 'local-engine',
        toolsUsed: [],
        matchedPlates: [],
      };
    }
    const lines = lowUnits.map(
      (v) =>
        `• ${v.plate} (${v.fuelType}) — ${Math.round(v.fuelLevel)}% remaining on ${v.route} (${v.corridor}).`
    );
    const lowEv = lowUnits.find((v) => v.fuelType === 'EV');
    const lowDiesel = lowUnits.find((v) => v.fuelType === 'Diesel');
    const recParts = [];
    if (lowEv) recParts.push(`EV fast-charging for ${lowEv.plate}`);
    if (lowDiesel) recParts.push(`highway fuel stop for ${lowDiesel.plate}`);
    return {
      text: `${lowUnits.length} vehicle(s) are running low on fuel/charge (<=25%):\n\n${lines.join('\n')}\n\nRecommendation: Prioritize ${recParts.join(' and ') || 'nearest depot refuel'}.`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: lowUnits.map((v) => v.plate),
    };
  }

  if (q.includes('tire') || q.includes('tyre') || q.includes('tpms') || q.includes('psi')) {
    const lowTpms = vehicles.filter(
      (v) => v.category === 'Heavy Truck' && v.tirePressurePsi.some((psi) => psi < 98)
    );
    if (lowTpms.length === 0) {
      return {
        text: 'All heavy trucks are maintaining nominal TPMS tire pressures (>= 98 PSI across all 4 axle positions).',
        mode: 'local-engine',
        toolsUsed: [],
        matchedPlates: [],
      };
    }
    const lines = lowTpms.map(
      (v) => `• ${v.plate} — Axle PSI [${v.tirePressurePsi.join(', ')}] on ${v.route}`
    );
    return {
      text: `${lowTpms.length} heavy truck(s) show under-inflated TPMS readings (<98 PSI):\n\n${lines.join('\n')}`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: lowTpms.map((v) => v.plate),
    };
  }

  if (q.includes('idle') || q.includes('offline') || q.includes('yard')) {
    const parked = vehicles.filter((v) => v.status === 'idle' || v.status === 'offline');
    if (parked.length === 0) {
      return {
        text: 'All fleet vehicles are currently active or in transit with live cellular telemetry.',
        mode: 'local-engine',
        toolsUsed: [],
        matchedPlates: [],
      };
    }
    const lines = parked.map(
      (v) =>
        `• ${v.plate} (${v.status.toUpperCase()}) — ${v.route} | Last ping ${v.lastPingSec}s ago`
    );
    return {
      text: `${parked.length} non-moving unit(s) detected:\n\n${lines.join('\n')}`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: parked.map((v) => v.plate),
    };
  }

  if (q.includes('cost') || q.includes('diesel') || q.includes('ev') || q.includes('compare')) {
    const diesel = vehicles.filter((v) => v.fuelType === 'Diesel');
    const ev = vehicles.filter((v) => v.fuelType === 'EV');
    const dAvg = diesel.length
      ? (diesel.reduce((s, v) => s + v.costPerKm, 0) / diesel.length).toFixed(2)
      : '0.00';
    const eAvg = ev.length
      ? (ev.reduce((s, v) => s + v.costPerKm, 0) / ev.length).toFixed(2)
      : '0.00';
    const pctSaved = Number(dAvg) > 0 ? Math.round(((dAvg - eAvg) / dAvg) * 100) : 0;
    const highestDiesel = [...diesel].sort((a, b) => b.costPerKm - a.costPerKm)[0];
    return {
      text: `Live Fleet Operating Cost Breakdown:\n\n• Diesel Fleet (${diesel.length} units): ₹${dAvg}/km average\n• Electric Fleet (${ev.length} units): ₹${eAvg}/km average\n• Net EV Advantage: ${pctSaved}% lower per-kilometer energy cost.${highestDiesel ? `\n\nHighest-cost diesel unit is ${highestDiesel.plate} (₹${highestDiesel.costPerKm.toFixed(1)}/km).` : ''}`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: highestDiesel ? [highestDiesel.plate] : [],
    };
  }

  if (
    q.includes('nh-48') ||
    q.includes('nh-44') ||
    q.includes('nh-16') ||
    q.includes('corridor')
  ) {
    const target = q.includes('nh-48')
      ? 'NH-48'
      : q.includes('nh-44')
        ? 'NH-44'
        : q.includes('nh-16')
          ? 'NH-16'
          : null;
    if (!target) {
      const summary = ['NH-48', 'NH-44', 'NH-16'].map((cor) => {
        const units = vehicles.filter((v) => v.corridor === cor);
        const moving = units.filter((v) => v.status === 'active').length;
        return `• ${cor}: ${units.length} units (${moving} active)`;
      });
      return {
        text: `All Freight Corridors Overview:\n\n${summary.join('\n')}\n\nAsk about NH-48, NH-44, or NH-16 specifically for unit-level breakdowns.`,
        mode: 'local-engine',
        toolsUsed: [],
        matchedPlates: [],
      };
    }
    const units = vehicles.filter((v) => v.corridor === target);
    const lines = units.map(
      (v) =>
        `• ${v.plate} — ${v.status.toUpperCase()} | ${v.speed} km/h | Fuel/SoC ${Math.round(v.fuelLevel)}% | ${v.route}`
    );
    return {
      text: `${target} Corridor Snapshot (${units.length} vehicles assigned):\n\n${lines.join('\n')}`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: units.map((v) => v.plate),
    };
  }

  if (q.includes('driver') || q.includes('safety') || q.includes('score')) {
    const sorted = [...vehicles].sort((a, b) => b.driverScore - a.driverScore);
    const top = sorted.slice(0, 3);
    const bottom = sorted[sorted.length - 1];
    return {
      text: `Top Fleet Drivers by Safety & Eco-Driving Score:\n\n${top
        .map((v, i) => `${i + 1}. ${v.driver} (${v.plate}) — ${v.driverScore}/100`)
        .join('\n')}${bottom ? `\n\nCoaching Focus: ${bottom.driver} (${bottom.plate}) currently at ${bottom.driverScore}/100.` : ''}`,
      mode: 'local-engine',
      toolsUsed: [],
      matchedPlates: top.map((v) => v.plate),
    };
  }

  const activeCount = vehicles.filter((v) => v.status === 'active').length;
  const openAlerts = alerts.filter((a) => a.workflowState !== 'resolved').length;
  return {
    text: `Fleet Overview: ${activeCount}/${vehicles.length} vehicles are actively moving across NH-48, NH-44, and NH-16, with ${openAlerts} unresolved diagnostic alert(s).\n\nTry asking about critical faults, low fuel/EV battery units, Diesel vs EV cost per km, corridor status (NH-48 / NH-44 / NH-16), or driver safety rankings.`,
    mode: 'local-engine',
    toolsUsed: [],
    matchedPlates: [],
  };
}

export async function queryFleetAssistant(
  prompt,
  vehicles,
  alerts,
  { useMock = import.meta.env.VITE_USE_MOCK === 'true' } = {}
) {
  if (!useMock) {
    try {
      const res = await fetch(getApiUrl('/api/assistant'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (res.ok) {
        const contentType = res.headers?.get?.('content-type') || '';
        if (!contentType || contentType.includes('application/json')) {
          const data = await res.json();
          return {
            text: data.text,
            mode: data.mode || 'server-assistant',
            toolsUsed: data.toolsUsed || [],
            matchedPlates: data.matchedPlates || [],
          };
        }
      }

      if (res.status === 400 || res.status === 429) {
        const errBody = await res.json().catch(() => ({}));
        return {
          text: errBody.error || `Assistant request rejected (${res.status}).`,
          mode: 'server-error',
          toolsUsed: [],
          matchedPlates: [],
        };
      }
    } catch {
      // Fall back gracefully to local keyword engine when offline
    }
  }

  return queryLocalKeywordAssistant(prompt, vehicles, alerts);
}
