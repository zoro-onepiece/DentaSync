import { z } from 'zod';
import { asyncHandler, ok, HttpError } from '../utils/http.js';
import { generate } from '../services/aiService.js';
import { buildUserContext, buildSystemInstruction } from '../services/aiContext.js';

const parse = (schema, body) => {
  const r = schema.safeParse(body);
  if (!r.success) throw new HttpError(400, 'Invalid request', r.error.flatten().fieldErrors);
  return r.data;
};

const summarizeSchema = z.object({
  notes: z.string().min(1, 'notes is required'),
});

export const summarizeNotes = asyncHandler(async (req, res) => {
  const { notes } = parse(summarizeSchema, req.body);
  const summary = await generate(
    `Summarize the following dental consultation notes into a concise clinical summary with key findings, diagnosis, and follow-up actions:\n\n${notes}`,
    'You are a clinical assistant for a dental practice. Be concise and factual. Do not invent details that are not present in the notes.'
  );
  return ok(res, { summary });
});

const suggestSlotsSchema = z.object({
  preferences: z.string().optional(),
  availableSlots: z.array(z.string()).min(1, 'availableSlots is required'),
});

export const suggestSlots = asyncHandler(async (req, res) => {
  const { preferences, availableSlots } = parse(suggestSlotsSchema, req.body);
  const suggestions = await generate(
    `Given these available appointment slots:\n${availableSlots.join('\n')}\n\nPatient preferences: ${preferences || 'none stated'}\n\nRecommend the best 3 slots and briefly explain why each fits.`,
    'You are a scheduling assistant for a dental clinic. Only recommend slots from the provided list.'
  );
  return ok(res, { suggestions });
});

const chatSchema = z.object({
  message: z.string().min(1, 'message is required'),
});

// Grounded chat: the caller's own tenant-scoped records are injected into the
// system instruction so the model answers about *their* data (see aiContext.js).
export const patientChat = asyncHandler(async (req, res) => {
  const { message } = parse(chatSchema, req.body);
  const context = await buildUserContext(req.user, req.clinicId);
  const reply = await generate(message, buildSystemInstruction(req.user, context));
  return ok(res, { reply });
});
