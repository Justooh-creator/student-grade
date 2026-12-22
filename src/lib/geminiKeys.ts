/** Up to five Google Gemini keys for the register scanner, in rollover order, without duplicates. */
export const MAX_GEMINI_KEYS = 5;

export function collectGeminiKeys(env: Record<string, string | undefined>): string[] {
  const names = ["GEMINI_API", "GEMINI_API_KEY", ...Array.from({ length: MAX_GEMINI_KEYS }, (_, i) => `GEMINI_API_KEY_${i + 1}`)];
  const keys: string[] = [];
  for (const name of names) {
    for (const part of (env[name] ?? "").split(/[\s,;]+/)) {
      const key = part.trim();
      if (key && !keys.includes(key)) keys.push(key);
    }
  }
  return keys.slice(0, MAX_GEMINI_KEYS);
}

export type ScanStep = "done" | "next-key" | "next-model" | "stop";

/** What to do after one answer from Google: quota or a rejected key rolls to the next key, a busy or retired model to the next model. */
export function scanStep(status: number, body = ""): ScanStep {
  if (status >= 200 && status < 300) return "done";
  if (status === 429 || status === 401 || status === 403) return "next-key";
  if (status === 400 && /api[ _-]?key/i.test(body)) return "next-key";
  if (status === 404 || status >= 500) return "next-model";
  return "stop";
}

export interface ScanAnswer { status: number; body: string }

/**
 * Try each model with each key in turn until one answers. Returns the successful answer,
 * or the last failure so the caller can explain the real cause.
 */
export async function scanCascade<T extends ScanAnswer>(
  keys: string[], models: string[], call: (key: string, model: string) => Promise<T | null>,
): Promise<{ answer: T | null; attempts: number }> {
  const rejected = new Set<string>();
  let last: T | null = null;
  let attempts = 0;
  for (const model of models) {
    for (const key of keys) {
      if (rejected.has(key)) continue;
      attempts++;
      const answer = await call(key, model);
      if (!answer) continue; // network failure: try the next key
      last = answer;
      const step = scanStep(answer.status, answer.body);
      if (step === "done" || step === "stop") return { answer, attempts };
      if (step === "next-model") break;
      if (answer.status !== 429) rejected.add(key);
    }
  }
  return { answer: last, attempts };
}
