/** Recycle-bin windows; the database's restore_deleted_student enforces the same numbers. */
export const HEAD_RESTORE_DAYS = 14;
export const KEEP_DAYS = 30;
const DAY = 86400000;

/** Restored archive entries count too; clearing never removes active learners. */
export function canEmptyBin(entries: readonly { restored_at: string | null }[] | null): boolean {
  return (entries?.length ?? 0) > 0;
}

export function daysSince(deletedAt: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(deletedAt).getTime()) / DAY));
}

/** Whole days left before the saved copy is permanently removed (0 = today is the last day). */
export function daysUntilPurge(deletedAt: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(deletedAt).getTime() + KEEP_DAYS * DAY - now) / DAY));
}

/** School display starts at 15; restore permission remains exactly 14 days. */
export function headDaysLeft(deletedAt: string, now = Date.now()): number {
  return Math.max(0, 15 - daysSince(deletedAt, now));
}

/** Whether a headteacher may still restore it themselves. */
export function headCanRestore(deletedAt: string, now = Date.now()): boolean {
  return now - new Date(deletedAt).getTime() <= HEAD_RESTORE_DAYS * DAY;
}
