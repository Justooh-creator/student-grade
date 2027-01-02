import { expect, it } from "vitest";
import { cleanInk, inkOpacity } from "./signatureInk";

it("keeps blue pen ink opaque", () => { expect(inkOpacity(30, 70, 190, 250)).toBe(255); });
it("keeps purple stamp ink opaque", () => { expect(inkOpacity(150, 50, 175, 250)).toBe(255); });
it("keeps red and green stamp ink", () => {
  expect(inkOpacity(210, 60, 60, 250)).toBe(255);
  expect(inkOpacity(40, 170, 70, 250)).toBe(255);
});
it("removes white paper and neutral light shadows", () => {
  expect(inkOpacity(255, 255, 255, 250)).toBe(0);
  expect(inkOpacity(220, 220, 220, 250)).toBe(0);
});

/** A phone photo of cream paper with a left-to-right shadow, a dark table edge on the right and a pen stroke. */
function photo(w = 200, h = 120) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, shade = 1 - 0.35 * (x / w);
    px[o] = 245 * shade; px[o + 1] = 238 * shade; px[o + 2] = 215 * shade; px[o + 3] = 255;
    if (x >= w - 6) { px[o] = 40; px[o + 1] = 30; px[o + 2] = 25; }
    if (y >= 50 && y <= 52 && x >= 60 && x <= 140) { px[o] = 35 * shade; px[o + 1] = 60 * shade; px[o + 2] = 170 * shade; }
  }
  return { px, w, h };
}

it("crops tightly to the pen stroke, ignoring shadow, paper tint and the table edge", () => {
  const { px, w, h } = photo();
  const box = cleanInk(px, w, h);
  expect(box).not.toBeNull();
  expect(box!.minX).toBeGreaterThanOrEqual(58); expect(box!.maxX).toBeLessThanOrEqual(142);
  expect(box!.minY).toBeGreaterThanOrEqual(48); expect(box!.maxY).toBeLessThanOrEqual(54);
});
it("leaves the paper fully transparent and the ink solid", () => {
  const { px, w, h } = photo();
  cleanInk(px, w, h);
  const alpha = (x: number, y: number) => px[(y * w + x) * 4 + 3];
  expect(alpha(10, 10)).toBe(0); expect(alpha(180, 100)).toBe(0); expect(alpha(198, 60)).toBe(0);
  expect(alpha(100, 51)).toBe(255); expect(alpha(138, 51)).toBe(255);
});
it("keeps a faint ballpoint line visible", () => {
  const w = 120, h = 60, px = new Uint8ClampedArray(w * h * 4).fill(250);
  for (let x = 20; x < 100; x++) { const o = (30 * w + x) * 4; px[o] = 150; px[o + 1] = 160; px[o + 2] = 215; }
  const box = cleanInk(px, w, h);
  expect(box).toEqual({ minX: 20, minY: 30, maxX: 99, maxY: 30 });
  expect(px[(30 * w + 60) * 4 + 3]).toBeGreaterThanOrEqual(200);
});
it("reports no ink on a blank sheet", () => {
  expect(cleanInk(new Uint8ClampedArray(50 * 50 * 4).fill(240), 50, 50)).toBeNull();
});
