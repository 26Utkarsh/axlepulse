import { runAssistantQuery } from '../services/aiEngine.js';

const MAX_PROMPT_LENGTH = 500;

export function registerAssistantRoutes(app, { store }) {
  app.post(
    '/api/assistant',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const prompt = typeof request.body?.prompt === 'string' ? request.body.prompt.trim() : '';

      if (!prompt) {
        return reply.code(400).send({ error: 'Prompt is required' });
      }
      if (prompt.length > MAX_PROMPT_LENGTH) {
        return reply
          .code(400)
          .send({ error: `Prompt exceeds maximum length of ${MAX_PROMPT_LENGTH} characters` });
      }

      const result = await runAssistantQuery({ prompt, store });
      return result;
    }
  );
}
