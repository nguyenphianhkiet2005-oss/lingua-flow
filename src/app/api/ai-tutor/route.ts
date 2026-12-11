import OpenAI from "openai";
import { NextResponse, type NextRequest } from "next/server";
import { checkAiTutorRateLimit } from "@/lib/ai/rate-limit";
import { createTutorSystemPrompt } from "@/lib/ai/tutor-prompts";
import { AI_TUTOR_ACTIONS, type AiTutorAction } from "@/types/ai-tutor";

const supportedLanguages = new Set([
  "English",
  "Vietnamese",
  "Japanese",
  "Korean",
  "Chinese (Simplified)",
  "Chinese (Traditional)",
  "Spanish",
  "French",
  "German",
]);

const responseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    translation: { type: "string" },
    explanation: {
      type: "object",
      additionalProperties: false,
      properties: {
        meaning: { type: "string" },
        intent: { type: "string" },
        usage: { type: "string" },
      },
      required: ["meaning", "intent", "usage"],
    },
    vocabulary: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          term: { type: "string" },
          meaning: { type: "string" },
          kind: { type: "string", enum: ["word", "collocation", "phrasal verb", "idiom"] },
          example: { type: "string" },
          exampleTranslation: { type: "string" },
        },
        required: ["term", "meaning", "kind", "example", "exampleTranslation"],
      },
    },
    grammar: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          structure: { type: "string" },
          explanation: { type: "string" },
          whyHere: { type: "string" },
          example: { type: "string" },
          exampleTranslation: { type: "string" },
        },
        required: ["structure", "explanation", "whyHere", "example", "exampleTranslation"],
      },
    },
    structure: {
      type: "object",
      additionalProperties: false,
      properties: {
        subject: { type: "string" },
        predicate: { type: "string" },
        objects: { type: "string" },
        clauses: { type: "string" },
        explanation: { type: "string" },
      },
      required: ["subject", "predicate", "objects", "clauses", "explanation"],
    },
    expression: {
      type: "object",
      additionalProperties: false,
      properties: {
        expression: { type: "string" },
        tone: { type: "string" },
        register: { type: "string" },
        explanation: { type: "string" },
      },
      required: ["expression", "tone", "register", "explanation"],
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          question: { type: "string" },
          choices: { type: "array", items: { type: "string" } },
          correctAnswer: { type: "integer" },
          explanation: { type: "string" },
        },
        required: ["question", "choices", "correctAnswer", "explanation"],
      },
    },
  },
  required: ["translation", "explanation", "vocabulary", "grammar", "structure", "expression", "questions"],
};

function isTutorAction(value: unknown): value is AiTutorAction {
  return typeof value === "string" && AI_TUTOR_ACTIONS.some((action) => action === value);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) {
        return NextResponse.json({ error: "Requests must come from the LinguaFlow site." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "The request origin is invalid." }, { status: 403 });
    }
  }

  const rawBody = await request.text();
  if (rawBody.length > 12_000) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Send a valid JSON request." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const { action, sentence, targetLanguage } = body as Record<string, unknown>;
  if (!isTutorAction(action)) {
    return NextResponse.json({ error: "Choose one of the supported learning actions." }, { status: 400 });
  }
  if (typeof sentence !== "string" || !sentence.trim() || sentence.length > 500) {
    return NextResponse.json({ error: "Select a sentence of 1 to 500 characters." }, { status: 400 });
  }
  if (typeof targetLanguage !== "string" || !supportedLanguages.has(targetLanguage)) {
    return NextResponse.json({ error: "Choose a supported target language." }, { status: 400 });
  }

  const rateLimit = checkAiTutorRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "You've reached the AI Tutor request limit. Please wait before trying again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfter),
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  if (process.env.LINGUAFLOW_AI_MODE !== "remote") {
    return NextResponse.json(
      { error: "Remote AI is disabled by LinguaFlow's $0/month budget policy. Local deterministic mode is active." },
      { status: 503 },
    );
  }

  // Remote mode is an explicitly disabled, server-only integration. Origin is
  // a browser hint, not authentication. Require a separately configured
  // internal token and a trusted proxy flag before any paid provider call.
  const internalToken = process.env.LINGUAFLOW_AI_INTERNAL_TOKEN;
  const trustedProxy = process.env.LINGUAFLOW_TRUSTED_PROXY === "true";
  if (!trustedProxy || !internalToken || request.headers.get("authorization") !== "Bearer " + internalToken) {
    return NextResponse.json({ error: "Remote AI requires an authenticated trusted server integration and is unavailable in this deployment." }, { status: 403 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI Tutor is not configured yet. Add OPENAI_API_KEY to the server's .env.local file and restart the app." },
      {
        status: 503,
        headers: {
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      },
    );
  }

  try {
    const openai = new OpenAI({ apiKey });
    const response = await openai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      store: false,
      input: [
        { role: "system", content: createTutorSystemPrompt(action, targetLanguage) },
        {
          role: "user",
          content: JSON.stringify({ sentence: sentence.trim(), targetLanguage }),
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "linguaflow_tutor_response",
          strict: true,
          schema: responseSchema,
        },
      },
    });

    if (!response.output_text) {
      return NextResponse.json({ error: "The AI returned an empty response. Please try again." }, { status: 502 });
    }

    let result: unknown;
    try {
      result = JSON.parse(response.output_text);
    } catch {
      return NextResponse.json({ error: "The AI returned an unreadable response. Please try again." }, { status: 502 });
    }
    if (
      action === "practice" &&
      (!result ||
        typeof result !== "object" ||
        !("questions" in result) ||
        !Array.isArray(result.questions) ||
        result.questions.length !== 3 ||
        result.questions.some(
          (question) =>
            !question ||
            typeof question !== "object" ||
            !("choices" in question) ||
            !Array.isArray(question.choices) ||
            question.choices.length !== 4 ||
            !("correctAnswer" in question) ||
            typeof question.correctAnswer !== "number" ||
            question.correctAnswer < 0 ||
            question.correctAnswer > 3,
        ))
    ) {
      return NextResponse.json({ error: "The AI response did not contain valid practice questions. Please try again." }, { status: 502 });
    }

    return NextResponse.json(
      { result },
      {
        headers: {
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      },
    );
  } catch (error) {
    if (error instanceof OpenAI.APIError) {
      const status = error.status === 429 ? 429 : error.status === 401 ? 503 : 502;
      const message = error.status === 429
        ? "The AI tutor is busy or has reached its usage limit. Please try again later."
        : error.status === 401
          ? "The server's OpenAI configuration was rejected. Check OPENAI_API_KEY."
          : "The AI tutor could not complete that request. Please try again.";
      return NextResponse.json({ error: message }, { status });
    }

    return NextResponse.json({ error: "Something went wrong while generating your lesson. Please try again." }, { status: 500 });
  }
}
