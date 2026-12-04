/** Untrusted cached/cloud/import text must be narrowed before string methods. */
export function safeText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Keep the existing alphabetical order without assuming a stored name is text. */
export function compareNames(a: { name?: unknown }, b: { name?: unknown }): number {
  return safeText(a.name).localeCompare(safeText(b.name));
}