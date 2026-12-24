/** Days removed by one tap of the developer "Reduce by 10 days" button (mirrors dev_set_school_license 'reduce'). */
export const LICENSE_REDUCE_DAYS = 10;
export const LICENSE_ADD_DAYS = 10;

/** The matching add control only extends active, dated school licenses. */
export function addedLicenseExpiry(s: { license_expires_at: string | null; license_permanent: boolean }, now = Date.now()): Date | null {
  if (!canReduceLicense(s, now)) return null;
  return new Date(new Date(s.license_expires_at!).getTime() + LICENSE_ADD_DAYS * 86400000);
}

/** Only an active, dated (non-permanent) school license can be shortened. */
export function canReduceLicense(s: { license_expires_at: string | null; license_permanent: boolean }, now = Date.now()): boolean {
  return !s.license_permanent && !!s.license_expires_at && new Date(s.license_expires_at).getTime() > now;
}

/** New expiry after one tap: 10 days earlier, but never earlier than now. Null when nothing can be reduced. */
export function reducedLicenseExpiry(s: { license_expires_at: string | null; license_permanent: boolean }, now = Date.now()): Date | null {
  if (!canReduceLicense(s, now)) return null;
  return new Date(Math.max(new Date(s.license_expires_at!).getTime() - LICENSE_REDUCE_DAYS * 86400000, now));
}
