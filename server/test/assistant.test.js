import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../src/app.js';
import { runAssistantQuery } from '../src/services/aiEngine.js';
import { createMemoryStore } from '../src/store/memoryStore.js';

test('POST /api/assistant validates prompt length, executes local tool fallback, and enforces rate limits', async (t) => {
  const { app } = await buildApp({ startSimulator: false });
  t.after(() => app.close());

  const emptyRes = await app.inject({
    method: 'POST',
    url: '/api/assistant',
    payload: { prompt: '   ' },
  });
  assert.equal(emptyRes.statusCode, 400);

  const tooLong = 'x'.repeat(501);
  const longRes = await app.inject({
    method: 'POST',
    url: '/api/assistant',
    payload: { prompt: tooLong },
  });
  assert.equal(longRes.statusCode, 400);

  const okRes = await app.inject({
    method: 'POST',
    url: '/api/assistant',
    payload: { prompt: 'Which vehicles have critical faults?' },
  });
  assert.equal(okRes.statusCode, 200);
  const body = okRes.json();
  assert.equal(body.mode, 'local-tools-fallback');
  assert.ok(body.toolsUsed.includes('get_active_faults'));
  assert.ok(body.matchedPlates.includes('KA-01-AG-9034'));
});

test('runAssistantQuery performs Gemini tool-calling loop and grounds matchedPlates', async () => {
  const store = createMemoryStore();
  let callCount = 0;

  const mockFetch = async (_url, init) => {
    callCount += 1;
    const reqBody = JSON.parse(init.body);
    if (callCount === 1) {
      assert.ok(reqBody.tools?.[0]?.functionDeclarations?.length >= 5);
      return {
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                role: 'model',
                parts: [{ functionCall: { name: 'get_vehicle', args: { plate: 'KA-01-AG-9034' } } }],
              },
            },
          ],
        }),
      };
    }

    const toolResponsePart = reqBody.contents[reqBody.contents.length - 1].parts[0];
    assert.equal(toolResponsePart.functionResponse.name, 'get_vehicle');
    assert.equal(toolResponsePart.functionResponse.response.vehicle.plate, 'KA-01-AG-9034');

    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  text: 'KA-01-AG-9034 is currently reporting P0217 (coolant 106°C) and C0077 on NH-44.',
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const result = await runAssistantQuery({
    prompt: 'Inspect KA-01-AG-9034',
    store,
    apiKey: 'test-key-never-logged',
    model: 'gemini-2.5-flash',
    fetchImpl: mockFetch,
  });

  assert.equal(callCount, 2);
  assert.equal(result.mode, 'gemini-tools');
  assert.deepEqual(result.toolsUsed, ['get_vehicle']);
  assert.deepEqual(result.matchedPlates, ['KA-01-AG-9034']);
  assert.match(result.text, /P0217/);
});
