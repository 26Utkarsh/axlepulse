import { createAiTools, TOOL_DECLARATIONS } from './aiTools.js';

const DEFAULT_MODEL = 'gemini-2.5-flash';

function extractPlatesFromToolResults(results, knownPlates) {
  const found = new Set();
  for (const res of results) {
    if (Array.isArray(res?.plates)) {
      for (const p of res.plates) {
        if (knownPlates.has(p)) found.add(p);
      }
    }
  }
  return Array.from(found);
}

async function runLocalToolFallback(prompt, tools) {
  const q = prompt.trim().toLowerCase();

  // Check if user asks about a specific plate
  const plateMatch = prompt.toUpperCase().match(/[A-Z]{2}-\d[A-Z0-9]-[A-Z]{2}-\d{4}/);
  if (plateMatch) {
    const res = await tools.get_vehicle({ plate: plateMatch[0] });
    if (!res.found) {
      return {
        text: `No vehicle found matching plate ${plateMatch[0]}.`,
        mode: 'local-tools-fallback',
        toolsUsed: ['get_vehicle'],
        matchedPlates: [],
      };
    }
    const v = res.vehicle;
    const dtcText =
      v.dtcs.length > 0
        ? v.dtcs.map((d) => `${d.code} (${d.severity}): ${d.summary}`).join('; ')
        : 'No active DTCs';
    return {
      text: `${v.plate} (${v.model}) on ${v.corridor} (${v.route}):\n• Status: ${v.status.toUpperCase()} | Speed: ${v.speed} km/h | Fuel/SoC: ${Math.round(v.fuelLevel)}% | Temp: ${v.engineTemp}°C\n• Driver: ${v.driver} (${v.driverScore}/100)\n• Diagnostics: ${dtcText}`,
      mode: 'local-tools-fallback',
      toolsUsed: ['get_vehicle'],
      matchedPlates: res.plates,
    };
  }

  if (
    q.includes('fault') ||
    q.includes('dtc') ||
    q.includes('critical') ||
    q.includes('temp') ||
    q.includes('maintenance')
  ) {
    const res = await tools.get_active_faults();
    if (res.count === 0) {
      return {
        text: 'All connected vehicles are operating within nominal thermal and CAN-bus thresholds with zero unresolved DTC alerts.',
        mode: 'local-tools-fallback',
        toolsUsed: ['get_active_faults'],
        matchedPlates: [],
      };
    }
    const lines = res.faults.map(
      (f) =>
        `• ${f.plate} (${f.corridor}) — ${f.code} [${f.severity.toUpperCase()}]: ${f.summary}. Action: ${f.recommendation}`
    );
    return {
      text: `${res.count} unresolved diagnostic alert(s) found:\n\n${lines.join('\n')}`,
      mode: 'local-tools-fallback',
      toolsUsed: ['get_active_faults'],
      matchedPlates: res.plates,
    };
  }

  if (q.includes('fuel') || q.includes('battery') || q.includes('charge') || q.includes('low')) {
    const res = await tools.list_vehicles({ lowFuelOnly: true });
    if (res.count === 0) {
      return {
        text: 'No vehicles are below the 25% fuel or EV state-of-charge threshold right now.',
        mode: 'local-tools-fallback',
        toolsUsed: ['list_vehicles'],
        matchedPlates: [],
      };
    }
    const lines = res.vehicles.map(
      (v) => `• ${v.plate} (${v.fuelType}) — ${Math.round(v.fuelLevel)}% remaining on ${v.route} (${v.corridor})`
    );
    return {
      text: `${res.count} vehicle(s) are below 25% fuel/charge:\n\n${lines.join('\n')}`,
      mode: 'local-tools-fallback',
      toolsUsed: ['list_vehicles'],
      matchedPlates: res.plates,
    };
  }

  if (q.includes('tire') || q.includes('tyre') || q.includes('tpms') || q.includes('psi')) {
    const res = await tools.list_vehicles();
    const lowTpms = res.vehicles.filter(
      (v) =>
        (v.category === 'Heavy Truck' || v.category === 'Tipper') &&
        v.tirePressurePsi.some((psi) => psi < 98)
    );
    if (lowTpms.length === 0) {
      return {
        text: 'All heavy trucks are maintaining nominal TPMS pressures (>= 98 PSI across all 4 axles).',
        mode: 'local-tools-fallback',
        toolsUsed: ['list_vehicles'],
        matchedPlates: [],
      };
    }
    return {
      text: `${lowTpms.length} heavy truck(s) report low TPMS readings (<98 PSI):\n\n${lowTpms
        .map((v) => `• ${v.plate} — Axle PSI [${v.tirePressurePsi.join(', ')}] on ${v.route}`)
        .join('\n')}`,
      mode: 'local-tools-fallback',
      toolsUsed: ['list_vehicles'],
      matchedPlates: lowTpms.map((v) => v.plate),
    };
  }

  if (q.includes('idle') || q.includes('offline') || q.includes('yard')) {
    const [idleRes, offlineRes] = await Promise.all([
      tools.list_vehicles({ status: 'idle' }),
      tools.list_vehicles({ status: 'offline' }),
    ]);
    const parked = [...idleRes.vehicles, ...offlineRes.vehicles];
    if (parked.length === 0) {
      return {
        text: 'All fleet vehicles are currently active or in transit with live cellular telemetry.',
        mode: 'local-tools-fallback',
        toolsUsed: ['list_vehicles'],
        matchedPlates: [],
      };
    }
    return {
      text: `${parked.length} non-moving unit(s) detected:\n\n${parked
        .map((v) => `• ${v.plate} (${v.status.toUpperCase()}) — ${v.route}`)
        .join('\n')}`,
      mode: 'local-tools-fallback',
      toolsUsed: ['list_vehicles'],
      matchedPlates: parked.map((v) => v.plate),
    };
  }

  if (q.includes('cost') || q.includes('diesel') || q.includes('ev') || q.includes('compare')) {
    const res = await tools.compare_cost_per_km();
    return {
      text: `Live Fleet Operating Cost Breakdown:\n\n• Diesel Fleet (${res.dieselCount} units): ₹${res.dieselAvgCostPerKm}/km average\n• Electric Fleet (${res.evCount} units): ₹${res.evAvgCostPerKm}/km average\n• Net EV Advantage: ${res.evSavingsPct}% lower per-kilometer energy cost.\n\nHighest-cost unit: ${res.highestCostUnit?.plate} (₹${res.highestCostUnit?.costPerKm}/km on ${res.highestCostUnit?.corridor}).`,
      mode: 'local-tools-fallback',
      toolsUsed: ['compare_cost_per_km'],
      matchedPlates: res.plates,
    };
  }

  if (q.includes('nh-48') || q.includes('nh-44') || q.includes('nh-16') || q.includes('corridor')) {
    const target = q.includes('nh-48')
      ? 'NH-48'
      : q.includes('nh-44')
        ? 'NH-44'
        : q.includes('nh-16')
          ? 'NH-16'
          : 'ALL';
    const res = await tools.corridor_summary({ corridor: target });
    if (target === 'ALL') {
      const lines = res.summaries.map(
        (s) =>
          `• ${s.corridor}: ${s.totalUnits} units (${s.active} active, ${s.idle} idle, ${s.alertUnits} alert) · ${s.avgSpeedKmh} km/h avg · ${s.openDtcs} open DTCs`
      );
      return {
        text: `All Freight Corridors Overview:\n\n${lines.join('\n')}`,
        mode: 'local-tools-fallback',
        toolsUsed: ['corridor_summary'],
        matchedPlates: [],
      };
    }
    const s = res.summaries[0];
    const lines = s.units.map(
      (u) => `• ${u.plate} — ${u.status.toUpperCase()} | ${u.speed} km/h | Fuel/SoC ${Math.round(u.fuelLevel)}% | ${u.route}`
    );
    return {
      text: `${s.corridor} Corridor Snapshot (${s.totalUnits} units, avg ${s.avgSpeedKmh} km/h, ${s.openDtcs} open DTCs):\n\n${lines.join('\n')}`,
      mode: 'local-tools-fallback',
      toolsUsed: ['corridor_summary'],
      matchedPlates: res.plates,
    };
  }

  if (q.includes('driver') || q.includes('safety') || q.includes('score')) {
    const res = await tools.list_vehicles();
    const sorted = [...res.vehicles].sort((a, b) => b.driverScore - a.driverScore);
    const top = sorted.slice(0, 3);
    const bottom = sorted[sorted.length - 1];
    return {
      text: `Top Fleet Drivers by Safety Score:\n\n${top
        .map((v, i) => `${i + 1}. ${v.driver} (${v.plate}) — ${v.driverScore}/100`)
        .join('\n')}\n\nCoaching Focus: ${bottom.driver} (${bottom.plate}) at ${bottom.driverScore}/100.`,
      mode: 'local-tools-fallback',
      toolsUsed: ['list_vehicles'],
      matchedPlates: top.map((v) => v.plate),
    };
  }

  const all = await tools.list_vehicles();
  const activeCount = all.vehicles.filter((v) => v.status === 'active').length;
  const faults = await tools.get_active_faults();
  return {
    text: `Fleet Overview: ${activeCount}/${all.count} vehicles are active across NH-48, NH-44, and NH-16, with ${faults.count} unresolved diagnostic alert(s).\n\nTry asking about critical faults, low fuel/EV battery units, Diesel vs EV cost per km, a specific plate, or corridor summaries.`,
    mode: 'local-tools-fallback',
    toolsUsed: ['list_vehicles', 'get_active_faults'],
    matchedPlates: [],
  };
}

export async function runAssistantQuery({
  prompt,
  store,
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_MODEL || DEFAULT_MODEL,
  fetchImpl = globalThis.fetch,
}) {
  const tools = createAiTools(store);
  const allVehicles = await store.listVehicles();
  const knownPlates = new Set(allVehicles.map((v) => v.plate));

  if (!apiKey || !fetchImpl) {
    return runLocalToolFallback(prompt, tools);
  }

  const systemInstruction =
    'You are AxlePulse Fleet AI, a commercial fleet operations analyst. ' +
    'You MUST call the provided tools to inspect live fleet data before answering. ' +
    'Never invent vehicle plates, speeds, temperatures, DTC codes, or costs. ' +
    'Answer concisely using ONLY facts returned by tool calls.';

  const contents = [{ role: 'user', parts: [{ text: prompt }] }];
  const toolsUsed = [];
  const toolResults = [];

  try {
    for (let round = 0; round < 4; round += 1) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          contents,
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini API HTTP ${res.status}`);
      }

      const data = await res.json();
      const candidateContent = data?.candidates?.[0]?.content;
      const parts = candidateContent?.parts || [];
      const functionCalls = parts.filter((p) => p.functionCall);

      if (functionCalls.length === 0) {
        const text = parts
          .map((p) => p.text)
          .filter(Boolean)
          .join('\n')
          .trim();
        if (!text) break;

        // Match plates explicitly mentioned in final answer OR returned by tools (capped at 6)
        const mentionedPlates = Array.from(knownPlates).filter((p) => text.includes(p));
        const toolPlates = extractPlatesFromToolResults(toolResults, knownPlates);
        const matchedPlates = (mentionedPlates.length > 0 ? mentionedPlates : toolPlates).slice(
          0,
          6
        );

        return {
          text,
          mode: 'gemini-tools',
          model,
          toolsUsed,
          matchedPlates,
        };
      }

      contents.push(candidateContent);
      const responseParts = [];
      for (const part of functionCalls) {
        const { name, args } = part.functionCall;
        const fn = tools[name];
        toolsUsed.push(name);
        const result = fn ? await fn(args || {}) : { error: `Unknown tool: ${name}` };
        toolResults.push(result);
        responseParts.push({
          functionResponse: {
            name,
            response: result,
          },
        });
      }
      contents.push({ role: 'user', parts: responseParts });
    }
  } catch (err) {
    console.warn('[aiEngine] Gemini tool-calling failed, falling back to local tools:', err.message);
  }

  return runLocalToolFallback(prompt, tools);
}
