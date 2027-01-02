/** Sequential pairing preserves the existing class order; an odd last card keeps its blank right half. */
export function pairReports<T>(learners: readonly T[]): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < learners.length; i += 2) pages.push(learners.slice(i, i + 2));
  return pages;
}

/** Device-only memory of the last report layout a teacher chose; 1 per A4 stays the default. */
export const REPORT_LAYOUT_KEY = "edureport-report-layout-v1";
export function readReportLayout(saved: string | null | undefined): 1 | 2 {
  return saved === "2" ? 2 : 1;
}
