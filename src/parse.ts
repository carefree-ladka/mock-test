import type { Paper, Question } from "./types";

export const SAMPLE_PROMPT = `Create a mock test for SSC CGL on the topic: <TOPIC>.
Give exactly <N> questions at SSC CGL Tier 1 difficulty.
Reply with ONLY valid JSON (no markdown, no commentary) in this exact shape:

{
  "title": "Percentage - Mock 1",
  "durationMins": 15,
  "marksCorrect": 2,
  "marksWrong": 0.5,
  "questions": [
    {
      "text": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "B",
      "explanation": "Short step-by-step solution"
    }
  ]
}

Rules: exactly 4 options per question, "answer" is a single letter A-D,
double-check every answer by solving it twice, no duplicate questions.`;

export const SAMPLE_JSON = `{
  "title": "Percentage - Mock 1",
  "durationMins": 15,
  "marksCorrect": 2,
  "marksWrong": 0.5,
  "questions": [
    {
      "text": "The difference between 41% of a number and 33% of that number is 960. What is 33.33% of that number?",
      "options": ["3000", "5000", "4000", "6000"],
      "answer": "C",
      "explanation": "8% of N = 960, so N = 12000. 33.33% = 1/3, so 12000/3 = 4000."
    }
  ]
}`;

function stripFences(s: string): string {
  let t = s.trim();
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (m) t = m[1].trim();
  // smart quotes sometimes sneak in from chat UIs
  return t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
}

const clean = (v: unknown) => String(v ?? "").trim();
const stripPrefix = (s: string) => s.replace(/^\(?[A-Fa-f][).:]\s+/, "");

function resolveAnswer(raw: unknown, options: string[]): number {
  if (typeof raw === "number") {
    // 1-based (1..n), since that is what humans/ChatGPT write
    if (Number.isInteger(raw) && raw >= 1 && raw <= options.length) return raw - 1;
    return -1;
  }
  const s = clean(raw);
  const letter = s.match(/^\(?([A-Fa-f])\)?[.:)]?$/);
  if (letter) {
    const i = letter[1].toUpperCase().charCodeAt(0) - 65;
    return i < options.length ? i : -1;
  }
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    if (n >= 1 && n <= options.length) return n - 1;
  }
  const lower = s.toLowerCase();
  const byText = options.findIndex((o) => o.toLowerCase() === lower);
  if (byText >= 0) return byText;
  // "B) 5000" style
  const m = s.match(/^\(?([A-Fa-f])[).:]\s/);
  if (m) {
    const i = m[1].toUpperCase().charCodeAt(0) - 65;
    return i < options.length ? i : -1;
  }
  return -1;
}

export type ParseResult =
  | { ok: true; paper: Paper; warnings: string[] }
  | { ok: false; errors: string[] };

export function parsePaper(input: string): ParseResult {
  const text = stripFences(input);
  if (!text) return { ok: false, errors: ["Paste some JSON first."] };

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return {
      ok: false,
      errors: [
        "This is not valid JSON: " + (e as Error).message,
        "Tip: ask ChatGPT to reply with JSON only, no commentary.",
      ],
    };
  }

  const obj: Record<string, unknown> = Array.isArray(data)
    ? { questions: data }
    : (data as Record<string, unknown>);
  const rawQs = obj?.questions;
  if (!Array.isArray(rawQs) || rawQs.length === 0) {
    return { ok: false, errors: ['Expected a "questions" array with at least one question.'] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const questions: Question[] = [];

  rawQs.forEach((q: any, i: number) => {
    const n = i + 1;
    const qText = clean(q?.text ?? q?.question);
    const opts = Array.isArray(q?.options) ? q.options.map((o: unknown) => stripPrefix(clean(o))) : [];
    if (!qText) return void errors.push(`Q${n}: missing "text".`);
    if (opts.length < 2) return void errors.push(`Q${n}: needs at least 2 "options".`);
    if (opts.some((o: string) => !o)) return void errors.push(`Q${n}: has an empty option.`);
    const ans = resolveAnswer(q?.answer ?? q?.correct, opts);
    if (ans < 0) return void errors.push(`Q${n}: "answer" must be a letter A-${String.fromCharCode(64 + opts.length)} (got ${JSON.stringify(q?.answer)}).`);
    if (opts.length !== 4) warnings.push(`Q${n}: has ${opts.length} options (usually 4).`);
    questions.push({
      text: qText,
      options: opts,
      answer: ans,
      explanation: clean(q?.explanation) || undefined,
      section: clean(q?.section) || undefined,
    });
  });

  if (errors.length) return { ok: false, errors: errors.slice(0, 12) };

  const num = (v: unknown, d: number) => {
    const x = typeof v === "string" ? parseFloat(v) : (v as number);
    return Number.isFinite(x) && x >= 0 ? x : d;
  };
  const marksCorrect = num(obj.marksCorrect ?? obj.marksPerQuestion, 2);
  const marksWrong = Math.abs(num(obj.marksWrong ?? obj.negativeMarks, 0.5));
  const durationMins = Math.max(1, Math.round(num(obj.durationMins ?? obj.duration, Math.max(1, Math.ceil(questions.length * 0.6)))));

  return {
    ok: true,
    warnings,
    paper: {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: clean(obj.title) || "Untitled Mock",
      durationMins,
      marksCorrect,
      marksWrong,
      questions,
      createdAt: Date.now(),
    },
  };
}

export function scoreAttempt(paper: Paper, answers: (number | null)[]) {
  let correct = 0, wrong = 0, skipped = 0;
  paper.questions.forEach((q, i) => {
    const a = answers[i];
    if (a === null || a === undefined) skipped++;
    else if (a === q.answer) correct++;
    else wrong++;
  });
  const score = correct * paper.marksCorrect - wrong * paper.marksWrong;
  const maxScore = paper.questions.length * paper.marksCorrect;
  return { correct, wrong, skipped, score, maxScore };
}
