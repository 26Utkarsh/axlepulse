import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '../server/src/store/memoryStore.js';
import { runAssistantQuery } from '../server/src/services/aiEngine.js';

const EVAL_CASES = [
  {
    name: '1. Critical faults and high coolant temp',
    prompt: 'Which vehicles have critical faults or high engine temp?',
    expectedTool: 'get_active_faults',
    expectedPlates: ['KA-01-AG-9034'],
  },
  {
    name: '2. Specific plate lookup (KA-01-AG-9034)',
    prompt: 'Give me live telemetry for KA-01-AG-9034',
    expectedTool: 'get_vehicle',
    expectedPlates: ['KA-01-AG-9034'],
  },
  {
    name: '3. Specific plate lookup (MH-12-TR-4821)',
    prompt: 'Check status of MH-12-TR-4821',
    expectedTool: 'get_vehicle',
    expectedPlates: ['MH-12-TR-4821'],
  },
  {
    name: '4. Low fuel / low EV battery query',
    prompt: 'Show low fuel or low battery vehicles',
    expectedTool: 'list_vehicles',
    expectedPlates: ['DL-1G-BT-7741', 'KA-51-EV-8812'],
  },
  {
    name: '5. Diesel vs EV cost comparison',
    prompt: 'Compare Diesel vs EV operating cost per km',
    expectedTool: 'compare_cost_per_km',
    expectedPlates: ['KA-01-AG-9034'],
  },
  {
    name: '6. NH-48 corridor snapshot',
    prompt: 'Summarize fleet activity on NH-48',
    expectedTool: 'corridor_summary',
    expectedPlates: ['MH-12-TR-4821', 'GJ-01-EV-2219', 'DL-1G-BT-7741', 'MH-04-DK-6180'],
  },
  {
    name: '7. NH-44 corridor snapshot',
    prompt: 'Summarize NH-44 corridor status',
    expectedTool: 'corridor_summary',
    expectedPlates: ['KA-01-AG-9034', 'TS-07-EV-5502', 'KA-51-EV-8812'],
  },
  {
    name: '8. NH-16 corridor snapshot',
    prompt: 'How are vehicles doing on NH-16?',
    expectedTool: 'corridor_summary',
    expectedPlates: ['TN-09-CX-3310', 'WB-25-KL-1198', 'AP-39-TR-7045'],
  },
  {
    name: '9. All-corridors overview',
    prompt: 'Give me an all corridor summary',
    expectedTool: 'corridor_summary',
    expectedPlates: [],
  },
  {
    name: '10. Driver safety score rankings',
    prompt: 'Who are the top-performing drivers today?',
    expectedTool: 'list_vehicles',
    expectedPlates: ['GJ-01-EV-2219', 'TS-07-EV-5502', 'TN-09-CX-3310'],
  },
  {
    name: '11. TPMS tire pressure check',
    prompt: 'Check TPMS tire pressure warnings across heavy trucks',
    expectedTool: 'list_vehicles',
    expectedPlates: ['KA-01-AG-9034'],
  },
  {
    name: '12. Unknown plate graceful handling',
    prompt: 'Inspect ZZ-99-XX-0000',
    expectedTool: 'get_vehicle',
    expectedPlates: [],
  },
  {
    name: '13. Idle and offline units query',
    prompt: 'Which vehicles are idle or offline in the yard?',
    expectedTool: 'list_vehicles',
    expectedPlates: ['MH-04-DK-6180', 'AP-39-TR-7045'],
  },
];

describe('Fleet AI Assistant tool-calling evals (13 cases)', () => {
  it.each(EVAL_CASES)('$name', async ({ prompt, expectedTool, expectedPlates }) => {
    const store = createMemoryStore();
    const res = await runAssistantQuery({ prompt, store, apiKey: '' });

    expect(res.toolsUsed).toContain(expectedTool);
    for (const plate of expectedPlates) {
      expect(res.matchedPlates).toContain(plate);
    }
    if (expectedPlates.length === 0) {
      expect(res.matchedPlates).toEqual([]);
    }
  });
});
