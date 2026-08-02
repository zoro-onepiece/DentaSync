import { GoogleGenAI } from '@google/genai';
import { config } from '../config/index.js';
import { HttpError } from '../utils/http.js';

let client = null;
function getClient() {
  if (!config.gemini.apiKey) {
    throw new HttpError(503, 'AI is not configured. Set GEMINI_API_KEY on the server.');
  }
  if (!client) client = new GoogleGenAI({ apiKey: config.gemini.apiKey });
  return client;
}

/** True when the error looks like a Gemini rate-limit / quota response. */
const isRateLimit = (err) =>
  err?.status === 429 || /RESOURCE_EXHAUSTED|429|rate limit|quota/i.test(err?.message || '');

/**
 * Send a prompt to Gemini and return the plain-text response.
 *
 * Fails fast and predictably: the request is bounded by `config.gemini.timeoutMs`
 * (a hung network call rejects rather than hanging the HTTP request), and known
 * failure modes are mapped to actionable HttpErrors the global handler can surface.
 */
export async function generate(prompt, systemInstruction) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.gemini.timeoutMs);

  try {
    const call = getClient().models.generateContent({
      model: config.gemini.model,
      contents: prompt,
      config: {
        abortSignal: controller.signal,
        ...(systemInstruction ? { systemInstruction } : {}),
      },
    });

    // Guaranteed fast-fail even if the SDK ignores the abort signal.
    const timeout = new Promise((_, reject) => {
      controller.signal.addEventListener('abort', () =>
        reject(new HttpError(504, 'The AI service took too long to respond. Please try again.'))
      );
    });

    const res = await Promise.race([call, timeout]);
    return res.text;
  } catch (err) {
    if (err instanceof HttpError) throw err; // 503 not-configured, 504 timeout
    if (controller.signal.aborted) {
      throw new HttpError(504, 'The AI service took too long to respond. Please try again.');
    }
    if (isRateLimit(err)) {
      throw new HttpError(429, 'AI service rate limit reached. Please try again in a few moments.');
    }
    // Surface the real SDK cause (e.g. invalid model name) for local debugging.
    console.error('[AI Service Error]:', err);
    throw new HttpError(503, 'The AI service is temporarily unavailable.');
  } finally {
    clearTimeout(timer);
  }
}
