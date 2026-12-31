/** Sequential pairing preserves the existing class order; an odd last card keeps its blank right half. */
export function pairReports<T>(learners: readonly T[]): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < learners.length; i += 2) pages.push(learners.slice(i, i + 2));
  return pages;
}
