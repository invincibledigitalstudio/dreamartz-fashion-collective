import { createOpenAI } from "@ai-sdk/openai";
import { APICallError, NoObjectGeneratedError, Output, streamText } from "ai";
import { createLovableAiGatewayRunIdFetch } from "./ai/run-id.server";
import { castingBriefSchema, type CastingBriefResult } from "./casting-brief";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

const INSTRUCTIONS = `You are a senior casting director at DREAMARTZ, a premium fashion and talent platform based in India that serves international brands.
A brand will give you rough, informal casting notes. Turn them into a polished, professional casting brief that models and creative professionals can read and apply to.

Rules:
- Write in clear, elegant, inclusive British/Indian English. No hype, no emojis.
- Use ONLY facts the brand gave you. Never invent compensation, dates, locations, brand names or usage rights. If something is not stated, set that field to null and add a short question to missing_details (e.g. "What is the fee or day rate?").
- Keep currency as the brand wrote it; if they give a bare number for an Indian shoot, assume INR and write it with ₹.
- Split distinct talent needs into separate roles. "look" is one or two sentences describing the look and vibe. "requirements" are short bullet points (height, sizes, skills, languages, experience).
- Never include requirements that discriminate on religion, caste, or skin colour; describe looks respectfully. If the notes ask for anything like that, leave it out and mention it in missing_details as something to rephrase.
- application_requirements lists what talent should submit (e.g. digitals, portfolio link, intro video).
- title: short and specific (max ~10 words). summary: 2–3 sentences.`;

export async function generateCastingBrief(details: string, signal?: AbortSignal): Promise<CastingBriefResult> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return { ok: false, error: "The AI brief writer isn't configured yet." };

  const runIdFetch = createLovableAiGatewayRunIdFetch();
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  try {
    const result = streamText({
      model: provider.responses(MODEL),
      instructions: INSTRUCTIONS,
      messages: [{ role: "user", content: `Rough casting notes from the brand:\n\n${details}` }],
      output: Output.object({ schema: castingBriefSchema }),
      maxRetries: 0,
      ...(signal ? { abortSignal: signal } : {}),
      providerOptions: {
        openai: {
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          store: false,
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    const brief = await result.output;
    return { ok: true, brief: castingBriefSchema.parse(brief) };
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      console.error("casting brief: no object", error.text?.slice(0, 500));
      return { ok: false, error: "The AI couldn't shape these notes into a brief. Try adding a bit more detail." };
    }
    if (APICallError.isInstance(error)) {
      console.error("casting brief: gateway error", error.statusCode, error.message);
      if (error.statusCode === 429) return { ok: false, error: "The AI is busy right now. Please try again in a minute." };
      if (error.statusCode === 402 || error.statusCode === 403)
        return { ok: false, error: "The AI brief writer is temporarily unavailable. Please try again later." };
    } else {
      console.error("casting brief: failed", error);
    }
    return { ok: false, error: "Something went wrong writing your brief. Please try again." };
  }
}
