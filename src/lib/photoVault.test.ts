import { describe, expect, it } from "vitest";
import { attachPhotos, changedPhotos, photoKey, vaultGetMany, vaultPut } from "./photoVault";

describe("device photo vault", () => {
  it("saves only new or changed photos", () => {
    const prev = [{ id: "a", photo: "one" }, { id: "b" }, { id: "c", photo: "three" }];
    const next = [{ id: "a", photo: "one" }, { id: "b", photo: "two" }, { id: "c", photo: "THREE" }, { id: "d", photo: "" }];
    expect(changedPhotos(prev, next)).toEqual([[photoKey("b"), "two"], [photoKey("c"), "THREE"]]);
  });

  it("never treats a roster that arrives without photos as a request to save or erase", () => {
    expect(changedPhotos([{ id: "a", photo: "one" }], [{ id: "a", photo: "" }, { id: "z" }])).toEqual([]);
  });

  it("puts photos back by learner id after a school switch, without replacing a photo already shown", () => {
    const found = new Map([[photoKey("a"), "vault-a"], [photoKey("b"), "vault-b"]]);
    const roster = [{ id: "a", name: "Ama" }, { id: "b", name: "Kofi", photo: "newer" }, { id: "c", name: "Esi" }];
    expect(attachPhotos(roster, found)).toEqual([{ id: "a", name: "Ama", photo: "vault-a" }, { id: "b", name: "Kofi", photo: "newer" }, { id: "c", name: "Esi" }]);
  });

  it("returns the same list when nothing is in the vault", () => {
    const roster = [{ id: "a" }];
    expect(attachPhotos(roster, new Map())).toBe(roster);
  });

  it("stays quiet where the device has no vault storage", async () => {
    expect(await vaultPut(photoKey("a"), "x")).toBe(false);
    expect((await vaultGetMany([photoKey("a")])).size).toBe(0);
  });
});
