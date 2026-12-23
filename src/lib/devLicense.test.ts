import { describe, expect, it } from "vitest";
import { canReduceLicense, reducedLicenseExpiry } from "./devLicense";

const now = new Date("2027-01-10T12:00:00Z").getTime();
const lic = (license_expires_at: string | null, license_permanent = false) => ({ license_expires_at, license_permanent });

describe("developer license reduction", () => {
  it("takes exactly 10 days off an active license per tap", () => {
    expect(reducedLicenseExpiry(lic("2027-03-31T12:00:00Z"), now)?.toISOString()).toBe("2027-03-21T12:00:00.000Z");
  });
  it("never moves the expiry earlier than now", () => {
    expect(reducedLicenseExpiry(lic("2027-01-14T12:00:00Z"), now)?.getTime()).toBe(now);
  });
  it("refuses unpaid, expired and permanent schools", () => {
    expect(canReduceLicense(lic(null), now)).toBe(false);
    expect(canReduceLicense(lic("2027-01-01T00:00:00Z"), now)).toBe(false);
    expect(canReduceLicense(lic("2027-03-31T12:00:00Z", true), now)).toBe(false);
    expect(reducedLicenseExpiry(lic(null), now)).toBeNull();
  });
});
