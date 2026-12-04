import { safeText } from "./safeText";

/** Filename fallbacks do not change the saved school year or term. */
export function archiveFilename(year: unknown, term: unknown): string {
  const yearPart = (safeText(year).trim() || "Unknown-year").replace("/", "-");
  const termPart = (safeText(term).trim() || "Unknown-term").replace(" ", "");
  return `EduReport-Archive-${yearPart}-${termPart}.json`;
}
