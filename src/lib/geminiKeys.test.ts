import { describe, expect, it } from "vitest";
import { collectGeminiKeys, scanCascade, scanStep } from "./geminiKeys";

const answer = (status: number, body = "") => ({ status, body });

describe("scanner backup keys", () => {
  it("reads comma-separated and numbered keys in order, without duplicates, five at most", () => {
    expect(collectGeminiKeys({ GEMINI_API: "k1, k2", GEMINI_API_KEY: "k2", GEMINI_API_KEY_1: "k3", GEMINI_API_KEY_3: "k4", GEMINI_API_KEY_4: "k5", GEMINI_API_KEY_5: "k6" }))
      .toEqual(["k1", "k2", "k3", "k4", "k5"]);
    expect(collectGeminiKeys({})).toEqual([]);
  });

  it("rolls to the next key on quota or a rejected key, and to the next model when busy or retired", () => {
    expect(scanStep(200)).toBe("done");
    expect(scanStep(429)).toBe("next-key");
    expect(scanStep(403)).toBe("next-key");
    expect(scanStep(400, "API key not valid")).toBe("next-key");
    for (const s of [404, 500, 502, 503, 504]) expect(scanStep(s)).toBe("next-model");
    expect(scanStep(400, "bad image")).toBe("stop");
  });

  it("uses key 2 when key 1 has reached its limit", async () => {
    const calls: string[] = [];
    const r = await scanCascade(["k1", "k2", "k3"], ["m1", "m2"], async (k, m) => { calls.push(`${k}/${m}`); return answer(k === "k1" ? 429 : 200); });
    expect(r.answer?.status).toBe(200);
    expect(calls).toEqual(["k1/m1", "k2/m1"]);
  });

  it("goes through all five keys before reporting the limit", async () => {
    const calls: string[] = [];
    const keys = ["k1", "k2", "k3", "k4", "k5"];
    const r = await scanCascade(keys, ["m1"], async (k) => { calls.push(k); return answer(429); });
    expect(calls).toEqual(keys);
    expect(r.answer?.status).toBe(429);
  });

  it("moves to the next model when one is busy and skips a rejected key afterwards", async () => {
    const calls: string[] = [];
    const r = await scanCascade(["bad", "good"], ["m1", "m2"], async (k, m) => {
      calls.push(`${k}/${m}`);
      if (k === "bad") return answer(403);
      return answer(m === "m1" ? 503 : 200);
    });
    expect(calls).toEqual(["bad/m1", "good/m1", "good/m2"]);
    expect(r.answer?.status).toBe(200);
  });

  it("keeps going after a network failure", async () => {
    const r = await scanCascade(["k1", "k2"], ["m1"], async (k) => (k === "k1" ? null : answer(200)));
    expect(r.answer?.status).toBe(200);
  });
});
